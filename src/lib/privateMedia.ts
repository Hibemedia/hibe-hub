/**
 * Private files are shown without shareable links: each file is fetched once with the signed-in
 * session (access is checked on that request) and reused as a local object URL.
 */
export const THUMB_PREFIX = "storage:thumbnails/";

type Loader = (bucket: string, path: string) => Promise<Blob | null>;

export function createFileCache(load: Loader, toUrl: (b: Blob) => string = (b) => URL.createObjectURL(b), revoke: (u: string) => void = (u) => URL.revokeObjectURL(u)) {
  const cache = new Map<string, Promise<string | null>>();
  const key = (bucket: string, path: string) => `${bucket}/${path}`;
  const forget = (bucket: string, path: string) => {
    const k = key(bucket, path);
    const hit = cache.get(k);
    cache.delete(k);
    hit?.then((u) => u && revoke(u)).catch(() => {});
  };
  const url = (bucket: string, path: string): Promise<string | null> => {
    const k = key(bucket, path);
    const hit = cache.get(k);
    if (hit) return hit;
    const p = load(bucket, path).then((b) => (b ? toUrl(b) : null)).catch(() => null);
    cache.set(k, p);
    // A failed load is not remembered, so a later attempt (or a restored permission) can succeed.
    p.then((u) => { if (!u && cache.get(k) === p) cache.delete(k); });
    return p;
  };
  /** Nothing from one account stays viewable for the next one on the same device. */
  const clear = () => { const all = [...cache.values()]; cache.clear(); all.forEach((p) => p.then((u) => u && revoke(u)).catch(() => {})); };
  return { url, forget, clear, size: () => cache.size };
}

/** Replaces stored thumbnail references ("storage:thumbnails/…") on the rows with viewable local URLs. */
export async function resolveThumbs<T extends { thumbnail_url?: string | null }>(rows: (T | null | undefined)[], url: (bucket: string, path: string) => Promise<string | null>) {
  const stored = rows.filter((v): v is T => !!v?.thumbnail_url?.startsWith(THUMB_PREFIX));
  const refs = [...new Set(stored.map((v) => v.thumbnail_url!))];
  const found = new Map(await Promise.all(refs.map(async (r) => [r, await url("thumbnails", r.slice(THUMB_PREFIX.length))] as const)));
  for (const v of new Set(stored)) v.thumbnail_url = found.get(v.thumbnail_url!) ?? null;
}
