import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { milestonePush, momentPush, monthlyPush, postPush, previousMonth, type PushPref, reviewPush, tokenIsGone, wantsPush } from "@/lib/reviewPush";
import { type DailyStat, totalsFor } from "@/lib/stats";

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = (v: unknown) => b64url(new TextEncoder().encode(JSON.stringify(v)));

/** Apple's provider token: valid for an hour, so one per run is enough. */
async function appleToken(p8: string, keyId: string, teamId: string): Promise<string> {
  const der = Uint8Array.from(atob(p8.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = `${enc({ alg: "ES256", kid: keyId })}.${enc({ iss: teamId, iat: Math.floor(Date.now() / 1000) })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(head));
  return `${head}.${b64url(new Uint8Array(sig))}`;
}

type Device = { id: string; token: string; bundle_id: string };
export type PushResult = { sent: number; reason?: string; failed?: string[] };

/**
 * Tells every iPhone of the client's accounts that a video is ready. Runs without a user session, so the caller
 * must first claim the single-use ticket the video_items trigger wrote (claimPushTicket).
 */
export async function pushVideoReady(itemId: string): Promise<PushResult> {
  const { data: item, error } = await supabaseAdmin
    .from("video_items")
    .select("id, title, status, client_id, trashed_at, archived_at")
    .eq("id", itemId)
    .maybeSingle();
  if (error) throw error;
  if (!item || item.status !== "client_review" || item.trashed_at || item.archived_at) return { sent: 0, reason: "niet_meer_ter_controle" };

  const waiting = await supabaseAdmin
    .from("video_items")
    .select("id", { count: "exact", head: true })
    .eq("client_id", item.client_id)
    .eq("status", "client_review")
    .is("trashed_at", null)
    .is("archived_at", null);
  const push = reviewPush({ waiting: waiting.count ?? 1, title: item.title, itemId: item.id, clientId: item.client_id });
  return pushToClient(item.client_id, { ...push, threadId: "review" }, "new_video");
}

export type ClientPush = { title: string; body: string; collapseId: string; threadId: string; data: Record<string, unknown> };

/** Sends one notification to every iPhone of the client's accounts; the caller has already verified who asks. */
export async function pushToClient(clientId: string, push: ClientPush, pref: PushPref): Promise<PushResult> {
  const people = await supabaseAdmin.from("users").select("id").eq("client_id", clientId);
  if (people.error) throw people.error;
  const everyone = people.data.map((u) => u.id);
  if (!everyone.length) return { sent: 0, reason: "geen_ontvanger" };
  // Each account chooses per kind under Instellingen in the app; no saved choice means on.
  const prefs = await supabaseAdmin.from("push_prefs").select("user_id, new_video, chat, moment, post, monthly, milestone").in("user_id", everyone);
  if (prefs.error) throw prefs.error;
  const userIds = wantsPush(everyone, prefs.data, pref);
  if (!userIds.length) return { sent: 0, reason: "melding_uitgezet" };
  return pushToUsers(userIds, push);
}

/** Sends one notification to every iPhone of these accounts. `silent` replaces an earlier one without a sound. */
export async function pushToUsers(userIds: string[], push: ClientPush & { silent?: boolean | undefined }): Promise<PushResult> {
  if (!userIds.length) return { sent: 0, reason: "geen_ontvanger" };
  const devices = await supabaseAdmin.from("push_devices").select("id, token, bundle_id").eq("platform", "ios").in("user_id", userIds);
  if (devices.error) throw devices.error;
  const list: Device[] = devices.data;
  if (!list.length) return { sent: 0, reason: "geen_toestel" };

  const p8 = process.env["APNS_KEY_P8"];
  const keyId = process.env["APNS_KEY_ID"];
  const teamId = process.env["APNS_TEAM_ID"];
  if (!p8 || !keyId || !teamId) return { sent: 0, reason: "apple_sleutel_ontbreekt" };

  const bearer = await appleToken(p8, keyId.trim(), teamId.trim());
  // `body` repeats the data: the app's notification library reads the tap payload from there.
  const payload = JSON.stringify({
    aps: { alert: { title: push.title, body: push.body }, ...(push.silent ? { "interruption-level": "passive" } : { sound: "default" }), "thread-id": push.threadId },
    ...push.data,
    body: push.data,
  });

  const post = async (host: string, d: Device) => {
    const res = await fetch(`https://${host}/3/device/${d.token}`, {
      method: "POST",
      headers: {
        authorization: `bearer ${bearer}`,
        "apns-topic": d.bundle_id,
        "apns-push-type": "alert",
        "apns-priority": push.silent ? "5" : "10",
        "apns-collapse-id": push.collapseId,
        "apns-expiration": String(Math.floor(Date.now() / 1000) + 3 * 86_400),
      },
      body: payload,
    });
    const reason = res.ok ? undefined : ((await res.json().catch(() => ({}))) as { reason?: string }).reason;
    return { ok: res.ok, status: res.status, reason };
  };

  let sent = 0;
  const failed: string[] = [];
  // One after the other: a client has a handful of phones, and the server allows few calls at once.
  for (const d of list) {
    let res = await post("api.push.apple.com", d);
    // A test build installed from a computer registers with Apple's test service instead.
    if (!res.ok && res.reason === "BadDeviceToken") {
      res = await post("api.sandbox.push.apple.com", d);
      if (!res.ok && res.reason === "BadDeviceToken") res = { ...res, reason: "Unregistered" };
    }
    if (res.ok) {
      sent++;
      continue;
    }
    console.error(`Apple push failed [${res.status}] ${res.reason ?? ""}`);
    failed.push(res.reason ?? String(res.status));
    if (tokenIsGone(res.status, res.reason)) await supabaseAdmin.from("push_devices").delete().eq("id", d.id);
  }
  return { sent, failed };
}

