import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { apiError } from "@/lib/api-route";

/** Only HIBE staff pass. Row-level security still decides every read and write after this. */
export async function requireTeam(supabase: SupabaseClient<Database>, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw error;
  if (data !== true) throw apiError(403, "Alleen voor het HIBE-team");
}

/**
 * Runs one of the website's own backend functions as the signed-in colleague, so the phone follows the same rules
 * (who may do it, mails, status changes). The function's own message comes back on a refusal.
 */
export async function callTeamFunction<T>(supabase: SupabaseClient<Database>, name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const res = (error as { context?: unknown }).context;
    let message = "De actie is niet gelukt";
    let status = 502;
    if (res instanceof Response) {
      status = res.status >= 400 && res.status < 500 ? res.status : 502;
      const parsed = (await res.json().catch(() => null)) as { error?: unknown } | null;
      if (typeof parsed?.error === "string") message = parsed.error;
    }
    throw apiError(status, message);
  }
  return data as T;
}

export async function clientNames(supabase: SupabaseClient<Database>): Promise<Map<string, string>> {
  const { data, error } = await supabase.from("clients").select("id, name").limit(1000);
  if (error) throw error;
  return new Map(data.map((c) => [c.id, c.name]));
}

export async function teamPeople(supabase: SupabaseClient<Database>): Promise<{ id: string; name: string }[]> {
  const [roles, users] = await Promise.all([
    supabase.from("user_roles").select("user_id").eq("role", "admin"),
    supabase.from("users").select("id, email, full_name, first_name").limit(1000),
  ]);
  if (roles.error) throw roles.error;
  if (users.error) throw users.error;
  const staff = new Set(roles.data.map((r) => r.user_id));
  return users.data
    .filter((u) => staff.has(u.id))
    .map((u) => ({ id: u.id, name: u.full_name?.trim() || u.first_name?.trim() || u.email.split("@")[0]! }))
    .sort((a, b) => a.name.localeCompare(b.name, "nl"));
}
