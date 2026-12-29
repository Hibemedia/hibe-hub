import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientVideoDetail } from "@/lib/api-schemas/client-video";
import { clientVideoDetail } from "@/lib/client-video.server";

export const Route = createFileRoute("/api/public/client-videos/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientVideo",
        input: z.object({ id: z.string() }),
        output: ClientVideoDetail,
        handler: async ({ input, supabase, userId, request }) => (await clientVideoDetail(supabase, userId, input.id, request)).detail,
      }),
    ),
  },
});
