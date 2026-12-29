import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { callerClientId } from "@/lib/client-video.server";

type Db = SupabaseClient<Database>;

/** The caller's own client and package; null for HIBE staff and accounts without a client. */
export async function callerClient(supabase: Db, userId: string) {
  const clientId = await callerClientId(supabase, userId);
  if (!clientId) return null;
  const { data, error } = await supabase.from("clients").select("id, name, video_only").eq("id", clientId).maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, name: data.name, videoOnly: data.video_only } : null;
}

/** Every row of one client from a table the Data API pages at 1000 rows. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; ) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    out.push(...(data as T[]));
    from += data.length;
  }
  return out;
}
