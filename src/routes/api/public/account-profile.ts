import { createFileRoute } from "@tanstack/react-router";

import { readMyProfile } from "@/lib/account.server";
import { apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { MyProfile, MyProfileUpdate } from "@/lib/api-schemas/account";

// The signed-in person's own profile, for HIBE and clients alike. Every read and write is done as the caller,
// so the database rules (own row only) decide; the phone number keeps the mail preference that sits beside it.
export const Route = createFileRoute("/api/public/account-profile")({
  server: {
    handlers: apiHandlers(
      apiGet({ name: "getMyProfile", output: MyProfile, handler: ({ supabase, userId }) => readMyProfile(supabase, userId) }),
      apiPatch({
        name: "updateMyProfile",
        input: MyProfileUpdate,
        output: MyProfile,
        handler: async ({ input, supabase, userId }) => {
          const full = `${input.firstName} ${input.lastName}`.trim() || null;
          const user = await supabase.from("users").update({ first_name: input.firstName || null, last_name: input.lastName || null, full_name: full }).eq("id", userId);
          if (user.error) throw user.error;
          const now = new Date().toISOString();
          const existing = await supabase.from("profiles_settings").update({ phone: input.phone || null, updated_at: now }).eq("user_id", userId).select("user_id");
          if (existing.error) throw existing.error;
          if (existing.data.length === 0) {
            const made = await supabase.from("profiles_settings").insert({ user_id: userId, phone: input.phone || null, updated_at: now });
            if (made.error) throw made.error;
          }
          return readMyProfile(supabase, userId);
        },
      }),
    ),
  },
});
