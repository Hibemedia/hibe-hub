import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { ClientSettings, ClientSettingsUpdate } from "@/lib/api-schemas/client-app";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

async function read(supabase: SupabaseClient<Database>, userId: string) {
  const [prefs, deletion] = await Promise.all([
    supabase.from("push_prefs").select("new_video,chat,moment,post,monthly,milestone").eq("user_id", userId).maybeSingle(),
    supabase.from("account_deletion_requests").select("created_at").eq("user_id", userId).is("handled_at", null).maybeSingle(),
  ]);
  if (prefs.error) throw prefs.error;
  if (deletion.error) throw deletion.error;
  const p = prefs.data;
  return {
    push: { newVideo: p?.new_video ?? true, chat: p?.chat ?? true, moment: p?.moment ?? true, post: p?.post ?? true, monthly: p?.monthly ?? true, milestone: p?.milestone ?? true },
    deletionRequestedAt: deletion.data ? new Date(deletion.data.created_at).toISOString() : null,
  };
}

// The caller's own app settings: which notifications they want, and whether they asked for their account to be deleted.
export const Route = createFileRoute("/api/public/client-settings")({
  server: {
    handlers: apiHandlers(
      apiGet({ name: "getClientSettings", output: ClientSettings, handler: ({ supabase, userId }) => read(supabase, userId) }),
      apiPatch({
        name: "updateClientSettings",
        input: ClientSettingsUpdate,
        output: ClientSettings,
        handler: async ({ input, supabase, userId }) => {
          const now = await read(supabase, userId);
          const next = { ...now.push, ...Object.fromEntries(Object.entries(input.push).filter(([, v]) => v !== undefined)) };
          const { error } = await supabase.from("push_prefs").upsert({
            user_id: userId, new_video: next.newVideo, chat: next.chat, moment: next.moment, post: next.post, monthly: next.monthly, milestone: next.milestone, updated_at: new Date().toISOString(),
          });
          if (error) throw error;
          return read(supabase, userId);
        },
      }),
    ),
  },
});
