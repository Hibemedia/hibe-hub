import { SegmentedControl } from "@/components/ui/segmented-control";
import { FilterChip } from "@/components/ui/filter-chip";
import { Tag } from "@/components/ui/tag";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Link2, Plus, Settings, Trash2 } from "lucide-react";
import { SocialsSettings } from "@/components/SocialsSettings";
import { Link } from "@/lib/router-compat";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState } from "@/components/StatsOverview";
import { PostFields, SocialsCellPanel, statusBarCls, type SocialsCell } from "@/components/SocialsCellPanel";
import { useClient } from "@/context/ClientContext";
import { useVideoItems } from "@/hooks/useVideos";
import { VIDEO_STATUS_LABEL } from "@/lib/videos";
import { cn } from "@/lib/utils";
import {
  Item, Post, PostStatus, SClient, STATUSES, WEEKLY, Week,
  callSocials, cellCls, isoWeek, linkSocialVideo, linkSocialEdit, mondayOf, monthWeeks, statusOf, unlinkSocialVideo,
  useSocialVideoLinks, socialVideos, useSocialEdits, socialLinkStatus, weekDates, weekItems, ymd, deliveryWeeks, useDeliveredVideos,
} from "@/lib/socials";

const DAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const DOW_LETTERS = ["m", "d", "w", "d", "v", "z", "z"];
const dow = (d: string) => (new Date(d + "T00:00:00").getDay() + 6) % 7; // 0 = maandag

