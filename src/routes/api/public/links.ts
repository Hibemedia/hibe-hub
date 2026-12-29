import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

// Public pages of the website the phone app links to. Open to everyone: the answer holds nothing private.
export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAppLinks",
        public: true,
        output: z.object({ privacyUrl: z.string() }),
        handler: async ({ request }) => {
          const site = (process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin).replace(/\/+$/, "");
          return { privacyUrl: `${site}/privacy` };
        },
      }),
    ),
  },
});
