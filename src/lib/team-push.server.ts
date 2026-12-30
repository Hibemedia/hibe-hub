import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pushToUsers, type PushResult } from "@/lib/client-video-push.server";
import { classifyRequests, type ContactRequest } from "@/lib/contactRequests";
import { amsterdamClock, reminderDates, shootWhen, type TeamPush, type TeamPushKind, teamPush, teamRecipients } from "@/lib/teamPush";

const NONE: PushResult = { sent: 0, reason: "geen_ontvanger" };

async function team(): Promise<string[]> {
  const { data, error } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw error;
  return data.map((r) => r.user_id);
}

/** Only HIBE staff, never whoever did it, and only who wants this kind right now. */
async function deliver(candidates: (string | null | undefined)[], actor: string | null, kind: TeamPushKind, push: TeamPush): Promise<PushResult> {
  const staff = new Set(await team());
  const ids = candidates.filter((id): id is string => !!id && staff.has(id));
  if (!ids.length) return NONE;
  const prefs = await supabaseAdmin
    .from("team_push_prefs")
    .select("user_id, client_chat, team_chat, client_video, assigned, internal_review, request, shoot_change, shoot_reminder, quiet, quiet_from, quiet_to, quiet_weekend")
    .in("user_id", ids);
  if (prefs.error) throw prefs.error;
  const to = teamRecipients({ candidates: ids, actor, prefs: prefs.data, kind, now: new Date() });
  if (!to.length) return { sent: 0, reason: "uit_of_stil" };
  return pushToUsers(to, push);
}

async function clientName(id: string): Promise<string> {
  const { data } = await supabaseAdmin.from("clients").select("name").eq("id", id).maybeSingle();
  return data?.name ?? "Klant";
}

async function firstName(id: string | null): Promise<string> {
  if (!id) return "Een collega";
  const { data } = await supabaseAdmin.from("users").select("first_name, full_name").eq("id", id).maybeSingle();
  return data?.first_name?.trim() || data?.full_name?.trim().split(/\s+/)[0] || "Een collega";
}

const today = () => amsterdamClock(new Date()).date;

async function fromHibe(id: string): Promise<PushResult> {
  const { data: n, error } = await supabaseAdmin
    .from("hibe_notifications")
    .select("id, client_id, item_id, kind, video_title, actor_id, recipient_id, edit_id, moment_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!n) return NONE;
  const client = await clientName(n.client_id);
  // A client's chat message is announced per message (fromClientChat): the bell keeps one row per client.
  if (n.kind === "client_chat") return NONE;
  if ((n.kind === "client_feedback" || n.kind === "client_approved") && n.item_id) {
    const item = await supabaseAdmin.from("video_items").select("editor_id, capcut_editor_id, created_by, client_feedback_version").eq("id", n.item_id).maybeSingle();
    if (item.error) throw item.error;
    // Whoever works on this video; a video nobody is linked to goes to the whole team.
    const makers = [item.data?.editor_id, item.data?.capcut_editor_id, item.data?.created_by].filter(Boolean);
    let comments = 0;
    if (n.kind === "client_feedback" && item.data?.client_feedback_version != null && n.actor_id) {
      const version = await supabaseAdmin.from("video_versions").select("id").eq("item_id", n.item_id).eq("version", item.data.client_feedback_version).maybeSingle();
      if (version.data) {
        const count = await supabaseAdmin
          .from("video_comments")
          .select("id", { count: "exact", head: true })
          .eq("version_id", version.data.id)
          .eq("internal", false)
          .eq("user_id", n.actor_id);
        comments = count.count ?? 0;
      }
    }
    const push = teamPush.clientVideo({ itemId: n.item_id, client, title: n.video_title, approved: n.kind === "client_approved", comments });
    const result = makers.length ? await deliver(makers, n.actor_id, "client_video", push) : NONE;
    // Nobody linked, or none of them is HIBE staff any more: the team hears it instead.
    return result.reason === "geen_ontvanger" ? deliver(await team(), n.actor_id, "client_video", push) : result;
  }
  if (n.kind === "edit_assigned" && n.edit_id) {
    return deliver([n.recipient_id], n.actor_id, "assigned", teamPush.editAssigned({ editId: n.edit_id, client, title: n.video_title }));
  }
  if (n.kind === "crew_assigned" && n.moment_id) {
    return deliver([n.recipient_id], n.actor_id, "shoot_change", teamPush.crewAssigned({ momentId: n.moment_id, client, title: n.video_title }));
  }
  return NONE;
}

async function fromClientChat(id: string): Promise<PushResult> {
  const { data: m, error } = await supabaseAdmin.from("client_chat_messages").select("client_id, sender_id, from_hibe, body, attachment_name").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!m || m.from_hibe) return NONE;
  const preview = m.body.trim() || `Bijlage: ${m.attachment_name ?? "bestand"}`;
  return deliver(await team(), m.sender_id, "client_chat", teamPush.clientChat({ clientId: m.client_id, client: await clientName(m.client_id), preview }));
}

