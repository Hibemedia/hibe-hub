import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ClientVideoState, clientState } from "@/lib/api-schemas/client-video";
import { loadClientVideo } from "@/lib/client-video.server";

export const Route = createFileRoute("/api/public/client-videos/$id/decision")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "decideClientVideo",
        input: z.object({ id: z.string(), action: z.enum(["approve", "feedback"]) }),
        output: z.object({ id: z.uuid(), state: ClientVideoState.nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { item, state } = await loadClientVideo(supabase, userId, input.id);
          if (state !== "review") throw apiError(409, "Deze video staat niet meer klaar om te beoordelen");
          // The same database rule the website uses: it checks the caller and moves the status.
          const { data, error } = await supabase.rpc("video_client_action", { _item_id: item.id, _action: input.action });
          if (error) throw error;
          return { id: item.id, state: data ? clientState(data) : null };
        },
      }),
    ),
  },
});
