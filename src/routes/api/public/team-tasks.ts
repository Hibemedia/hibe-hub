import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { amsterdamDay, dueLabel, TeamTask } from "@/lib/api-schemas/team";
import { requireTeam } from "@/lib/team.server";

// A HIBE colleague notes a task for themselves from the phone; assigning to others stays on the website.
export const Route = createFileRoute("/api/public/team-tasks")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createTeamTask",
        input: z.object({ title: z.string().trim().min(1).max(200), today: z.boolean().optional() }),
        output: TeamTask,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const { data, error } = await supabase
            .from("tasks")
            .insert({ title: input.title, assignee_id: userId, created_by: userId, due_date: input.today ? today : null })
            .select("id, title, notes, due_date, done_at")
            .single();
          if (error) throw error;
          return { id: data.id, title: data.title, notes: data.notes, client: null, due: dueLabel(data.due_date, today), overdue: false, done: !!data.done_at };
        },
      }),
    ),
  },
});
