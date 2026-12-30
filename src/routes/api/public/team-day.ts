import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { amsterdamDay, dayLabel, dueLabel, eventKind, shortTime, TeamDay, teamMoment } from "@/lib/api-schemas/team";
import { isOpenStatus, socialsToday, socialsWeek } from "@/lib/api-schemas/team-socials";
import { loadSocialsWeek } from "@/lib/team-socials.server";
import { sortTasks } from "@/lib/tasks";
import { requireTeam } from "@/lib/team.server";

// Mijn dag for a HIBE colleague on the phone: today's agenda, their own tasks and open edits.
export const Route = createFileRoute("/api/public/team-day")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamDay",
        output: TeamDay,
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const [tasks, invited, events, shoots, edits, review, clients] = await Promise.all([
            supabase
              .from("tasks")
              .select("id, title, notes, client_id, due_date, due_time, done_at, created_at")
              .eq("assignee_id", userId)
              .or(`done_at.is.null,done_at.gte.${today}T00:00:00Z`)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(200),
            supabase.from("calendar_attendees").select("event_id").eq("user_id", userId),
            supabase
              .from("calendar_events")
              .select("id, kind, title, start_time, location, person_id, created_by")
              .lte("start_date", today)
              .gte("end_date", today)
              .order("start_time", { nullsFirst: true })
              .order("id")
              .limit(100),
            supabase
              .from("content_moments")
              .select("id, title, start_time, location, client_id")
              .eq("date", today)
              .neq("status", "geannuleerd")
              .order("start_time", { nullsFirst: true })
              .order("id")
              .limit(50),
            supabase
              .from("edits")
              .select("id, title, client_id, deadline")
              .eq("editor_id", userId)
              .neq("status", "delivered")
              .order("deadline", { ascending: true, nullsFirst: false })
              .order("id")
              .limit(100),
            supabase.from("video_items").select("id", { count: "exact", head: true }).eq("status", "internal_review").is("trashed_at", null).is("archived_at", null),
            supabase.from("clients").select("id, name"),
          ]);
          for (const r of [tasks, invited, events, shoots, edits, review, clients]) if (r.error) throw r.error;
          const count = (status: string) => supabase.from("video_items").select("id", { count: "exact", head: true }).eq("status", status).is("trashed_at", null).is("archived_at", null);
          const [atClient, feedback, unassigned, upcoming] = await Promise.all([
            count("client_review"),
            count("feedback"),
            supabase.from("edits").select("id", { count: "exact", head: true }).is("editor_id", null).neq("status", "delivered"),
            supabase
              .from("content_moments")
              .select("id, title, client_id, date, start_time, location, status")
              .gte("date", today)
              .not("status", "in", "(geannuleerd,afgerond)")
              .order("date")
              .order("start_time", { nullsFirst: true })
              .order("id")
              .limit(20),
          ]);
          for (const r of [atClient, feedback, unassigned, upcoming]) if (r.error) throw r.error;
          // The checklist lives in the Review Hub: when it cannot be reached, the rest of the day still loads.
          const socials = await loadSocialsWeek(supabase, today, today)
            .then((week) => socialsToday(socialsWeek(week)))
            .catch((error) => (console.error("team-day socials:", error), null));
          const clock = new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Amsterdam", hour12: false });
          const next = (upcoming.data ?? []).find((m) => m.date! > today || !m.start_time || m.start_time >= clock) ?? null;
          const names = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
          const mine = new Set((invited.data ?? []).map((a) => a.event_id));
          const agenda = [
            ...(shoots.data ?? []).map((m) => ({
              id: `moment:${m.id}`,
              kind: "Draaidag",
              title: m.title,
              time: shortTime(m.start_time),
              detail: [names.get(m.client_id), m.location].filter(Boolean).join(" · ") || null,
            })),
            ...(events.data ?? [])
              .filter((e) => e.person_id === userId || e.created_by === userId || mine.has(e.id))
              .map((e) => ({ id: `event:${e.id}`, kind: eventKind(e.kind), title: e.title, time: shortTime(e.start_time), detail: e.location || null })),
          ].sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
          return {
            dayLabel: dayLabel(today),
            agenda,
            tasks: sortTasks(tasks.data ?? []).map((t) => ({
              id: t.id,
              title: t.title,
              notes: t.notes?.trim() || null,
              client: t.client_id ? (names.get(t.client_id) ?? null) : null,
              due: dueLabel(t.due_date, today),
              overdue: !t.done_at && !!t.due_date && t.due_date < today,
              done: !!t.done_at,
            })),
            edits: (edits.data ?? []).map((e) => ({
              id: e.id,
              title: e.title,
              client: names.get(e.client_id) ?? null,
              deadline: dueLabel(e.deadline, today),
              late: !!e.deadline && e.deadline < today,
            })),
            toReview: review.count ?? 0,
            counters: { toReview: review.count ?? 0, atClient: atClient.count ?? 0, feedback: feedback.count ?? 0, unassignedEdits: unassigned.count ?? 0 },
            // Older versions of the app read this list: today's posts that are not planned yet.
            toPost: socials ? socials.posts.filter((p) => isOpenStatus(p.status)).map((p) => ({ id: p.clientId, client: p.client, title: p.title, status: p.statusLabel })) : null,
            socials,
            nextMoment: next ? teamMoment(next, names, today) : null,
          };
        },
      }),
    ),
  },
});
