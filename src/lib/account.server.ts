import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { type MyProfileValue, toMyProfile } from "./api-schemas/account";

/** The caller's own profile, read as the caller. */
export async function readMyProfile(supabase: SupabaseClient<Database>, userId: string): Promise<MyProfileValue> {
  const [user, settings, roles, team] = await Promise.all([
    supabase.from("users").select("email, first_name, last_name, full_name, job_title, avatar_url").eq("id", userId).maybeSingle(),
    supabase.from("profiles_settings").select("phone").eq("user_id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("team_roles").select("role").eq("user_id", userId).maybeSingle(),
  ]);
  if (user.error) throw user.error;
  if (settings.error) throw settings.error;
  if (roles.error) throw roles.error;
  const admin = (roles.data ?? []).some((r) => r.role === "admin");
  // No team_roles row means Editor, as on the website.
  const role = admin ? (team.data?.role === "beheerder" ? "Beheerder" : "Editor") : "";
  return toMyProfile(user.data, settings.data?.phone, role);
}
