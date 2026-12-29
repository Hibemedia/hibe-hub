import { supabase } from "../integrations/supabase/client";

/** Replaces the signed-in person's password; the current one is asked again, as on the website. */
export async function changePassword(current: string, next: string): Promise<void> {
  // current_password is accepted by the sign-in service but missing from the client's types.
  const { error } = await supabase.auth.updateUser({ password: next, current_password: current } as { password: string });
  if (error) throw error;
}
