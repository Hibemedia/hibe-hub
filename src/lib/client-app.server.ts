import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { callerClientId } from "@/lib/client-video.server";

type Db = SupabaseClient<Database>;
const THUMB = "storage:thumbnails/";

/** The caller's own client and package; null for HIBE staff and accounts without a client. */
export async function callerClient(supabase: Db, userId: string) {
  const clientId = await callerClientId(supabase, userId);
  if (!clientId) return null;
  const { data, error } = await supabase.from("clients").select("id, name, video_only").eq("id", clientId).maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, name: data.name, videoOnly: data.video_only } : null;
}

/**
 * Turns stored thumbnail references into links the phone can show for an hour. They are signed as the caller, so
 * storage rules decide: a client only gets links for its own folder. External https thumbnails pass through.
 */
export async function thumbLinks(supabase: Db, refs: (string | null | undefined)[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const paths = [...new Set(refs.filter((r): r is string => !!r && r.startsWith(THUMB)).map((r) => r.slice(THUMB.length)))];
  for (const r of refs) if (r && /^https:\/\//i.test(r)) out.set(r, r);
  if (paths.length) {
    const { data, error } = await supabase.storage.from("thumbnails").createSignedUrls(paths, 3600);
    if (error) console.error("thumbnail links failed:", error.message);
    for (const row of data ?? []) if (row.signedUrl && row.path) out.set(THUMB + row.path, row.signedUrl);
  }
  return out;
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
