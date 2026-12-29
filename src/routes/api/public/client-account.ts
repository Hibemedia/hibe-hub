import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { ClientAccount, ClientAccountUpdate } from "@/lib/api-schemas/client-app";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

async function read(supabase: SupabaseClient<Database>, userId: string) {
  const [user, settings] = await Promise.all([
    supabase.from("users").select("email,first_name,last_name,full_name").eq("id", userId).maybeSingle(),
    supabase.from("profiles_settings").select("phone,notify_new_video").eq("user_id", userId).maybeSingle(),
  ]);
  if (user.error) throw user.error;
  if (settings.error) throw settings.error;
  const [first, ...rest] = (user.data?.full_name ?? "").trim().split(/\s+/);
  return {
    email: user.data?.email ?? "", firstName: user.data?.first_name ?? first ?? "", lastName: user.data?.last_name ?? rest.join(" "),
    phone: settings.data?.phone ?? "", notifyNewVideo: settings.data?.notify_new_video ?? true,
  };
}

// The caller's own name, phone number and mail preference, as under Mijn account on the website.
export const Route = createFileRoute("/api/public/client-account")({
  server: {
    handlers: apiHandlers(
      apiGet({ name: "getClientAccount", output: ClientAccount, handler: ({ supabase, userId }) => read(supabase, userId) }),
      apiPatch({
        name: "updateClientAccount",
        input: ClientAccountUpdate,
        output: ClientAccount,
        handler: async ({ input, supabase, userId }) => {
          const full = `${input.firstName} ${input.lastName}`.trim() || null;
          const user = await supabase.from("users").update({ first_name: input.firstName || null, last_name: input.lastName || null, full_name: full }).eq("id", userId);
          if (user.error) throw user.error;
          const settings = await supabase.from("profiles_settings").upsert({
            user_id: userId, phone: input.phone || null, notify_new_video: input.notifyNewVideo, updated_at: new Date().toISOString(),
          });
          if (settings.error) throw settings.error;
          return read(supabase, userId);
        },
      }),
    ),
  },
});
