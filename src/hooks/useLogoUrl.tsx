import { useEffect, useState } from "react";
import { privateFileUrls } from "@/hooks/useStorageBlobUrl";

/** Viewable local URLs for client logos (private bucket, loaded with the signed-in session), keyed by storage path. */
export function useLogoUrls(paths: (string | null | undefined)[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.filter(Boolean).join("|");
  useEffect(() => {
    const list = paths.filter(Boolean) as string[];
    if (!list.length) return;
    let alive = true;
    privateFileUrls("client-logos", list).then((m) => { if (alive) setUrls(m); });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return urls;
}

export function ClientLogo({ url, name, size = 40 }: { url?: string | null | undefined; name: string; size?: number | undefined }) {
  return url
    ? <img src={url} alt="" className="shrink-0 rounded-full bg-popover object-cover" style={{ width: size, height: size }} />
    : <span className="flex shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background" style={{ width: size, height: size }}>{name.slice(0, 1).toUpperCase()}</span>;
}
