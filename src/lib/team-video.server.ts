import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { apiError } from "@/lib/api-route";
import { TEAM_STEPS } from "@/lib/api-schemas/team-video";
import { videoKind, type VideoStatus } from "@/lib/videos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One active video in a step the phone shows, with its ready versions; a 404 for anything else. */
export async function loadTeamVideo(supabase: SupabaseClient<Database>, id: string) {
  if (!UUID.test(id)) throw apiError(404, "Video niet gevonden");
  const [item, versions] = await Promise.all([
    supabase.from("video_items").select("id, title, client_id, status, current_version, status_changed_at, trashed_at, archived_at").eq("id", id).maybeSingle(),
    supabase.from("video_versions").select("id, version, source").eq("item_id", id).eq("upload_status", "ready").order("version"),
  ]);
  if (item.error) throw item.error;
  if (versions.error) throw versions.error;
  const row = item.data;
  if (!row || row.trashed_at || row.archived_at || !TEAM_STEPS.includes(row.status as VideoStatus)) throw apiError(404, "Video niet gevonden");
  const list = versions.data ?? [];
  const version = list.find((v) => v.version === row.current_version) ?? list[list.length - 1] ?? null;
  const kind = videoKind({ capcut: list.some((v) => v.source === "capcut") });
  return { item: row, status: row.status as VideoStatus, versions: list, version, kind };
}
