import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { avatarUrl } from "@/lib/api-schemas/client-chat";
import { bundleNotes, chatNote, feedbackCounts, hibeNote, type RawNote } from "@/lib/api-schemas/notifications";
import { shortTime } from "@/lib/api-schemas/team";
import { TeamNotifications } from "@/lib/api-schemas/team-notifications";
import { requireTeam } from "@/lib/team.server";

const iso = (v: string) => new Date(v).toISOString();
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-NL", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

// The Meldingen screen of the team: the same three sources and read marks as the bell on the website.
export const Route = createFileRoute("/api/public/team-notifications")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamNotifications",
        output: TeamNotifications,
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [notes, chat, invites, clients, people] = await Promise.all([
            supabase
              .from("hibe_notifications")
              .select("id, client_id, item_id, edit_id, kind, video_title, created_at, read_at, actor_id")
              .or(`recipient_id.is.null,recipient_id.eq.${userId}`)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(60),
            supabase
              .from("chat_notifications")
              .select("id, room_id, kind, actor_id, preview, created_at, read_at")
              .eq("recipient_id", userId)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(60),
            supabase
              .from("calendar_attendees")
              .select("event_id, created_at, seen_at, invited_by, calendar_events(title, start_date, start_time)")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .order("event_id")
              .limit(20),
            supabase.from("clients").select("id, name, logo_url").limit(1000),
            supabase.rpc("visible_profiles"),
          ]);
          for (const r of [notes, chat, invites, clients, people]) if (r.error) throw r.error;
          const client = new Map((clients.data ?? []).map((c) => [c.id, c]));
          const person = new Map((people.data ?? []).map((p) => [p.id, p]));
          const named = (id: string | null) => (id ? person.get(id)?.name?.trim() || null : null);
          const face = (id: string | null) => (id ? avatarUrl(person.get(id)?.avatar_url) : null);

          // "Nancy plaatste 4 opmerkingen": the comments behind each feedback round, and the first moment among them.
          const rounds = (notes.data ?? []).filter((n) => n.kind === "client_feedback" && n.item_id);
          const items = [...new Set(rounds.map((n) => n.item_id!))];
          const comments = items.length
            ? await supabase.from("video_comments").select("item_id, user_id, created_at, time_seconds").in("item_id", items).eq("internal", false).order("created_at", { ascending: false }).order("id").limit(1000)
            : null;
          if (comments?.error) throw comments.error;
          const counts = feedbackCounts(
            rounds.map((n) => ({ id: n.id, item: n.item_id!, actor: n.actor_id, at: n.created_at })),
            (comments?.data ?? []).map((c) => ({ item: c.item_id, user: c.user_id, at: c.created_at, seconds: Number(c.time_seconds ?? 0) })),
          );

          const raw: RawNote[] = [
            ...(notes.data ?? []).map((n): RawNote => {
              const c = client.get(n.client_id);
              // Assigned work comes from a colleague; everything else from someone at the client.
              const w = hibeNote(n.kind, { client: c?.name ?? "Klant", person: n.kind.startsWith("client_") ? named(n.actor_id) : null, subject: n.video_title });
              const video = w.to === "video" ? n.item_id : null;
              const round = counts.get(n.id);
              return {
                ...w,
                id: `n:${n.id}`,
                bundle: n.kind === "client_feedback" ? `fb:${n.item_id}:${n.actor_id}` : null,
                count: round?.count ?? 1,
                at: iso(n.created_at),
                read: !!n.read_at,
                avatar: face(n.actor_id),
                logo: logoUrl(c?.logo_url),
                videoId: video,
                to: w.to === "video" && !video ? "none" : w.to,
                targetId: w.to === "klantchat" ? n.client_id : video,
                seconds: round?.seconds ?? null,
                editId: n.edit_id,
              };
            }),
            ...(chat.data ?? []).map((c): RawNote => ({
              ...chatNote(c.kind, named(c.actor_id) ?? "Iemand", c.preview),
              id: `c:${c.id}`,
              bundle: `c:${c.room_id}:${c.actor_id}:${c.kind}`,
              count: 1,
              at: iso(c.created_at),
              read: !!c.read_at,
              avatar: face(c.actor_id),
              logo: null,
              videoId: null,
              targetId: c.room_id,
              seconds: null,
              editId: null,
            })),
            ...(invites.data ?? [])
              .filter((v) => v.calendar_events)
              .map((v): RawNote => {
                const e = v.calendar_events!;
                const time = shortTime(e.start_time);
                const who = named(v.invited_by) ?? "Iemand";
                return {
                  id: `i:${v.event_id}`,
                  bundle: null,
                  count: 1,
                  say: () => `${who} heeft je uitgenodigd`,
                  bold: who,
                  detail: `${e.title} · ${day(e.start_date)}${time ? ` om ${time}` : ""}`,
                  at: iso(v.created_at),
                  read: !!v.seen_at,
                  avatar: face(v.invited_by),
                  logo: null,
                  videoId: null,
                  scope: "team",
                  to: "agenda",
                  targetId: null,
                  seconds: null,
                  action: null,
                  editId: null,
                };
              }),
          ];
          const rows = bundleNotes(raw, 60);
          return { unread: rows.filter((i) => !i.read).length, items: rows };
        },
      }),
    ),
  },
});
