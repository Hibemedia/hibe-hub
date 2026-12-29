import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers, apiPost } from "@/lib/api-route";

const Token = z.string().trim().min(16).max(512);
const Done = z.object({ ok: z.boolean() });

// Which phones get a push for the signed-in account. The database functions bind every row to the caller.
export const Route = createFileRoute("/api/public/push-devices")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "registerPushDevice",
        input: z.object({
          platform: z.enum(["ios", "android"]),
          token: Token,
          bundleId: z.string().regex(/^[A-Za-z0-9.-]{3,155}$/),
        }),
        output: Done,
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.rpc("register_push_device", {
            p_platform: input.platform,
            p_token: input.token,
            p_bundle_id: input.bundleId,
          });
          if (error) throw error;
          return { ok: true };
        },
      }),
      apiDelete({
        name: "unregisterPushDevice",
        input: z.object({ token: Token }),
        output: Done,
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.rpc("unregister_push_device", { p_token: input.token });
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
