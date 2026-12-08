import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, Film, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { toBlob } from "html-to-image";
import JSZip from "jszip";
import { toast } from "sonner";
import { deliverImage } from "@/lib/image-download";
import { downloadBlob } from "@/lib/videoZip";
import { buildWrappedVideo } from "@/lib/wrappedVideo";
import hibeLogo from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/context/ClientContext";
import { useViewAs } from "@/context/ViewAs";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildWrapped, followerGrowth, wrappedYear, type FollowerGrowth, type Metric, type Wrapped as Data, type WrappedRow, type WrappedVideo } from "@/lib/wrapped";

const NET: Record<string, string> = { ig: "Instagram", tt: "TikTok", yt: "YouTube", fb: "Facebook", li: "LinkedIn", th: "Threads" };
const net = (n: string) => NET[n.toLowerCase()] ?? n;
const fmt = (n: number) => Math.round(n).toLocaleString("nl-NL");
const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const PREFIX = "storage:thumbnails/";
const PAGE = 1000;

function useWrapped(clientId: string | null, year: number | null) {
  return useQuery({
    queryKey: ["wrapped", clientId, year], enabled: !!clientId && year !== null, staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const rows: WrappedRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from("videos").select("id,network,title,views,likes,comments,shares,saves,published_at,url,thumbnail_url")
          .eq("client_id", clientId!).gte("published_at", `${year}-01-01`).lt("published_at", `${year! + 1}-01-01`).order("published_at").order("id").range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...((data ?? []) as WrappedRow[]));
        if ((data ?? []).length < PAGE) break;
      }
      const w = buildWrapped(rows, year!);
      // Only the videos that appear on a slide need a viewable thumbnail.
      const shown = [w.mostViewed, w.mostLiked, w.mostShared, w.mostCommented, w.mostSaved, ...w.top5].filter((v): v is WrappedVideo => !!v?.thumbnail_url?.startsWith(PREFIX));
      const paths = [...new Set(shown.map((v) => v.thumbnail_url!.slice(PREFIX.length)))];
      if (paths.length) {
        const { data: signed } = await supabase.storage.from("thumbnails").createSignedUrls(paths, 3600);
        const url = new Map(paths.map((p, i) => [PREFIX + p, signed?.[i]?.signedUrl ?? null]));
        const seen = new Set<WrappedVideo>();
        for (const v of shown) if (!seen.has(v)) { seen.add(v); v.thumbnail_url = url.get(v.thumbnail_url!) ?? null; }
      }
      // Every follower row of the year: a channel whose history starts later (or with empty days) must not drop out.
      const points: { network: string; followers: number | null }[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from("daily_stats").select("network,followers").eq("client_id", clientId!).gte("date", `${year}-01-01`).lte("date", `${year}-12-31`).not("followers", "is", null).order("date").order("network").range(from, from + PAGE - 1);
        if (error) throw error;
        points.push(...(data ?? []));
        if ((data ?? []).length < PAGE) break;
      }
      return { w, growth: followerGrowth(points, [...points].reverse()) };
    },
  });
}

/** The client's logo as a data URL, so the slide images and the video can draw it without another request. */
function useClientLogo(path: string | null | undefined) {
  return useQuery({
    queryKey: ["wrapped-logo", path], enabled: !!path, staleTime: Infinity, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("client-logos").download(path!);
      if (error) throw error;
      return await new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => fail(r.error); r.readAsDataURL(data); });
    },
  }).data ?? null;
}

/** HIBE and the client side by side, on every slide. The white HIBE logo turns dark on a lime slide. */
function Brand({ logo, name, tone }: { logo: string | null; name: string; tone?: "lime" }) {
  return (
    <div className="flex items-center gap-3" data-testid="wrapped-brand">
      <img src={hibeLogo} alt="HIBE" className={cn("h-9 w-auto", tone === "lime" && "brightness-0")} />
      <span aria-hidden className="text-sm opacity-50">×</span>
      {logo
        ? <img src={logo} alt={name} className="h-9 w-9 rounded-full bg-white object-cover" />
        : <span aria-label={name} className="flex h-9 w-9 items-center justify-center rounded-full bg-current"><span className={cn("text-sm font-bold", tone === "lime" ? "text-lime" : "text-black")}>{name.slice(0, 1).toUpperCase()}</span></span>}
    </div>
  );
}