/** Uses up the ticket and returns its video, or null when the ticket is unknown, used or older than ten minutes. */
export async function claimPushTicket(ticket: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("push_tickets")
    .delete()
    .eq("id", ticket)
    .gt("created_at", new Date(Date.now() - 10 * 60_000).toISOString())
    .select("item_id")
    .maybeSingle();
  if (error) throw error;
  return data?.item_id ?? null;
}

/**
 * A content moment was confirmed or changed, or posts went live: the database trigger wrote a ticket, which is
 * used up here. Returns null for an unknown, used or stale ticket.
 */
export async function pushFromTicket(ticket: string): Promise<PushResult | null> {
  const { data, error } = await supabaseAdmin
    .from("client_push_tickets")
    .update({ claimed_at: new Date().toISOString() })
    .eq("id", ticket)
    .is("claimed_at", null)
    .gt("created_at", new Date(Date.now() - 10 * 60_000).toISOString())
    .select("kind, client_id, detail")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (data.kind === "milestone") {
    const found = await supabaseAdmin.from("video_milestones").select("id, threshold, client_id, videos(title)").eq("id", data.detail ?? "").maybeSingle();
    if (found.error) throw found.error;
    if (!found.data || found.data.client_id !== data.client_id) return null;
    const video = found.data.videos as { title: string | null } | null;
    return pushToClient(
      data.client_id,
      milestonePush({ clientId: data.client_id, id: found.data.id, title: video?.title ?? null, threshold: Number(found.data.threshold) }),
      "milestone",
    );
  }
  if (data.kind === "post") return pushToClient(data.client_id, postPush({ clientId: data.client_id, count: Number(data.detail) }), "post");
  return pushToClient(data.client_id, momentPush({ clientId: data.client_id, title: data.detail, changed: data.kind === "moment_changed" }), "moment");
}

/**
 * First day of the month: every client with the full package and a registered phone gets last month's results,
 * from the same daily_stats and totals as Resultaten. A client without figures that month gets nothing.
 */
export async function pushMonthlySummaries(today = new Date()): Promise<{ clients: number; sent: number }> {
  const month = previousMonth(today);
  const devices = await supabaseAdmin.from("push_devices").select("user_id").eq("platform", "ios");
  if (devices.error) throw devices.error;
  const owners = [...new Set(devices.data.map((d) => d.user_id))];
  if (!owners.length) return { clients: 0, sent: 0 };
  const people = await supabaseAdmin.from("users").select("client_id").in("id", owners).not("client_id", "is", null);
  if (people.error) throw people.error;
  const ids = [...new Set(people.data.map((p) => p.client_id as string))];
  if (!ids.length) return { clients: 0, sent: 0 };
  const clients = await supabaseAdmin.from("clients").select("id").in("id", ids).eq("video_only", false).is("archived_at", null);
  if (clients.error) throw clients.error;

  let sent = 0;
  let reached = 0;
  for (const c of clients.data) {
    try {
      const stats: DailyStat[] = [];
      for (let from = 0; ; ) {
        const { data, error } = await supabaseAdmin
          .from("daily_stats")
          .select("network,date,followers,views,interactions,posts,reach")
          .eq("client_id", c.id)
          .gte("date", month.start)
          .lte("date", month.end)
          .order("date", { ascending: true })
          .order("id", { ascending: true })
          .range(from, from + 999);
        if (error) throw error;
        stats.push(...(data ?? []));
        if (!data || data.length === 0) break;
        from += data.length;
      }
      const t = totalsFor(stats, month.start, month.end);
      if (!t.hasData) continue;
      const result = await pushToClient(c.id, monthlyPush({ clientId: c.id, month: month.name, views: t.views, followersGrowth: t.followersGrowth, posts: t.posts }), "monthly");
      sent += result.sent;
      if (result.sent > 0) reached++;
    } catch (error) {
      // One client's problem must not stop the others.
      console.error("Monthly summary failed", error);
    }
  }
  return { clients: reached, sent };
}