async function fromChat(id: string): Promise<PushResult> {
  const { data: n, error } = await supabaseAdmin.from("chat_notifications").select("recipient_id, room_id, kind, actor_id, read_at").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!n || n.read_at) return NONE;
  return deliver([n.recipient_id], n.actor_id, "team_chat", teamPush.teamChat({ roomId: n.room_id, actor: await firstName(n.actor_id), direct: n.kind === "dm" }));
}

async function fromTask(ticket: string, id: string, actor: string | null): Promise<PushResult> {
  const { data: t, error } = await supabaseAdmin.from("tasks").select("id, title, assignee_id, done_at, video_item_id").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!t || t.done_at) return NONE;
  if (!t.video_item_id) return deliver([t.assignee_id], actor, "assigned", teamPush.taskAssigned({ taskId: t.id, title: t.title, video: null }));

  // Several remarks on one video become one notification: later ones update its number without another sound.
  const key = `task:${t.assignee_id}:${t.video_item_id}`;
  const [video, open, recent] = await Promise.all([
    supabaseAdmin.from("video_items").select("title").eq("id", t.video_item_id).maybeSingle(),
    supabaseAdmin.from("tasks").select("id", { count: "exact", head: true }).eq("assignee_id", t.assignee_id).eq("video_item_id", t.video_item_id).is("done_at", null),
    supabaseAdmin.from("team_push_tickets").select("id", { count: "exact", head: true }).eq("bundle_key", key).gt("claimed_at", new Date(Date.now() - 15 * 60_000).toISOString()),
  ]);
  await supabaseAdmin.from("team_push_tickets").update({ bundle_key: key }).eq("id", ticket);
  const push = teamPush.taskAssigned({
    taskId: t.id,
    title: t.title,
    video: { id: t.video_item_id, title: video.data?.title ?? "Video", open: open.count ?? 1 },
    silent: (recent.count ?? 0) > 0,
  });
  return deliver([t.assignee_id], actor, "assigned", push);
}

async function fromInternalReview(id: string, actor: string | null): Promise<PushResult> {
  const { data: item, error } = await supabaseAdmin.from("video_items").select("id, title, status, client_id, trashed_at, archived_at").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!item || item.status !== "internal_review" || item.trashed_at || item.archived_at) return NONE;
  return deliver(await team(), actor, "internal_review", teamPush.internalReview({ itemId: item.id, client: await clientName(item.client_id), title: item.title }));
}

async function crewOf(momentId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin.from("moment_crew").select("user_id").eq("moment_id", momentId);
  if (error) throw error;
  return data.map((c) => c.user_id);
}

async function fromMoment(id: string, actor: string | null): Promise<PushResult> {
  const { data: m, error } = await supabaseAdmin.from("content_moments").select("id, client_id, date, start_time, location").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!m) return NONE;
  const when = shootWhen({ date: m.date, time: m.start_time, location: m.location, today: today() });
  return deliver(await crewOf(m.id), actor, "shoot_change", teamPush.shootChanged({ momentId: m.id, client: await clientName(m.client_id), when }));
}

