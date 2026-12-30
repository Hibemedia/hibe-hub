import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch } from "@/lib/api-route";
import { requireTeam } from "@/lib/team.server";

// Ticking a task off, or back on. Only the caller's own tasks: other people's stay on the website.
export const Route = createFileRoute("/api/public/team-tasks/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "setTeamTaskDone",
        input: z.object({ id: z.uuid(), done: z.boolean() }),
        output: z.object({ id: z.uuid(), done: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { data, error } = await supabase
            .from("tasks")
            .update({ done_at: input.done ? new Date().toISOString() : null })
            .eq("id", input.id)
            .eq("assignee_id", userId)
            .select("id, done_at")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Taak niet gevonden");
          return { id: data.id, done: !!data.done_at };
        },
      }),
    ),
  },
});
