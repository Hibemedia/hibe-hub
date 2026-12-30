import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Runs on the first day of each month from a managed schedule: clients get last month's results as a notification.
export const Route = createFileRoute("/api/public/jobs/monthly-results")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        try {
          const { pushMonthlySummaries } = await import("@/lib/client-video-push.server");
          return Response.json(await pushMonthlySummaries());
        } catch (error) {
          console.error("monthly-results:", error);
          return new Response("Failed", { status: 500 });
        }
      },
    },
  },
});
