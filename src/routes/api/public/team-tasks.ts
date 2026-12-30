import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { amsterdamDay, dueLabel, TeamTask } from "@/lib/api-schemas/team";
import { Day } from "@/lib/api-schemas/team-work";
import { clientNames, requireTeam } from "@/lib/team.server";

// A HIBE colleague notes a task for themselves from the phone; assigning to others stays on the website.
export const Route = createFileRoute("/api/public/team-tasks")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createTeamTask",
        // Assigning to a colleague is for beheerders only: the database rules refuse it for anyone else.
        input: z.object({ title: z.string().trim().min(1).max(200), today: z.boolean().optional(), dueDate: Day.optional(), clientId: z.uuid().optional(), assigneeId: z.uuid().optional() }),
        output: TeamTask,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const { data, error } = await supabase
            .from("tasks")
            .insert({ title: input.title, assignee_id: input.assigneeId ?? userId, created_by: userId, due_date: input.dueDate ?? (input.today ? today : null), client_id: input.clientId ?? null })
            .select("id, title, notes, due_date, done_at, client_id")
            .single();
          if (error) throw error;
          return { id: data.id, title: data.title, notes: data.notes, client: data.client_id ? ((await clientNames(supabase)).get(data.client_id) ?? null) : null, due: dueLabel(data.due_date, today), overdue: !!data.due_date && data.due_date < today, done: !!data.done_at };
        },
      }),
    ),
  },
});
