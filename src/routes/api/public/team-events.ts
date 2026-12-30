import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Clock, Day } from "@/lib/api-schemas/team-work";
import { requireTeam } from "@/lib/team.server";

// A meeting or vacation for the caller, saved like the Agenda on the website does. Inviting others stays on the website.
export const Route = createFileRoute("/api/public/team-events")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createTeamEvent",
        input: z.object({
          kind: z.enum(["meeting", "vacation"]),
          title: z.string().trim().min(1).max(200),
          date: Day,
          endDate: Day.optional(),
          startTime: Clock.optional(),
          endTime: Clock.optional(),
          location: z.string().trim().max(200).optional(),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const meeting = input.kind === "meeting";
          const end = meeting ? input.date : (input.endDate ?? input.date);
          if (end < input.date) throw apiError(400, "De einddatum ligt voor de begindatum");
          const { data, error } = await supabase
            .from("calendar_events")
            .insert({
              kind: input.kind, title: input.title, start_date: input.date, end_date: end,
              start_time: meeting ? (input.startTime ?? null) : null, end_time: meeting ? (input.endTime ?? null) : null,
              location: input.location || null, person_id: meeting ? null : userId,
            })
            .select("id")
            .single();
          if (error) throw error;
          if (meeting) {
            const mine = await supabase.from("calendar_attendees").insert({ event_id: data.id, user_id: userId, seen_at: new Date().toISOString() });
            if (mine.error) throw mine.error;
          }
          return { id: data.id };
        },
      }),
    ),
  },
});
