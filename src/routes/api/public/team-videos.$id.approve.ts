import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { approveAction, stepLabel } from "@/lib/api-schemas/team-video";
import { loadTeamVideo } from "@/lib/team-video.server";
import { requireTeam } from "@/lib/team.server";

// HIBE approves a video to its next step. The step is worked out here from where the video is now, never taken from the phone.
export const Route = createFileRoute("/api/public/team-videos/$id/approve")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "approveTeamVideo",
        // `from`: the step the phone was looking at; a video that moved in the meantime is not approved by accident.
        input: z.object({ id: z.string(), from: z.string() }),
        output: z.object({ step: z.string(), stepLabel: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { item, status, version, kind } = await loadTeamVideo(supabase, input.id);
          if (status !== input.from) throw apiError(409, "Deze video staat inmiddels in een andere stap");
          const action = approveAction(status, kind, item.title);
          if (!action || !version) throw apiError(409, "Deze video kan in deze stap niet worden goedgekeurd");
          const { data, error } = await supabase.from("video_items").update({ status: action.to }).eq("id", item.id).eq("status", status).select("id");
          if (error) throw error;
          if (!data?.length) throw apiError(409, "Deze video staat inmiddels in een andere stap");
          return { step: action.to, stepLabel: stepLabel(action.to) };
        },
      }),
    ),
  },
});
