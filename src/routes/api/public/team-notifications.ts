import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { avatarUrl } from "@/lib/api-schemas/client-chat";
import { shortTime } from "@/lib/api-schemas/team";
import { hibeNoteText, TeamNotifications } from "@/lib/api-schemas/team-notifications";
import { requireTeam } from "@/lib/team.server";

const iso = (v: string) => new Date(v).toISOString();
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-NL", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

// The bell on Mijn dag: the same three sources and read marks as the bell on the website.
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
              .select("id, client_id, item_id, kind, video_title, created_at, read_at, actor_id")
              .or(`recipient_id.is.null,recipient_id.eq.${userId}`)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(30),
            supabase
              .from("chat_notifications")
              .select("id, room_id, kind, actor_id, preview, created_at, read_at")
              .eq("recipient_id", userId)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(30),
            supabase
              .from("calendar_attendees")
              .select("event_id, created_at, seen_at, invited_by, calendar_events(title, start_date, start_time)")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .order("event_id")
              .limit(20),
            supabase.from("clients").select("id, name").limit(1000),
            supabase.rpc("visible_profiles"),
          ]);
          for (const r of [notes, chat, invites, clients, people]) if (r.error) throw r.error;
          const client = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
          const person = new Map((people.data ?? []).map((p) => [p.id, p]));
          const who = (id: string | null) => (id ? (person.get(id)?.name ?? "Iemand") : "Iemand");
          const face = (id: string | null) => (id ? avatarUrl(person.get(id)?.avatar_url) : null);

          const items = [
            ...(notes.data ?? []).map((n) => {
              const t = hibeNoteText(n.kind, client.get(n.client_id) ?? "Klant", n.video_title);
              const targetId = t.to === "klantchat" ? n.client_id : t.to === "video" ? n.item_id : null;
              return { id: `n:${n.id}`, text: t.text, detail: t.detail, at: iso(n.created_at), read: !!n.read_at, avatar: face(n.actor_id), to: t.to === "video" && !targetId ? "none" : t.to, targetId };
            }),
            ...(chat.data ?? []).map((c) => ({
              id: `c:${c.id}`,
              text: `${who(c.actor_id)} ${c.kind === "dm" ? "stuurde je een bericht" : "noemde je in de chat"}`,
              detail: c.preview,
              at: iso(c.created_at),
              read: !!c.read_at,
              avatar: face(c.actor_id),
              to: "room",
              targetId: c.room_id,
            })),
            ...(invites.data ?? [])
              .filter((v) => v.calendar_events)
              .map((v) => {
                const e = v.calendar_events!;
                const time = shortTime(e.start_time);
                return {
                  id: `i:${v.event_id}`,
                  text: `${who(v.invited_by)} heeft je uitgenodigd`,
                  detail: `${e.title} · ${day(e.start_date)}${time ? ` om ${time}` : ""}`,
                  at: iso(v.created_at),
                  read: !!v.seen_at,
                  avatar: face(v.invited_by),
                  to: "agenda",
                  targetId: null,
                };
              }),
          ]
            .sort((a, b) => b.at.localeCompare(a.at))
            .slice(0, 30);
          return { unread: items.filter((i) => !i.read).length, items };
        },
      }),
    ),
  },
});
