import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientResults, emptyResults, ResultsPeriod } from "@/lib/api-schemas/client-results";
import { readClientResults } from "@/lib/client-results.server";
import { callerClientId } from "@/lib/client-video.server";

// Results for the caller's own client. The client is never taken from the request: it is the one the caller's account belongs to.
export const Route = createFileRoute("/api/public/client-results")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientResults",
        input: z.object({ period: ResultsPeriod.optional() }),
        output: ClientResults,
        handler: async ({ input, supabase, userId }) => {
          const period = input.period ?? "30d";
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) return emptyResults("empty", period);
          return readClientResults(supabase, clientId, period);
        },
      }),
    ),
  },
});
