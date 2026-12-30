import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { agendaWeek, amsterdamDay, type AgendaSpan, eventKind, shortTime, TeamAgendaWeek, weekDays, weekLabel } from "@/lib/api-schemas/team";
import { requireTeam } from "@/lib/team.server";

const first = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? "";

// The HIBE agenda for one week on the phone: shoots, meetings, vacations, and the caller's own tasks and planned edits.
// The same sources as /hibe/agenda; planning and changing stays on the website.
export const Route = createFileRoute("/api/public/team-agenda")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamAgenda",
        // week: 0 is this week, 1 the next, -1 the one before.
        input: z.object({ week: z.number().int().min(-52).max(52).optional() }),
        output: TeamAgendaWeek,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const days = weekDays(today, input.week ?? 0);
          const from = days[0]!;
          const to = days[6]!;
          const [events, moments, tasks, edits, clients, people] = await Promise.all([
            supabase.from("calendar_events").select("id, kind, title, start_date, end_date, start_time, location, person_id").lte("start_date", to).gte("end_date", from).order("id").limit(300),
            supabase.from("content_moments").select("id, title, date, start_time, location, client_id, status").gte("date", from).lte("date", to).order("id").limit(300),
            supabase.from("tasks").select("id, title, due_date, due_time").eq("assignee_id", userId).is("done_at", null).gte("due_date", from).lte("due_date", to).order("id").limit(300),
            supabase.from("edits").select("id, title, client_id, planned_date").eq("editor_id", userId).neq("status", "delivered").gte("planned_date", from).lte("planned_date", to).order("id").limit(300),
            supabase.from("clients").select("id, name"),
            supabase.rpc("visible_profiles"),
          ]);
          for (const r of [events, moments, tasks, edits, clients, people]) if (r.error) throw r.error;
          const client = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
          const person = new Map((people.data ?? []).map((p) => [p.id, first(p.name)]));
          const spans: AgendaSpan[] = [
            ...(moments.data ?? []).map((m) => ({
              id: `moment:${m.id}`,
              kind: "Draaidag",
              title: m.title,
              start: m.date!,
              end: m.date!,
              time: shortTime(m.start_time),
              detail: [client.get(m.client_id), m.location, m.status === "aangevraagd" ? "In optie" : null].filter(Boolean).join(" · ") || null,
            })),
            ...(events.data ?? []).map((e) => ({
              id: `event:${e.id}`,
              kind: eventKind(e.kind),
              title: e.kind === "vacation" ? [e.person_id ? person.get(e.person_id) : "", e.title].filter(Boolean).join(" · ") : e.title,
              start: e.start_date,
              end: e.end_date,
              time: e.kind === "vacation" ? null : shortTime(e.start_time),
              detail: e.location || null,
            })),
            ...(edits.data ?? []).map((e) => ({ id: `edit:${e.id}`, kind: "Edit", title: e.title, start: e.planned_date!, end: e.planned_date!, time: null, detail: client.get(e.client_id) ?? null })),
            ...(tasks.data ?? []).map((t) => ({ id: `task:${t.id}`, kind: "Taak", title: t.title, start: t.due_date!, end: t.due_date!, time: shortTime(t.due_time), detail: null })),
          ];
          return { label: weekLabel(days), days: agendaWeek(days, spans, today) };
        },
      }),
    ),
  },
});
