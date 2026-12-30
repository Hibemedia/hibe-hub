import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPatch } from "@/lib/api-route";
import { EditStatusKey, TeamEditRow } from "@/lib/api-schemas/team-work";
import { editRows } from "@/lib/team-edits.server";
import { callTeamFunction, requireTeam } from "@/lib/team.server";

// Assign an editor or change the status of one edit, with the website's own rules and mail.
export const Route = createFileRoute("/api/public/team-edits/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateTeamEdit",
        input: z.object({ id: z.uuid(), editorId: z.uuid().nullable().optional(), status: EditStatusKey.optional() }),
        output: TeamEditRow,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          if (input.editorId !== undefined) await callTeamFunction(supabase, "assign-edit-editor", { edit_id: input.id, editor_id: input.editorId });
          if (input.status) {
            const { error } = await supabase.from("edits").update({ status: input.status }).eq("id", input.id);
            if (error) throw error;
          }
          const { data, error } = await supabase.from("edits").select("id, title, client_id, editor_id, status, deadline").eq("id", input.id).single();
          if (error) throw error;
          return (await editRows(supabase, [data]))[0]!;
        },
      }),
    ),
  },
});
