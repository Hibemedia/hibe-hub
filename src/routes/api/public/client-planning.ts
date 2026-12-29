import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { ClientPlanning, type PlannedPost, planningDays } from "@/lib/api-schemas/client-app";
import { callerClient } from "@/lib/client-app.server";

// Posts scheduled for the caller's own client in the next 60 days, read through the existing Metricool proxy as the caller.
export const Route = createFileRoute("/api/public/client-planning")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientPlanning",
        output: ClientPlanning,
        handler: async ({ supabase, userId, request }) => {
          const client = await callerClient(supabase, userId);
          if (!client) return { state: "empty" as const, days: [] };
          if (client.videoOnly) return { state: "locked" as const, days: [] };
          const base = process.env["SUPABASE_URL"];
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
          const auth = request.headers.get("Authorization");
          if (!base || !key || !auth) throw apiError(500, "Planning niet beschikbaar");
          const res = await fetch(`${base}/functions/v1/metricool-proxy`, {
            method: "POST",
            headers: { Authorization: auth, apikey: key, apiDef: "scheduledPosts", "Content-Type": "application/json" },
            body: JSON.stringify({ client_id: client.id }),
            signal: AbortSignal.timeout(20_000),
          });
          if (!res.ok) {
            console.error(`metricool-proxy scheduledPosts failed [${res.status}]`);
            throw apiError(502, "Planning niet beschikbaar");
          }
          const body = (await res.json()) as { posts?: PlannedPost[] };
          const posts = Array.isArray(body.posts) ? body.posts : [];
          return { state: posts.length ? ("ready" as const) : ("empty" as const), days: planningDays(posts) };
        },
      }),
    ),
  },
});
