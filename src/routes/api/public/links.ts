import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { HIBE_CONTACT } from "@/lib/api-schemas/client-app";

// Public pages of the website the phone app links to. Open to everyone: the answer holds nothing private.
export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAppLinks",
        public: true,
        output: z.object({ privacyUrl: z.string(), supportEmail: z.string().nullable().optional(), supportPhone: z.string().nullable().optional(), requestsUrl: z.string().optional(), teamSettingsUrl: z.string().optional(), clientSettingsUrl: z.string().optional() }),
        handler: async ({ request }) => {
          const site = (process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin).replace(/\/+$/, "");
          return { privacyUrl: `${site}/privacy`, supportEmail: HIBE_CONTACT.email, supportPhone: HIBE_CONTACT.phone, requestsUrl: `${site}/hibe/aanvragen`, teamSettingsUrl: `${site}/hibe/instellingen`, clientSettingsUrl: `${site}/settings` };
        },
      }),
    ),
  },
});
