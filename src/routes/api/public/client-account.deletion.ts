import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers, apiPost } from "@/lib/api-route";

const Answer = z.object({ deletionRequestedAt: z.iso.datetime({ offset: true }).nullable() });

// A client asks HIBE to delete their account, or withdraws that request. HIBE gets a notification and deletes by hand.
export const Route = createFileRoute("/api/public/client-account/deletion")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "requestAccountDeletion",
        output: Answer,
        handler: async ({ supabase, userId }) => {
          const open = await supabase.from("account_deletion_requests").select("created_at").eq("user_id", userId).maybeSingle();
          if (open.error) throw open.error;
          if (open.data) return { deletionRequestedAt: new Date(open.data.created_at).toISOString() };
          const me = await supabase.from("users").select("client_id").eq("id", userId).maybeSingle();
          if (me.error) throw me.error;
          const { data, error } = await supabase
            .from("account_deletion_requests")
            .insert({ user_id: userId, client_id: me.data?.client_id ?? null })
            .select("created_at")
            .single();
          if (error) throw error;
          return { deletionRequestedAt: new Date(data.created_at).toISOString() };
        },
      }),
      apiDelete({
        name: "cancelAccountDeletion",
        output: Answer,
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase.from("account_deletion_requests").delete().eq("user_id", userId).is("handled_at", null);
          if (error) throw error;
          return { deletionRequestedAt: null };
        },
      }),
    ),
  },
});
