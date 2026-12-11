import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { createFileCache, resolveThumbs, THUMB_PREFIX } from "@/lib/privateMedia";
import { downloadImage } from "@/lib/image-download";

const files = createFileCache(async (bucket, path) => {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  return error ? null : data;
});
supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") files.clear(); });

/** Viewable local URL for a private file, fetched with the signed-in session (never a shareable link). */
export const privateFileUrl = files.url;
export const forgetPrivateFile = files.forget;

/** Local URLs for several files in one bucket, keyed by storage path. */
export async function privateFileUrls(bucket: string, paths: string[]) {
  const pairs = await Promise.all([...new Set(paths)].map(async (p) => [p, await files.url(bucket, p)] as const));
  return Object.fromEntries(pairs.filter((x): x is [string, string] => !!x[1]));
}

/** Swaps "storage:thumbnails/…" on the rows for viewable local URLs. */
export const withThumbs = <T extends { thumbnail_url?: string | null }>(rows: (T | null | undefined)[]) => resolveThumbs(rows, files.url);

/** Saves a private file to the device; the file is fetched with the signed-in session. */
export async function savePrivateFile(bucket: string, path: string, fileName: string) {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) return false;
  downloadImage(data, fileName);
  return true;
}

export function useStorageBlobUrl(bucket: string, path: string | null | undefined, enabled = true) {
  const { data } = useQuery({
    queryKey: ["storage-blob", bucket, path],
    enabled: !!path && enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: () => files.url(bucket, path!),
  });
  return data ?? null;
}

/** A thumbnail reference as shown on the page: stored ones load privately, external links pass through. */
export function useThumbSrc(url: string | null | undefined) {
  const stored = url?.startsWith(THUMB_PREFIX) ? url.slice(THUMB_PREFIX.length) : null;
  const local = useStorageBlobUrl("thumbnails", stored);
  return stored ? local : url ?? null;
}
