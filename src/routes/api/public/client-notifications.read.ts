import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

const Id = z.string().regex(/^k:[0-9a-f-]{36}$/i);

// Marks the caller's own notifications read. The database function runs as the caller, so only rows the caller may see get a mark. No ids means all of them.
export const Route = createFileRoute("/api/public/client-notifications/read")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "markClientNotificationsRead",
        input: z.object({ ids: z.array(Id).max(200).optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.rpc("mark_client_notifications_read", input.ids ? { _ids: input.ids.map((i) => i.slice(2)) } : {});
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
