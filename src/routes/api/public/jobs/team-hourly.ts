import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Runs every hour from a managed schedule: new requests from the HIBE site and, at 16:00, tomorrow's shoot days.
export const Route = createFileRoute("/api/public/jobs/team-hourly")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        try {
          const { runTeamHourly } = await import("@/lib/team-push.server");
          return Response.json(await runTeamHourly());
        } catch (error) {
          console.error("team-hourly:", error);
          return new Response("Failed", { status: 500 });
        }
      },
    },
  },
});