/** Uses up a ticket a database trigger wrote and sends its push. Null for an unknown, used or stale ticket. */
export async function pushFromTeamTicket(ticket: string): Promise<PushResult | null> {
  const { data, error } = await supabaseAdmin
    .from("team_push_tickets")
    .update({ claimed_at: new Date().toISOString() })
    .eq("id", ticket)
    .is("claimed_at", null)
    .gt("created_at", new Date(Date.now() - 10 * 60_000).toISOString())
    .select("kind, source_id, actor_id")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (data.kind === "hibe") return fromHibe(data.source_id);
  if (data.kind === "chat") return fromChat(data.source_id);
  if (data.kind === "client_chat") return fromClientChat(data.source_id);
  if (data.kind === "task") return fromTask(ticket, data.source_id, data.actor_id);
  if (data.kind === "internal_review") return fromInternalReview(data.source_id, data.actor_id);
  return fromMoment(data.source_id, data.actor_id);
}

async function state(key: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from("team_push_state").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}
async function remember(key: string, value: string) {
  const { error } = await supabaseAdmin.from("team_push_state").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

const REQUESTS = "https://jtmevhiconjytjbqpvye.supabase.co/functions/v1/list-contact-requests?limit=30";

/** New requests from the HIBE site since the last look; spam, tests and offers are left out like on the Aanvragen page. */
async function newRequests(): Promise<number> {
  const key = process.env["HIBE_SPACE_KEY"];
  if (!key) return 0;
  const res = await fetch(REQUESTS, { headers: { "x-hibe-space-key": key }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Aanvragen ophalen mislukt [${res.status}]`);
  const body = (await res.json()) as { requests?: unknown };
  const rows = (Array.isArray(body.requests) ? body.requests : []).filter(
    (r): r is ContactRequest => !!r && typeof r === "object" && typeof (r as ContactRequest).id === "string" && Number.isFinite(Date.parse((r as ContactRequest).created_at)),
  );
  if (!rows.length) return 0;
  const newest = rows.map((r) => new Date(r.created_at).toISOString()).sort().at(-1)!;
  const seen = await state("requests_seen");
  // The first look only notes where we are: old requests are not announced.
  if (!seen) {
    await remember("requests_seen", newest);
    return 0;
  }
  if (newest <= seen) return 0;
  const verdicts = classifyRequests(rows);
  const fresh = rows.filter((r) => new Date(r.created_at).toISOString() > seen && verdicts.get(r.id)?.kind === "aanvraag");
  await remember("requests_seen", newest);
  if (!fresh.length) return 0;
  const first = fresh[0]!;
  const result = await deliver(await team(), null, "request", teamPush.request({ count: fresh.length, name: first.company?.trim() || first.name }));
  return result.sent;
}

/** At 16:00 Amsterdam time on a working day: everyone on the crew of a shoot on the next working day hears it once. */
async function shootReminders(now: Date): Promise<number> {
  const clock = amsterdamClock(now);
  if (Math.floor(clock.minutes / 60) !== 16) return 0;
  const dates = reminderDates(clock.date);
  if (!dates.length || (await state("reminder_day")) === clock.date) return 0;
  await remember("reminder_day", clock.date);
  const { data, error } = await supabaseAdmin
    .from("content_moments")
    .select("id, client_id, date, start_time, location, status")
    .in("date", dates)
    .eq("type", "shoot")
    .in("status", ["bevestigd", "gepland"])
    .order("date")
    .order("id")
    .limit(100);
  if (error) throw error;
  let sent = 0;
  for (const m of data) {
    try {
      const when = shootWhen({ date: m.date, time: m.start_time, location: m.location, today: clock.date });
      const result = await deliver(await crewOf(m.id), null, "shoot_reminder", teamPush.shootReminder({ momentId: m.id, client: await clientName(m.client_id), when }));
      sent += result.sent;
    } catch (e) {
      console.error("Shoot reminder failed", e);
    }
  }
  return sent;
}

/** The hourly run: announces new requests and, once a day, tomorrow's shoot days. One part failing leaves the other. */
export async function runTeamHourly(now = new Date()): Promise<{ requests: number; reminders: number }> {
  const [requests, reminders] = await Promise.all([
    newRequests().catch((e) => (console.error("team-hourly requests:", e), 0)),
    shootReminders(now).catch((e) => (console.error("team-hourly reminders:", e), 0)),
  ]);
  return { requests, reminders };
}
