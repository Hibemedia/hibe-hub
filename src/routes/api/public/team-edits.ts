import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Day, TeamEditRow, TeamEdits } from "@/lib/api-schemas/team-work";
import { EDIT_STATUS_LABEL, EDIT_STATUSES } from "@/lib/edits";
import { editRows } from "@/lib/team-edits.server";
import { callTeamFunction, requireTeam } from "@/lib/team.server";

const COLUMNS = "id, title, client_id, editor_id, status, deadline";

// Montageplanning on the phone: the same edits as /hibe/edits. Delivered edits come only when asked for.
export const Route = createFileRoute("/api/public/team-edits")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamEdits",
        input: z.object({ delivered: z.boolean().optional() }),
        output: TeamEdits,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const q = supabase.from("edits").select(COLUMNS);
          const { data, error } = await (input.delivered ? q.eq("status", "delivered").limit(100) : q.neq("status", "delivered").limit(500))
            .order("created_at", { ascending: false })
            .order("id");
          if (error) throw error;
          return { edits: await editRows(supabase, data), statuses: EDIT_STATUSES.map((key) => ({ key, label: EDIT_STATUS_LABEL[key] })) };
        },
      }),
      apiPost({
        name: "createTeamEdit",
        input: z.object({ clientId: z.uuid(), title: z.string().trim().min(1).max(300), editorId: z.uuid().optional(), deadline: Day.optional() }),
        output: TeamEditRow,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { data, error } = await supabase.from("edits").insert({ client_id: input.clientId, title: input.title, status: "assign", deadline: input.deadline ?? null }).select("id").single();
          if (error) throw error;
          // Assigning goes through the website's own step, so the editor gets the usual mail and the edit moves to To-do.
          if (input.editorId) await callTeamFunction(supabase, "assign-edit-editor", { edit_id: data.id, editor_id: input.editorId });
          const saved = await supabase.from("edits").select(COLUMNS).eq("id", data.id).single();
          if (saved.error) throw saved.error;
          return (await editRows(supabase, [saved.data]))[0]!;
        },
      }),
    ),
  },
});
