import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { clientVideoFrame } from "@/lib/client-video.server";

// Where the phone reads one still from a video that has no stored cover. Same access rules as watching it.
export const Route = createFileRoute("/api/public/client-videos/$id/frame")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientVideoFrame",
        input: z.object({ id: z.string() }),
        output: z.object({ url: z.string().nullable() }),
        handler: async ({ input, supabase, userId, request }) => clientVideoFrame(supabase, userId, input.id, request),
      }),
    ),
  },
});