function Thumb({ v, className }: { v: WrappedVideo; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!v.thumbnail_url || broken) return <span className={cn("block shrink-0 rounded-lg bg-white/10", className)} aria-hidden />;
  return <img src={v.thumbnail_url} alt="" onError={() => setBroken(true)} className={cn("shrink-0 rounded-lg object-cover", className)} />;
}

const Label = ({ children }: { children: ReactNode }) => <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-70">{children}</p>;
const Big = ({ children }: { children: ReactNode }) => <p className="break-words text-5xl font-light leading-none tabular sm:text-6xl">{children}</p>;
const Sub = ({ children }: { children: ReactNode }) => <p className="max-w-xs text-base leading-snug opacity-80">{children}</p>;

function VideoSlide({ label, v, metric, unit }: { label: string; v: WrappedVideo; metric: Metric; unit: string }) {
  return (
    <>
      <Label>{label}</Label>
      <Thumb v={v} className="aspect-[9/16] h-48 min-h-24 shrink sm:h-56" />
      <p className="line-clamp-3 max-w-xs shrink-0 text-lg font-semibold leading-snug">{v.title || "Zonder titel"}</p>
      <div><Big>{fmt(v[metric])}</Big><p className="mt-2 text-sm opacity-80">{unit} · {v.networks.map(net).join(", ")}</p></div>
    </>
  );
}

type Slide = { key: string; tone?: "lime"; body: ReactNode };

