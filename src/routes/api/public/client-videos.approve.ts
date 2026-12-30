import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { approveClientVideos } from "@/lib/client-video.server";

// Approving several videos at once, as the client can on the website. Videos that no longer wait for review are reported back, not approved.
export const Route = createFileRoute("/api/public/client-videos/approve")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "approveClientVideos",
        input: z.object({ ids: z.array(z.uuid()).min(1).max(50) }),
        output: z.object({ approved: z.array(z.uuid()), failed: z.array(z.uuid()) }),
        handler: async ({ input, supabase, userId }) => approveClientVideos(supabase, userId, input.ids),
      }),
    ),
  },
});
