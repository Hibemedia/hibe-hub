import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { clientVideoDownload } from "@/lib/client-video.server";

// Where the phone gets a link to save a video. Same access rules as watching it; the link stops working after ten minutes.
export const Route = createFileRoute("/api/public/client-videos/$id/download")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientVideoDownload",
        input: z.object({ id: z.string() }),
        output: z.object({ url: z.string(), fileName: z.string() }),
        handler: async ({ input, supabase, userId, request }) => clientVideoDownload(supabase, userId, input.id, request),
      }),
    ),
  },
});