/** Week- of maandtabel van de Review Hub-checklist: zelfde layout als het origineel, plus voortgang en videokoppelingen. */
export function SocialsWeekGrid({ weekOnly = false }: { weekOnly?: boolean } = {}) {
  const qc = useQueryClient();
  const { clients: hibeClients } = useClient();
  const [view, setView] = useState<"week" | "month">(weekOnly ? "week" : "month");
  const [offset, setOffset] = useState(0);
  const [openOnly, setOpenOnly] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [cell, setCell] = useState<SocialsCell | null>(null);
  const [settings, setSettings] = useState(false);

  const today = ymd(new Date());
  const { dates, from, to, weekFrom, label, bands, focusMonth } = useMemo(() => {
    if (view === "week") {
      const base = new Date();
      base.setDate(base.getDate() + offset * 7);
      const ds = weekDates(base);
      const [first, last] = [ds[0]!, ds[6]!]; // a week always has seven dates
      const monday = new Date(first + "T00:00:00");
      return { dates: ds, from: first, to: last, weekFrom: first, label: `week van ${monday.getDate()} ${monday.toLocaleString("nl-NL", { month: "short" })}`, bands: [] as { start: string }[], focusMonth: -1 };
    }
    // Whole weeks only: the month starts on the Monday of the week containing the 1st
    // and ends on the Sunday of the week containing the last day, so no week is cut off.
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + offset);
    const weeks = monthWeeks(base);
    const ds = weeks.flatMap((w) => w.dates);
    return {
      dates: ds,
      from: weeks[0]!.start, // a month always has weeks
      to: weeks[weeks.length - 1]!.end,
      weekFrom: weeks[0]!.start,
      label: base.toLocaleString("nl-NL", { month: "long", year: "numeric" }),
      bands: weeks.map((w) => ({ start: w.start })),
      focusMonth: base.getMonth(),
    };
  }, [view, offset]);

  const isCurrent = from <= today && today <= to;
  const key = ["socials", view, from];

  /** Month view runs whole weeks: mark the Monday that opens a week and the days the month itself does not cover. */
  const weekStart = (d: string) => view === "month" && dow(d) === 0;
  const outOfMonth = (d: string) => view === "month" && focusMonth >= 0 && new Date(d + "T00:00:00").getMonth() !== focusMonth;

  const { data, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: () => callSocials<{ clients: SClient[]; posts: Post[]; weeks: Week[] }>({ action: "load", from, to, weekFrom: "0001-01-01" }),
    refetchInterval: 30000,
  });
  const { data: links = [] } = useSocialVideoLinks();
  const { data: allVideos = [] } = useVideoItems();
  const videos = useMemo(() => socialVideos(allVideos), [allVideos]);
  const { data: edits = [] } = useSocialEdits();
  const { data: delivered = [], isLoading: deliveryLoading, error: deliveryError } = useDeliveredVideos();
  const allocations = useMemo(() => new Map((data?.clients ?? []).map((c) => [c.id, deliveryWeeks(c, delivered, hibeClients, data?.weeks ?? [])])), [data, delivered, hibeClients]);
  const allItems = (c: SClient, ws: string) => allocations.get(c.id)?.get(ws) ?? [];

  const posts = useMemo(() => new Map((data?.posts ?? []).map((p) => [`${p.client_id}_${p.post_date}`, p])), [data]);
  const weeks = useMemo(() => new Map((data?.weeks ?? []).map((w) => [`${w.client_id}_${w.week_start}`, w])), [data]);
  const active = (data?.clients ?? []).filter((c) => c.is_active);
  const hibeName = (id: string) => hibeClients.find((c) => c.id === id)?.name ?? "Klant";
  const linkFor = (cid: string, d: string) => links.find((l) => l.social_client_id === cid && l.post_date === d);
  const effStatus = (cid: string, d: string): PostStatus => {
    const l = linkFor(cid, d);
    if (l) return socialLinkStatus(l, videos, edits);
    return posts.get(`${cid}_${d}`)?.status ?? "none";
  };

  /** Mondays of the weeks overlapping the visible range (for weekly-tracked clients in month view). */
  const rangeWeeks = useMemo(() => {
    const out: string[] = [];
    const m = mondayOf(new Date(from + "T00:00:00"));
    while (ymd(m) <= to) { out.push(ymd(m)); m.setDate(m.getDate() + 7); }
    return out;
  }, [from, to]);

  const savePost = async (c: string, date: string, patch: Partial<Post>) => {
    const cur = posts.get(`${c}_${date}`) ?? { client_id: c, post_date: date, status: "none" as PostStatus, note: null, title: null };
    const next = { ...cur, ...patch };
    qc.setQueryData(key, (old: any) => old && { ...old, posts: [...old.posts.filter((p: Post) => !(p.client_id === c && p.post_date === date)), next] });
    try {
      await callSocials({ action: "set_post", client_id: c, post_date: date, status: next.status, note: next.note || null, title: next.title || null });
      await qc.invalidateQueries({ queryKey: ["socials"] });
    }
    catch { toast.error("Kon niet opslaan"); qc.invalidateQueries({ queryKey: key }); }
  };
  const saveWeek = async (c: string, ws: string, items: Item[]) => {
    qc.setQueryData(key, (old: any) => old && { ...old, weeks: [...old.weeks.filter((w: Week) => !(w.client_id === c && w.week_start === ws)), { client_id: c, week_start: ws, count: 0, items }] });
    try {
      await callSocials({ action: "set_week", client_id: c, week_start: ws, items });
      await qc.invalidateQueries({ queryKey: ["socials"] });
    }
    catch { toast.error("Kon niet opslaan"); qc.invalidateQueries({ queryKey: key }); }
  };
  const link = async (cid: string, d: string, videoId: string) => {
    try { await linkSocialVideo(cid, d, videoId); qc.invalidateQueries({ queryKey: ["social-video-links"] }); }
    catch { toast.error("Koppelen mislukt"); }
  };
  const unlink = async (id: string) => {
    try { await unlinkSocialVideo(id); qc.invalidateQueries({ queryKey: ["social-video-links"] }); }
    catch { toast.error("Loskoppelen mislukt"); }
  };
  const linkEdit = async (cid: string, d: string, editId: string) => {
    try {
      await linkSocialEdit(cid, d, editId);
      await qc.invalidateQueries({ queryKey: ["social-video-links"] });
      setCell(null);
      toast.success("Edit ingepland voor publicatie");
    } catch { toast.error("Edit koppelen mislukt"); }
  };

  /** Progress per client over the visible range: [done, planned]. */
  const progress = (c: SClient): [number, number] => {
    if (c.tracking_mode === "weekly") {
      const ws = view === "week" ? [from] : rangeWeeks;
      const done = ws.reduce((n, w) => n + allItems(c, w).filter((i) => i.status === "scheduled").length, 0);
      return [done, c.weekly_target * ws.length];
    }
    const sts = dates.map((d) => effStatus(c.id, d));
    return [sts.filter((s) => s === "scheduled").length, sts.filter((s) => s !== "none").length];
  };

  const visible = (c: SClient) => {
    if (!openOnly) return true;
    const [done, planned] = progress(c);
    return !(planned > 0 && done >= planned);
  };
  const daily = active.filter((c) => c.tracking_mode !== "weekly" && visible(c));
  const weeklyClients = active.filter((c) => c.tracking_mode === "weekly" && visible(c));
  const [totDone, totPlanned] = active.reduce<[number, number]>((a, c) => { const [d, p] = progress(c); return [a[0] + d, a[1] + p]; }, [0, 0]);

  const lateInPeriod = to < today || (isCurrent && dow(today) >= 4);
  const barCls = (done: number, planned: number) =>
    planned > 0 && done >= planned ? "bg-[hsl(var(--success))]"
    : done === 0 && lateInPeriod ? "bg-destructive"
    : "bg-lime";

  if (isLoading || deliveryLoading) return <EmptyState text="Laden…" />;
  if (error) return <EmptyState text={"De checklist kon niet worden geladen: " + (error as Error).message} />;
  if (deliveryError) return <EmptyState text="Afleveren kon niet worden bijgewerkt. Probeer de pagina opnieuw te openen." />;
  const settingsDialog = <SocialsSettings open={settings} onOpenChange={setSettings} clients={data?.clients ?? []} hibeClients={hibeClients} />;
  if (active.length === 0) return (
    <div className="space-y-3 text-center">
      <EmptyState text="Er staan geen klanten in de checklist." />
      <button className="ui-control inline-flex h-10 items-center gap-2 rounded-control border border-border bg-card px-4 text-sm font-medium hover:bg-muted" onClick={() => setSettings(true)}><Settings className="h-4 w-4" />Checklist instellen</button>
      {settingsDialog}
    </div>
  );

  const colSpan = 1 + (view === "week" ? 7 : dates.length) + 1;
  const groupHeader = (label: string, sub: string) => (
    <tr key={label} className="bg-muted/60">
      <td colSpan={colSpan} className="sticky left-0 border border-border px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label} <span className="font-normal normal-case">— {sub}</span>
      </td>
    </tr>
  );

  /** Long names wrap to two lines; a trailing note like "(niet inplannen)" reads as secondary. */
  const nameParts = (n: string) => {
    const i = n.lastIndexOf(" (");
    return i > 0 && n.endsWith(")") ? [n.slice(0, i), n.slice(i)] : [n, ""];
  };

  const nameCell = (c: SClient) => {
    const [main, extra] = nameParts(c.name);
    return (
      <td className="sticky left-0 z-10 border border-border bg-card px-2 py-1 font-medium" title={c.name}>
        <span className="block truncate md:hidden">{c.abbreviation || c.name}</span>
        <span className="hidden md:line-clamp-2 md:leading-snug">
          {main}
          {extra && <span className="text-[11px] font-normal text-muted-foreground">{extra}</span>}
        </span>
      </td>
    );
  };

  const dayCell = (c: SClient, d: string) => {
    const k = `${c.id}_${d}`;
    const l = linkFor(c.id, d);
    const video = l ? videos.find((v) => v.id === l.video_item_id) : null;
    const edit = l ? edits.find((e) => e.id === l.edit_id) : null;
    const p = posts.get(k);
    const eff = effStatus(c.id, d);
    const st = statusOf(eff);
    const weekend = dow(d) >= 5;
    const hover = l ? (video ? `${video.title} · ${VIDEO_STATUS_LABEL[video.status]}` : edit ? `${edit.title} · Edit nog niet ingeleverd` : "Gekoppelde video") : [st.label, p?.title, p?.note].filter(Boolean).join(" — ");
    return (
      <td key={d} className={cn("border border-border p-0", weekStart(d) && "border-l-2 border-l-foreground/25", d === today && "ring-2 ring-inset ring-foreground")}>
        <button
          aria-label={`${c.name} ${d}: ${st.label}`}
          title={hover}
          onClick={() => setCell({ clientId: c.id, date: d })}
          className={cn("relative flex w-full items-center justify-center font-bold transition hover:brightness-95", view === "week" ? "h-9" : "aspect-square text-[11px]", eff === "none" && weekend ? "bg-muted" : cellCls(eff))}>
          {st.symbol}
          {(p?.note || p?.title) && !l && <span className="absolute bottom-0.5 right-0.5 h-1 w-1 rounded-control bg-current opacity-70" />}
          {l && <Link2 className="absolute right-0.5 top-0.5 h-2.5 w-2.5" aria-hidden />}
        </button>
      </td>
    );
  };

  /** Week view: automatic videos first (read-only, open the video), then the editable hand-made slots. */
  const weekBar = (c: SClient) => {
    const auto = allItems(c, from).filter((it) => it.videoId);
    const items = allItems(c, from).filter((it) => !it.videoId);
    const stored = (ws: string) => weekItems(weeks.get(`${c.id}_${ws}`));
    const slots = Math.max(c.weekly_target, auto.length + items.length);
    const fresh = (patch: Partial<Item>): Item => ({ id: crypto.randomUUID(), title: "", status: "in_progress", note: "", ...patch });
    /** Change slot idx; an empty slot becomes a new item. */
    const patchItem = (idx: number, patch: Partial<Item>) => {
      const item = items[idx];
      const ws = item?.sourceWeek ?? from;
      return saveWeek(c.id, ws, item ? stored(ws).map((v) => v.id === item.id ? { ...v, ...patch } : v) : [...stored(ws), fresh(patch)]);
    };
    return (
      <td colSpan={7} className="border border-border p-0">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${slots + 1}, minmax(0, 1fr))` }}>
          {auto.map((it) => {
            const st = statusOf(it.status);
            return (
              <Link key={it.id} to={`/hibe/videos/${it.videoId}`}
                title={`${it.title} — ${it.status === "scheduled" ? "Afgeleverd" : st.label} (automatisch uit Media)${it.sourceWeek < from ? ` · Vooruit afgeleverd vanuit week ${it.sourceWeek}` : ""}`}
                className={cn("relative flex h-9 w-full min-w-0 flex-col items-center justify-center font-bold leading-none transition hover:brightness-95", cellCls(it.status))}>
                <span>{st.symbol}</span>
                <span className="mt-0.5 max-w-full truncate px-1 text-[8px] font-medium opacity-80">{it.title}</span>
                <Link2 className="absolute right-0.5 top-0.5 h-2.5 w-2.5" aria-hidden />
              </Link>
            );
          })}
          {Array.from({ length: slots - auto.length }, (_, idx) => {
            const it = items[idx];
            const st = it ? statusOf(it.status) : null;
            const k = `week_${c.id}_${idx}`;
            return (
              <Popover key={it?.id ?? `empty-${idx}`} open={menu === k} onOpenChange={(o) => { if (!o && menu === k) setMenu(null); }}>
                <PopoverTrigger asChild>
                  <button
                    title={it ? `${it.title || "Video"} — ${st?.label}${it.sourceWeek < from ? ` · Vooruit afgeleverd vanuit week ${it.sourceWeek}` : ""}` : "Video toevoegen"}
                    aria-label={it ? `${c.name} video ${auto.length + idx + 1}: ${st?.label}` : `${c.name} video ${auto.length + idx + 1}: leeg`}
                    onClick={() => setMenu(k)}
                    className={cn("relative flex h-9 w-full min-w-0 flex-col items-center justify-center leading-none transition hover:brightness-95",
                      it ? cn("font-bold", cellCls(it.status)) : "bg-background/50")}>
                    {it ? (
                      <>
                        <span>{st?.symbol}</span>
                        {it.title && <span className="mt-0.5 max-w-full truncate px-1 text-[8px] font-medium opacity-80">{it.title}</span>}
                      </>
                    ) : <span className="h-1.5 w-1.5 rounded-control bg-muted-foreground/60" />}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-72 space-y-3">
                  <p className="text-sm font-semibold">{c.name} · video {auto.length + idx + 1}</p>
                  {it && it.sourceWeek < from && <p className="text-xs text-muted-foreground">Vooruit afgeleverd vanuit de week van {it.sourceWeek}.</p>}
                  <div className="overflow-hidden rounded-md border border-border">
                    {WEEKLY.map((s) => { const x = statusOf(s); return (
                      <button key={s} onClick={() => { patchItem(idx, { status: s }); if (!it) setMenu(null); }}
                        className={cn("flex w-full items-center gap-2 border-l-4 px-3 py-2 text-left text-sm transition hover:bg-muted/60", statusBarCls(s), it?.status === s ? "bg-muted font-semibold" : "bg-card")}>
                        <b className="w-4 text-center">{x.symbol || "–"}</b>{s === "scheduled" ? "Afgeleverd" : x.label}
                      </button>); })}
                  </div>
                  <PostFields title={it?.title ?? ""} note={it?.note ?? ""} onSave={(t, n) => patchItem(idx, { title: t, note: n })} />
                  {it && <button onClick={() => { saveWeek(c.id, it.sourceWeek, stored(it.sourceWeek).filter((v) => v.id !== it.id)); setMenu(null); }} className="inline-flex items-center gap-1 text-xs text-destructive"><Trash2 className="h-3 w-3" />Verwijderen</button>}
                </PopoverContent>
              </Popover>
            );
          })}
          <button aria-label="Video toevoegen" onClick={() => saveWeek(c.id, from, [...stored(from), fresh({})])}
            className="flex h-9 items-center justify-center text-muted-foreground transition hover:bg-background/60"><Plus className="h-3.5 w-3.5" /></button>
        </div>
      </td>
    );
  };

  /** Month view: one summary cell per week; a click opens that week to fill it in. Cell for a weekly-tracked client, spanning that week's days in the month. */
  const monthWeekCell = (c: SClient, ws: string) => {
    const items = allItems(c, ws);
    const done = items.filter((i) => i.status === "scheduled").length;
    const ahead = items.filter((i) => i.status === "scheduled" && i.sourceWeek < ws).length;
    const target = c.weekly_target;
    const monday = new Date(ws + "T00:00:00");
    const sunday = new Date(monday); sunday.setDate(sunday.getDate() + 6);
    const start = ws < from ? new Date(from + "T00:00:00") : monday;
    const end = ymd(sunday) > to ? new Date(to + "T00:00:00") : sunday;
    const span = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    const cls = items.length === 0 ? "bg-card text-muted-foreground"
      : done >= target ? "bg-[hsl(var(--social-green-bg))] text-[hsl(var(--social-green-fg))]"
      : "bg-[hsl(var(--social-blue-bg))] text-[hsl(var(--social-blue-fg))]";
    return (
      <td key={ws} colSpan={span} className={cn("border border-border p-0", weekStart(ws) && "border-l-2 border-l-foreground/25")} title={`Week van ${monday.getDate()} ${monday.toLocaleString("nl-NL", { month: "short" })}: ${done} van ${target} afgeleverd`}>
        <button type="button" aria-label={`${c.name} week van ${monday.getDate()} ${monday.toLocaleString("nl-NL", { month: "short" })}: ${done} van ${target} afgeleverd, openen`}
          onClick={() => { setView("week"); setOffset(Math.round((monday.getTime() - mondayOf(new Date()).getTime()) / (7 * 86400000))); }}
          className={cn("flex min-h-[28px] w-full flex-col items-center justify-center text-[11px] font-bold tabular transition hover:brightness-95", cls)}><span>{done}/{target}</span>{ahead > 0 && <span className="text-[9px] font-medium">{ahead} vooruit afgeleverd</span>}</button>
      </td>
    );
  };

  const periodWord = view === "week" ? "deze week" : "deze maand";

  /** Everything the right-hand sidebar needs to know about the open cell. */
  const cellPost = cell ? posts.get(`${cell.clientId}_${cell.date}`) ?? null : null;
  const cellLink = cell ? linkFor(cell.clientId, cell.date) ?? null : null;
  const cellVideo = cellLink ? videos.find((v) => v.id === cellLink.video_item_id) ?? null : null;
  const cellEff: PostStatus = cell ? effStatus(cell.clientId, cell.date) : "none";
  const cellLabel = cell ? (data?.clients ?? []).find((c) => c.id === cell.clientId)?.name ?? hibeName(cell.clientId) : "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {weekOnly ? <Tag className="">Deze week · {label}</Tag> : <>
        <button aria-label={view === "week" ? "Vorige week" : "Vorige maand"} className="round-btn h-8 w-8" onClick={() => setOffset(offset - 1)}><ChevronLeft className="h-4 w-4" /></button>
        <Tag className="">{label}</Tag>
        <button aria-label={view === "week" ? "Volgende week" : "Volgende maand"} className="round-btn h-8 w-8" onClick={() => setOffset(offset + 1)}><ChevronRight className="h-4 w-4" /></button>
        </>}
        {!weekOnly && <SegmentedControl label="Checklistperiode" value={view} onChange={(v) => { if (v === "week" || v === "month") setView(v); setOffset(0); }} options={[{ value: "week", label: "Deze week" }, { value: "month", label: "Deze maand" }]} />}
        <FilterChip className=" h-8 px-3 text-xs" aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)}>Alleen open</FilterChip>
        <button aria-label="Checklist instellen" title="Checklist instellen" className="round-btn h-8 w-8" onClick={() => setSettings(true)}><Settings className="h-4 w-4" /></button>
        <span className="ml-auto text-sm text-muted-foreground tabular"><b className="text-foreground">{totDone}</b> van {totPlanned} posts ingepland {periodWord}</span>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {STATUSES.slice(1).map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><span className={cn("flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold", cellCls(s.key))} aria-hidden />{s.label}</span>)}
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full table-fixed border-collapse text-xs" style={{ minWidth: view === "week" ? 640 : 160 + dates.length * 25 + 112 }}>
          <colgroup><col className={view === "week" ? "w-32 md:w-44" : "w-40"} />{dates.map((d) => <col key={d} className={view === "week" ? undefined : "w-[25px]"} />)}<col className={view === "week" ? "w-32 md:w-36" : "w-28"} /></colgroup>
          <thead>
            {view === "month" && (
              <tr>
                <th className="sticky left-0 z-10 border border-border bg-card" aria-hidden />
                {bands.map((b) => {
                  const m = new Date(b.start + "T00:00:00");
                  return (
                    <th key={b.start} colSpan={7} className="border border-border border-l-2 border-l-foreground/25 bg-muted/70 px-1.5 py-1 text-left text-[11px] font-semibold text-muted-foreground">
                      week {isoWeek(m)} · {m.getDate()} {m.toLocaleString("nl-NL", { month: "short" })}
                    </th>
                  );
                })}
                <th className="border border-border bg-card" aria-hidden />
              </tr>
            )}
            <tr>
              <th className="sticky left-0 z-10 border border-border bg-card px-2 py-1.5 text-left font-medium text-muted-foreground">Klant</th>
              {dates.map((d, i) => (
                <th key={d} className={cn("border border-border px-1 py-1 font-medium", weekStart(d) && "border-l-2 border-l-foreground/25", d === today ? "bg-foreground text-background" : dow(d) >= 5 ? "bg-muted text-muted-foreground" : "bg-background text-muted-foreground", outOfMonth(d) && "opacity-50")}>
                  <div>{view === "week" ? DAYS[i] : DOW_LETTERS[dow(d)]}</div><div>{new Date(d + "T00:00:00").getDate()}</div>
                </th>
              ))}
              <th className="border border-border bg-card px-2 py-1.5 text-left font-medium text-muted-foreground">{view === "week" ? "Deze week" : "Deze maand"}</th>
            </tr>
          </thead>
          <tbody>
            {daily.length > 0 && groupHeader("Wij plannen in", "planning per dag")}
            {daily.map((c) => {
              const [done, planned] = progress(c);
              return (
                <tr key={c.id}>
                  {nameCell(c)}
                  {dates.map((d) => dayCell(c, d))}
                  <td className="border border-border px-2 py-1"><WeekBar done={done} planned={planned} barCls={barCls(done, planned)} /></td>
                </tr>
              );
            })}
            {weeklyClients.length > 0 && groupHeader("Afleveren", view === "week" ? "aantal edits per week" : "edits per week, samengevat")}
            {weeklyClients.map((c) => {
              const [done, planned] = progress(c);
              return (
                <tr key={c.id}>
                  {nameCell(c)}
                  {view === "week" ? weekBar(c) : rangeWeeks.map((ws) => monthWeekCell(c, ws))}
                  <td className="border border-border px-2 py-1"><WeekBar done={done} planned={planned} barCls={barCls(done, planned)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Klik op een vakje voor status, titel en het koppelen van een video. Bij Afleveren schuiven afleveringen boven het weekdoel automatisch door naar volgende weken, als vooruit afgeleverd. De publicatieplanning blijft gelijk. Klik op een weekvakje om zelf iets toe te voegen.</p>
      {settingsDialog}
      <SocialsCellPanel
        cell={cell}
        cellLabel={cellLabel}
        eff={cellEff}
        post={cellPost}
        link={cellLink}
        links={links}
        video={cellVideo}
        videos={videos}
        edits={edits}
        edit={cellLink ? edits.find((e) => e.id === cellLink.edit_id) ?? null : null}
        clientName={hibeName}
        onSave={(patch) => { if (cell) savePost(cell.clientId, cell.date, patch); }}
        onLink={(videoId) => { if (cell) { link(cell.clientId, cell.date, videoId); setCell(null); } }}
        onLinkEdit={(editId) => { if (cell) linkEdit(cell.clientId, cell.date, editId); }}
        onUnlink={() => { if (cellLink) unlink(cellLink.id); }}
        onClose={() => setCell(null)}
      />
    </div>
  );
}

function WeekBar({ done, planned, barCls }: { done: number; planned: number; barCls: string }) {
  const pct = planned > 0 ? Math.min(100, (done / planned) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-control bg-background">
        <div className={cn("h-full rounded-control transition-all", barCls)} style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-xs tabular text-muted-foreground">{done}/{planned}</span>
    </div>
  );
}
