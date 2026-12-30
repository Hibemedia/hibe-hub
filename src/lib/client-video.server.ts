import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { apiError } from "@/lib/api-route";
import { approvable, clientState, clientVersionNo, downloadName, toComment } from "@/lib/api-schemas/client-video";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The caller's own client; HIBE staff have none, so the client screens stay empty for them. */
export async function callerClientId(supabase: SupabaseClient<Database>, userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("users").select("client_id").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.client_id ?? null;
}

/** One video of the caller's client in a state the client may see, or a 404. */
export async function loadClientVideo(supabase: SupabaseClient<Database>, userId: string, id: string) {
  if (!UUID.test(id)) throw apiError(404, "Video niet gevonden");
  const clientId = await callerClientId(supabase, userId);
  if (!clientId) throw apiError(404, "Video niet gevonden");
  const { data: item, error } = await supabase
    .from("video_items")
    .select("id, title, status, current_version, client_feedback_version, status_changed_at, archived_at, trashed_at")
    .eq("id", id)
    .eq("client_id", clientId)
    .maybeSingle();
  if (error) throw error;
  // An archived video stays viewable from Branding & Archief, as on the website; it reads as approved and takes no decision.
  const state =
    item && !item.trashed_at && item.current_version > 0
      ? item.status === "archived"
        ? ("approved" as const)
        : !item.archived_at
          ? clientState(item)
          : null
      : null;
  if (!item || !state) throw apiError(404, "Video niet gevonden");
  return { item, state };
}

/** Asks the existing video service for a short-lived watch link, as the caller, so its own access rules apply. */
export async function playUrl(request: Request, versionId: string, download = false): Promise<string | null> {
  const base = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const auth = request.headers.get("Authorization");
  if (!base || !key || !auth) return null;
  const res = await fetch(`${base}/functions/v1/r2-video`, {
    method: "POST",
    headers: { Authorization: auth, apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "play_url", version_id: versionId, ...(download ? { download: true } : {}) }),
  });
  if (!res.ok) {
    console.error(`r2-video play_url failed [${res.status}]`);
    return null;
  }
  const body = (await res.json()) as { url?: unknown };
  return typeof body.url === "string" ? body.url : null;
}

/** A short-lived link to the version the client may see, for the small still in lists; null when there is none. */
export async function clientVideoFrame(supabase: SupabaseClient<Database>, userId: string, id: string, request: Request) {
  const { item } = await loadClientVideo(supabase, userId, id);
  const { data, error } = await supabase.from("video_versions").select("id, version").eq("item_id", item.id).eq("upload_status", "ready").order("version");
  if (error) throw error;
  const list = data ?? [];
  const version = list.find((v) => v.version === clientVersionNo(item)) ?? list[list.length - 1];
  return { url: version ? await playUrl(request, version.id) : null };
}

export async function clientVideoDetail(supabase: SupabaseClient<Database>, userId: string, id: string, request: Request) {
  const { item, state } = await loadClientVideo(supabase, userId, id);
  const [versions, comments] = await Promise.all([
    supabase.from("video_versions").select("id, version").eq("item_id", item.id).eq("upload_status", "ready").order("version"),
    supabase
      .from("video_comments")
      .select("id, version_id, number, time_seconds, text, kind, resolved, created_at")
      .eq("item_id", item.id)
      .eq("internal", false)
      .order("time_seconds")
      .order("number"),
  ]);
  if (versions.error) throw versions.error;
  if (comments.error) throw comments.error;
  const list = versions.data ?? [];
  const version = list.find((v) => v.version === clientVersionNo(item)) ?? list[list.length - 1];
  const versionNo = new Map(list.map((v) => [v.id, v.version]));
  const all = comments.data ?? [];
  return {
    versionId: version?.id ?? null,
    detail: {
      id: item.id,
      title: item.title,
      state,
      changedAt: new Date(item.status_changed_at).toISOString(),
      playUrl: version ? await playUrl(request, version.id) : null,
      comments: all.filter((c) => c.version_id === version?.id).map(toComment),
      earlierComments: version
        ? all
            .filter((c) => c.version_id !== version.id && (versionNo.get(c.version_id) ?? 0) < version.version)
            .sort((a, b) => (versionNo.get(b.version_id) ?? 0) - (versionNo.get(a.version_id) ?? 0) || a.time_seconds - b.time_seconds)
            .map(toComment)
        : [],
    },
  };
}

/**
 * A short-lived link that saves the version the client may see, as the Download button on the website does.
 * The existing video service signs it as the caller, so its own access rules decide.
 */
export async function clientVideoDownload(supabase: SupabaseClient<Database>, userId: string, id: string, request: Request) {
  const { item } = await loadClientVideo(supabase, userId, id);
  const { data, error } = await supabase
    .from("video_versions")
    .select("id, version, file_name")
    .eq("item_id", item.id)
    .eq("upload_status", "ready")
    .order("version");
  if (error) throw error;
  const list = data ?? [];
  const version = list.find((v) => v.version === clientVersionNo(item)) ?? list[list.length - 1];
  const url = version ? await playUrl(request, version.id, true) : null;
  if (!version || !url) throw apiError(404, "Er is nog geen downloadbare versie van deze video");
  return { url, fileName: downloadName(item.title, version.file_name) };
}

/**
 * Approves several videos at once. Only the caller's own videos that wait for review count (the website's
 * clientApprovalBatch rule); each one goes through the same database rule as a single approval.
 */
export async function approveClientVideos(supabase: SupabaseClient<Database>, userId: string, ids: string[]) {
  const wanted = [...new Set(ids)];
  const clientId = await callerClientId(supabase, userId);
  if (!clientId) return { approved: [], failed: wanted };
  const { data, error } = await supabase
    .from("video_items")
    .select("id, status, current_version, client_feedback_version, archived_at, trashed_at")
    .eq("client_id", clientId)
    .in("id", wanted);
  if (error) throw error;
  const approved: string[] = [];
  for (const id of approvable(data ?? [], wanted)) {
    const done = await supabase.rpc("video_client_action", { _item_id: id, _action: "approve" });
    if (done.error) console.error(`video_client_action approve failed for ${id}: ${done.error.message}`);
    else approved.push(id);
  }
  return { approved, failed: wanted.filter((id) => !approved.includes(id)) };
}