function slides(w: Data, growth: FollowerGrowth | null, name: string): Slide[] {
  const now = new Date();
  const days = now.getFullYear() === w.year ? Math.max(1, Math.ceil((now.getTime() - new Date(w.year, 0, 1).getTime()) / 86400000)) : 365;
  const t = w.totals, reactions = t.likes + t.comments + t.shares + t.saves;
  const list: (Slide | false | null)[] = [
    { key: "intro", tone: "lime", body: <><Label>HIBE Wrapped</Label><Big>Jouw {w.year}</Big><Sub>{name}, dit was jullie jaar in video.<span className="wrapped-hint"> Tik rechts om verder te gaan.</span></Sub></> },
    { key: "count", body: <><Label>Dit jaar plaatsten we</Label><Big>{fmt(w.videoCount)}</Big><Sub>video{w.videoCount === 1 ? "" : "'s"} voor jullie{w.postCount > w.videoCount ? `, samen goed voor ${fmt(w.postCount)} posts op al je kanalen` : ""}.</Sub></> },
    t.views > 0 && { key: "views", tone: "lime", body: <><Label>Samen goed voor</Label><Big>{fmt(t.views)}</Big><Sub>weergaven. Dat zijn er gemiddeld {fmt(t.views / days)} per dag.</Sub></> },
    w.mostViewed && { key: "viewed", body: <VideoSlide label="Meest bekeken video" v={w.mostViewed} metric="views" unit="weergaven" /> },
    w.mostLiked && { key: "liked", body: <VideoSlide label="Meeste likes" v={w.mostLiked} metric="likes" unit="likes" /> },
    w.mostShared && { key: "shared", body: <VideoSlide label="Meest gedeeld" v={w.mostShared} metric="shares" unit="keer gedeeld" /> },
    w.mostCommented && { key: "commented", body: <VideoSlide label="Meeste reacties" v={w.mostCommented} metric="comments" unit="reacties" /> },
    w.mostSaved && { key: "saved", body: <VideoSlide label="Meest opgeslagen" v={w.mostSaved} metric="saves" unit="keer opgeslagen" /> },
    w.topChannel && { key: "channel", tone: "lime", body: <><Label>Je sterkste kanaal</Label><Big>{net(w.topChannel.network)}</Big><Sub>{w.topChannel.share}% van al je weergaven kwam hiervandaan: {fmt(w.topChannel.views)} in totaal.</Sub></> },
    w.bestMonth && { key: "month", body: <><Label>Je beste maand</Label><Big><span className="capitalize">{MONTHS[w.bestMonth.month]}</span></Big><Sub>De {w.bestMonth.videos} video{w.bestMonth.videos === 1 ? "" : "'s"} uit die maand haalden samen {fmt(w.bestMonth.views)} weergaven.</Sub></> },
    w.bestWeekday && { key: "weekday", body: <><Label>Je beste dag om te posten</Label><Big><span className="capitalize">{DAYS[w.bestWeekday.day]}</span></Big><Sub>Video's van die dag haalden gemiddeld {fmt(w.bestWeekday.avgViews)} weergaven.</Sub></> },
    growth && growth.gained > 0 && { key: "followers", tone: "lime", body: <><Label>Nieuwe volgers</Label><Big>+{fmt(growth.gained)}</Big><Sub>Van {fmt(growth.start)} naar {fmt(growth.end)} volgers op al je kanalen samen.</Sub>
      {growth.channels.length > 1 && <ul className="w-full max-w-xs space-y-1.5 text-sm">{growth.channels.map((c) => <li key={c.network} className="flex justify-between border-b border-black/15 pb-1.5"><span className="opacity-70">{net(c.network)}</span><span className="tabular font-semibold">{fmt(c.end)}</span></li>)}</ul>}</> },
    reactions > 0 && { key: "reactions", body: <><Label>Je publiek deed mee</Label><Big>{fmt(reactions)}</Big><Sub>keer reageerde iemand op je video's.</Sub>
      <ul className="w-full max-w-xs space-y-1.5 text-sm">{([["Likes", t.likes], ["Reacties", t.comments], ["Gedeeld", t.shares], ["Opgeslagen", t.saves]] as const).filter(([, n]) => n > 0).map(([l, n]) => <li key={l} className="flex justify-between border-b border-white/15 pb-1.5"><span className="opacity-70">{l}</span><span className="tabular font-semibold">{fmt(n)}</span></li>)}</ul></> },
    w.top5.length > 1 && { key: "top5", body: <><Label>Je top {w.top5.length}</Label>
      <ol className="w-full space-y-2.5">{w.top5.map((v, i) => <li key={v.id} className="flex items-center gap-3"><span className="w-5 shrink-0 text-2xl font-light tabular text-lime">{i + 1}</span><Thumb v={v} className="h-14 w-8 !rounded-[4px]" /><span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-medium leading-snug">{v.title || "Zonder titel"}</span><span className="text-xs opacity-70">{fmt(v.views)} weergaven</span></span></li>)}</ol></> },
    { key: "outro", tone: "lime", body: <><Label>Dat was {w.year}</Label><Big>Bedankt</Big><Sub>Voor het vertrouwen en de mooie samenwerking. Op naar een nog mooier {w.year + 1}.</Sub></> },
  ];
  return list.filter(Boolean) as Slide[];
}

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const fileBase = (name: string, year: number) => `wrapped-${year}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "klant"}`;

/**
 * Every slide as a 1080x1920 image, to send through WhatsApp. The slides are drawn once off-screen (no progress bar,
 * no animation); the images are made first and the download buttons act on the ready files, so the browser never
 * blocks the download for coming too long after the click.
 */
function WrappedDownload({ items, index, name, year, logo }: { items: Slide[]; index: number; name: string; year: number; logo: string | null }) {
  const [video, setVideo] = useState<{ state: "idle" | "busy" | "ready"; pct: number; file?: Blob }>({ state: "idle", pct: 0 });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [state, setState] = useState<"idle" | "busy" | "ready">("idle");
  const [done, setDone] = useState(0);
  const [files, setFiles] = useState<{ images: Blob[]; zip: Blob } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const base = fileBase(name, year);
  useEffect(() => {
    if (state !== "busy") return;
    let cancelled = false;
    (async () => {
      try {
        const nodes = Array.from(box.current?.children ?? []) as HTMLElement[];
        await Promise.all(nodes.flatMap((n) => Array.from(n.querySelectorAll("img"))).map((img) => img.decode().catch(() => undefined)));
        const images: Blob[] = [];
        for (const node of nodes) {
          // A thumbnail from another site that refuses to be copied becomes an empty tile instead of failing the whole export.
          const blob = await toBlob(node, { pixelRatio: 3, cacheBust: false, imagePlaceholder: BLANK });
          if (!blob) throw new Error("no image");
          if (cancelled) return;
          images.push(blob); setDone(images.length);
        }
        const zip = new JSZip();
        images.forEach((b, n) => zip.file(`${base}-${String(n + 1).padStart(2, "0")}.png`, b));
        const zipBlob = await zip.generateAsync({ type: "blob" });
        if (cancelled) return;
        setFiles({ images, zip: zipBlob }); setState("ready");
      } catch {
        if (!cancelled) { setState("idle"); toast.error("De afbeeldingen konden niet worden gemaakt. Probeer het opnieuw."); }
      }
    })();
    return () => { cancelled = true; };
  }, [state, base]);

  const makeVideo = async () => {
    if (!files) return;
    setVideo({ state: "busy", pct: 0 });
    try {
      const file = await buildWrappedVideo(files.images.map((image, n) => ({ image, tone: items[n].tone })), (f) => alive.current && setVideo({ state: "busy", pct: Math.round(f * 100) }), () => !alive.current);
      if (!alive.current) return;
      if (!file) { setVideo({ state: "idle", pct: 0 }); toast.error("Deze browser kan geen video maken. Probeer het in Chrome, Edge of Safari."); return; }
      setVideo({ state: "ready", pct: 100, file });
    } catch {
      if (alive.current) { setVideo({ state: "idle", pct: 0 }); toast.error("De video kon niet worden gemaakt. Probeer het opnieuw."); }
    }
  };

  return (
    <div className="space-y-2">
      {state !== "ready" ? (
        <Button variant="outline" className="w-full" disabled={state === "busy"} onClick={() => { setDone(0); setState("busy"); }}>
          {state === "busy" ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}{state === "busy" ? `Afbeeldingen maken… ${done} van ${items.length}` : "Downloaden om te delen"}
        </Button>
      ) : files && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => deliverImage(files.images[index], `${base}-${String(index + 1).padStart(2, "0")}.png`)}><Download aria-hidden />Deze dia</Button>
          <Button variant="outline" onClick={() => downloadBlob(files.zip, `${base}.zip`)}><Download aria-hidden />Alle {items.length} dia's (zip)</Button>
          {video.state === "ready" && video.file
            ? <Button className="sm:col-span-2" onClick={() => deliverVideo(video.file!, `${base}.mp4`)}><Download aria-hidden />Video downloaden</Button>
            : <Button variant="outline" className="sm:col-span-2" disabled={video.state === "busy"} onClick={makeVideo}>{video.state === "busy" ? <Loader2 className="animate-spin" aria-hidden /> : <Film aria-hidden />}{video.state === "busy" ? `Video maken… ${video.pct}%` : "Video maken"}</Button>}
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">{state === "ready" ? (video.state === "ready" ? "De video is klaar: alle dia's achter elkaar, in telefoonformaat." : "Afbeeldingen in telefoonformaat, of maak er één video van om via WhatsApp te sturen.") : "Maakt van elke dia een afbeelding in telefoonformaat. Daarna kun je er ook één video van maken."}</p>
      {state === "busy" && (
        <div ref={box} aria-hidden className="wrapped-export pointer-events-none fixed left-[-10000px] top-0">
          {items.map((s) => (
            <section key={s.key} data-tone={s.tone} className="wrapped-stage flex h-[640px] w-[360px] flex-col">
              <div className="px-7 pt-9"><Brand logo={logo} name={name} tone={s.tone} /></div>
              <div className="flex min-h-0 flex-1 flex-col items-start justify-center gap-5 px-7 pt-4">{s.body}</div>
              <p className="px-7 pb-6 text-xs font-semibold uppercase tracking-[0.18em] opacity-70">HIBE Wrapped {year} · {name}</p>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

async function deliverVideo(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: "video/mp4" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  downloadBlob(blob, filename);
}

function Story({ items, name, year, logo }: { items: Slide[]; name: string; year: number; logo: string | null }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = items.length - 1;
  const go = useCallback((d: number) => setI((x) => Math.min(last, Math.max(0, x + d))), [last]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);
  const s = items[i];
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col gap-3">
      <section aria-roledescription="carousel" aria-label="Wrapped" data-tone={s.tone} className="wrapped-stage relative flex h-[min(calc(100dvh-17rem),720px)] min-h-[420px] md:h-[min(calc(100dvh-13rem),720px)] flex-col overflow-hidden rounded-lg transition-colors duration-300">
        <div className="flex gap-1 p-3" aria-hidden>
          {items.map((x, n) => (
            <span key={x.key} className="h-1 flex-1 overflow-hidden rounded-full bg-current/25" style={{ background: "color-mix(in srgb, currentColor 25%, transparent)" }}>
              {n < i ? <span className="block h-full bg-current" /> : n === i ? <span key={i} data-paused={paused ? "" : undefined} onAnimationEnd={() => go(1)} className="wrapped-bar block h-full bg-current" /> : null}
            </span>
          ))}
        </div>
        <div className="px-7 pt-1"><Brand logo={logo} name={name} tone={s.tone} /></div>
        <div key={s.key} aria-live="polite" className="wrapped-in flex min-h-0 flex-1 flex-col items-start justify-center gap-5 px-7 pb-6 pt-3">{s.body}</div>
        <button type="button" aria-label="Vorige" onClick={() => go(-1)} className="absolute inset-y-8 left-0 w-1/3 focus-visible:outline-none" tabIndex={-1} />
        <button type="button" aria-label="Volgende" onClick={() => go(1)} className="absolute inset-y-8 right-0 w-2/3 focus-visible:outline-none" tabIndex={-1} />
      </section>
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon" onClick={() => go(-1)} disabled={i === 0} aria-label="Vorige dia"><ChevronLeft /></Button>
        <div className="flex items-center gap-2">
          <span className="text-sm tabular text-muted-foreground">{i + 1} van {items.length}</span>
          {i === last
            ? <Button variant="outline" onClick={() => { setI(0); setPaused(false); }}><RotateCcw aria-hidden />Opnieuw bekijken</Button>
            : <Button variant="outline" size="icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Afspelen" : "Pauzeren"}>{paused ? <Play /> : <Pause />}</Button>}
        </div>
        <Button variant="outline" size="icon" onClick={() => go(1)} disabled={i === last} aria-label="Volgende dia"><ChevronRight /></Button>
      </div>
      <WrappedDownload items={items} index={i} name={name} year={year} logo={logo} />
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="mx-auto max-w-lg rounded-lg border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">{children}</p>;

/** Yearly review in story form — full-package clients, every December (and January for the year before). */
export default function Wrapped() {
  const { clientId, client, isAdmin } = useClient();
  const viewAs = useViewAs();
  const season = wrappedYear(new Date());
  // HIBE can preview the running year at any time; a client only sees it in season.
  const preview = isAdmin && !viewAs && season === null;
  const year = season ?? (preview ? new Date().getFullYear() : null);
  const { data, isLoading, isError } = useWrapped(clientId, year);
  const logo = useClientLogo(client?.logo_url);
  const items = useMemo(() => (data && data.w.videoCount > 0 ? slides(data.w, data.growth, client?.name ?? "") : []), [data, client?.name]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-8">
      <PageHeader title={year ? `Wrapped ${year}` : "Wrapped"} />
      {preview && <p className="text-center text-sm text-muted-foreground">Voorvertoning voor HIBE. De klant ziet Wrapped alleen in december en januari.</p>}
      {year === null ? <Note>Je Wrapped verschijnt elk jaar in december. Dan blikken we samen terug op je jaar in video.</Note>
        : isLoading ? <Note>Je jaar wordt opgehaald…</Note>
        : isError ? <Note>Je Wrapped kon niet worden geladen. Probeer het later opnieuw.</Note>
        : !items.length ? <Note>Er zijn in {year} nog geen geplaatste video's om op terug te blikken.</Note>
        : <Story key={`${clientId}-${year}`} items={items} name={client?.name ?? ""} year={year} logo={logo} />}
    </div>
  );
}
