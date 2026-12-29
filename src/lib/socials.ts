import { WORKFLOW } from "./workflow";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PostStatus = "none" | "to_post" | "internal_check" | "client_check" | "in_progress" | "to_schedule" | "scheduled";
export const STATUSES: { key: PostStatus; symbol: string; label: string }[] = [
  { key: "none", symbol: "", label: "Leeg" },
  { key: "to_post", symbol: ".", label: "Moet gepost" },
  { key: "internal_check", symbol: "!", label: WORKFLOW.internal_review.label },
  { key: "client_check", symbol: "?", label: WORKFLOW.client_review.label },
  { key: "in_progress", symbol: "O", label: WORKFLOW.edit.label },
  { key: "to_schedule", symbol: "/", label: WORKFLOW.approved_client.label },
  { key: "scheduled", symbol: "X", label: WORKFLOW.scheduled.label },
];
export const WEEKLY: PostStatus[] = ["in_progress", "internal_check", "client_check", "to_post", "scheduled"];
export const statusOf = (k: string) => STATUSES.find((s) => s.key === k) ?? STATUSES[0]!;
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Monday of the week containing d (local date). */
export const mondayOf = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
/** The seven dates (Monday..Sunday) of the week containing d. */
export const weekDates = (d: Date) => { const m = mondayOf(d); return Array.from({ length: 7 }, (_, i) => { const x = new Date(m); x.setDate(x.getDate() + i); return ymd(x); }); };

export type WeekBand = { start: string; end: string; dates: string[] };

/**
 * The whole weeks (Monday..Sunday) covering the month containing d. The month view
 * uses this so a week is never cut in half: it starts on the Monday of the week that
 * contains the 1st and ends on the Sunday of the week that contains the last day.
 */
export function monthWeeks(d: Date): WeekBand[] {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const out: WeekBand[] = [];
  const m = mondayOf(first);
  while (ymd(m) <= ymd(last)) {
    const dates = weekDates(m);
    out.push({ start: dates[0]!, end: dates[6]!, dates }); // a week always has seven dates
    m.setDate(m.getDate() + 7);
  }
  return out;
}

/** ISO-8601 week number: week 1 is the Monday-based week containing the first Thursday of the year. */
export function isoWeek(d: Date): number {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7) + 3); // Thursday of this week
  const first = new Date(x.getFullYear(), 0, 4);
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7) + 3); // Thursday of week 1
  return 1 + Math.round((x.getTime() - first.getTime()) / (7 * 86400000));
}

export type SClient = { id: string; name: string; abbreviation: string; category: string; is_active: boolean; tracking_mode: string; weekly_target: number };
export type Post = { client_id: string; post_date: string; status: PostStatus; note: string | null; title: string | null };
export type Item = { id: string; title: string; status: PostStatus; note: string; videoId?: string };
export type Week = { client_id: string; week_start: string; count: number; items: Item[] | null };

/** Weekly videos: stored items, or the legacy count of already delivered ones. */
export const weekItems = (w?: Week): Item[] => w?.items?.length ? w.items : Array.from({ length: w?.count ?? 0 }, (_, i) => ({ id: `legacy-${i}`, title: "", status: "scheduled" as PostStatus, note: "" }));

/** Videos that have been sent to the client, the source for the automatic "Afleveren" count. */
export type DeliveredVideo = { id: string; client_id: string; title: string; status: string; client_review_at: string };

/** The checklist and Video's keep their own client ids; names match once a trailing note like "(niet inplannen)" is dropped. */
export const socialNameKey = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();

/**
 * Automatic items of a weekly-tracked client: its videos count in the week they first went
 * to the client and read as delivered once the client approved them. Derived at read time, never stored.
 */
export function autoWeekItems(c: Pick<SClient, "name">, weekStart: string, videos: DeliveredVideo[], hibeClients: { id: string; name: string }[]): Item[] {
  const key = socialNameKey(c.name);
  const ids = new Set(hibeClients.filter((h) => socialNameKey(h.name) === key).map((h) => h.id));
  if (ids.size === 0) return [];
  return videos
    .filter((v) => ids.has(v.client_id) && v.client_review_at && ymd(mondayOf(new Date(v.client_review_at))) === weekStart)
    .map((v) => ({
      id: `auto-${v.id}`, videoId: v.id, title: v.title, note: "",
      status: (v.status === "approved_client" || v.status === "scheduled" || v.status === "archived" ? "scheduled" : v.status === "client_review" ? "client_check" : "in_progress") as PostStatus,
    }));
}

export type DeliveryItem = Item & { sourceWeek: string };

/** Allocate completed deliveries forward, without changing source rows or post dates. */
export function deliveryWeeks(c: SClient, videos: DeliveredVideo[], hibeClients: { id: string; name: string }[], weeks: Week[]): Map<string, DeliveryItem[]> {
  const sources = new Set(weeks.filter((w) => w.client_id === c.id).map((w) => w.week_start));
  const ids = new Set(hibeClients.filter((h) => socialNameKey(h.name) === socialNameKey(c.name)).map((h) => h.id));
  videos.filter((v) => ids.has(v.client_id) && v.client_review_at).forEach((v) => sources.add(ymd(mondayOf(new Date(v.client_review_at)))));
  const result = new Map<string, DeliveryItem[]>();
  const target = Math.max(0, Math.floor(c.weekly_target));
  for (const sourceWeek of [...sources].sort()) {
    const items = [...autoWeekItems(c, sourceWeek, [...videos].sort((a, b) => a.client_review_at.localeCompare(b.client_review_at) || a.id.localeCompare(b.id)), hibeClients), ...weekItems(weeks.find((w) => w.client_id === c.id && w.week_start === sourceWeek))];
    for (const item of items) {
      let destination = sourceWeek;
      if (target > 0 && item.status === "scheduled") {
        while ((result.get(destination) ?? []).filter((i) => i.status === "scheduled").length >= target) {
          const next = new Date(destination + "T00:00:00");
          next.setDate(next.getDate() + 7);
          destination = ymd(next);
        }
      }
      result.set(destination, [...(result.get(destination) ?? []), { ...item, sourceWeek }]);
    }
  }
  return result;
}

export function useDeliveredVideos() {
  return useQuery({
    queryKey: SOCIAL_QUERY_KEYS.delivered,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("video_items").select("id,client_id,title,status,client_review_at").not("client_review_at", "is", null).is("trashed_at", null);
      if (error) throw error;
      return (data ?? []) as DeliveredVideo[];
    },
  });
}

/** Cell colours, shared by the checklist page and the dashboard card. Same soft pastels as Review Hub. */
export const cellCls = (s: PostStatus) =>
  s === "scheduled" ? "bg-[hsl(var(--social-green-bg))] text-[hsl(var(--social-green-fg))]"
  : s === "none" ? "bg-card"
  : s === "to_post" ? "bg-[hsl(var(--social-amber-bg))] text-[hsl(var(--social-amber-fg))]"
  : s === "internal_check" ? "bg-[hsl(var(--social-orange-bg))] text-[hsl(var(--social-orange-fg))]"
  : s === "client_check" ? "bg-[hsl(var(--social-cyan-bg))] text-[hsl(var(--social-cyan-fg))]"
  : s === "in_progress" ? "bg-[hsl(var(--social-blue-bg))] text-[hsl(var(--social-blue-fg))]"
  : "bg-[hsl(var(--social-purple-bg))] text-[hsl(var(--social-purple-fg))]"; // to_schedule

/** Click cycles a cell to the next status in this order. */
export const STATUS_CYCLE: PostStatus[] = ["none", "to_post", "internal_check", "client_check", "in_progress", "to_schedule", "scheduled"];
export const nextStatus = (cur: PostStatus): PostStatus => STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length]!;

/** A linked checklist cell follows the status of its video in Video's. */
export const videoToPostStatus = (s: string): PostStatus =>
  s === "internal_review" ? "internal_check"
  : s === "feedback" ? "in_progress"
  : s === "client_review" ? "client_check"
  : s === "scheduled" || s === "archived" ? "scheduled"
  : "to_schedule"; // approved_internal, ready_for_client, approved_client

export type SocialVideoLink = { id: string; social_client_id: string; post_date: string; video_item_id: string | null; edit_id?: string | null };
export type SocialEdit = { id: string; client_id: string; title: string; status: string; video_item_id: string | null };

/** Share mutation prefixes with Media/Edits so checklist data cannot stay behind. */
export const SOCIAL_QUERY_KEYS = {
  delivered: ["video-items", "social-delivered"] as const,
  edits: ["edits", "social"] as const,
};

export function filterPickableEdits(edits: SocialEdit[], query: string, clientName: (id: string) => string, onlyClientName?: string | null, links: SocialVideoLink[] = []) {
  const reserved = new Set(links.map((l) => l.edit_id).filter(Boolean));
  return filterPickableVideos(edits.filter((e) => e.status !== "delivered" && !e.video_item_id && !reserved.has(e.id)), query, clientName, onlyClientName);
}

/** The checklist only knows videos that are still in Media: a trashed video is neither offered nor shown as linked. */
export const socialVideos = <T extends { trashed_at?: string | null }>(videos: T[]): T[] => videos.filter((v) => !v.trashed_at);

/** Until delivery, a reserved edit stays in montage, not approved or published. */
export function socialLinkStatus(link: SocialVideoLink, videos: { id: string; status: string }[], edits: SocialEdit[]): PostStatus {
  const edit = edits.find((e) => e.id === link.edit_id);
  const video = videos.find((v) => v.id === (link.video_item_id ?? edit?.video_item_id));
  return video ? videoToPostStatus(video.status) : edit ? "in_progress" : "none";
}

export function useSocialEdits() {
  return useQuery({
    queryKey: SOCIAL_QUERY_KEYS.edits,
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase.from("edits").select("id,client_id,title,status,video_item_id").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SocialEdit[];
    },
  });
}

/**
 * Videos that can be linked to a checklist cell: unscheduled videos outside the archive
 * that are not reserved elsewhere, narrowed by a free-text search and optionally by client name.
 * The checklist and Video's keep their own client ids, so the name is the only thing
 * both sides agree on.
 */
export function filterPickableVideos<T extends { id: string; client_id: string; title: string; status: string }>(
  videos: T[],
  query: string,
  clientName: (id: string) => string,
  onlyClientName?: string | null,
  links: SocialVideoLink[] = [],
  edits: SocialEdit[] = [],
): T[] {
  const q = query.trim().toLowerCase();
  const only = onlyClientName ? socialNameKey(onlyClientName) : null;
  const reserved = new Set(links.flatMap((l) => {
    const deliveredId = edits.find((e) => e.id === l.edit_id)?.video_item_id;
    return [l.video_item_id, deliveredId].filter((id): id is string => !!id);
  }));
  return videos.filter((v) =>
    v.status !== "archived"
    && v.status !== "scheduled"
    && !reserved.has(v.id)
    && (!only || socialNameKey(clientName(v.client_id)) === only)
    && (!q || v.title.toLowerCase().includes(q) || clientName(v.client_id).toLowerCase().includes(q)),
  );
}

/** Links between checklist cells and Video's items, stored in HIBE Hub itself. */
export function useSocialVideoLinks() {
  return useQuery({
    queryKey: ["social-video-links"],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("social_post_video_links").select("id,social_client_id,post_date,video_item_id,edit_id");
      if (error) throw error;
      return (data ?? []) as SocialVideoLink[];
    },
  });
}
export async function linkSocialVideo(socialClientId: string, postDate: string, videoItemId: string) {
  const { error } = await (supabase as any).from("social_post_video_links").upsert({ social_client_id: socialClientId, post_date: postDate, video_item_id: videoItemId, edit_id: null }, { onConflict: "social_client_id,post_date" });
  if (error) throw error;
}
export async function linkSocialEdit(socialClientId: string, postDate: string, editId: string) {
  const { error } = await supabase.from("social_post_video_links").upsert({ social_client_id: socialClientId, post_date: postDate, video_item_id: null, edit_id: editId }, { onConflict: "social_client_id,post_date" });
  if (error) throw error;
}
export async function unlinkSocialVideo(id: string) {
  const { error } = await (supabase as any).from("social_post_video_links").delete().eq("id", id);
  if (error) throw error;
}

/** Compact dashboard preview: one row per client, open work first, capped at `limit`. */
export type PreviewCell = { date: string; status: PostStatus; linked: boolean };
export type PreviewRow = { id: string; name: string; abbreviation: string; cells: PreviewCell[]; done: number; target: number; open: boolean };
export function socialPreviewRows(
  clients: SClient[],
  posts: Post[],
  weeks: Week[],
  links: SocialVideoLink[],
  videos: { id: string; status: string }[],
  dates: string[],
  weekFrom: string,
  limit: number,
  edits: SocialEdit[] = [],
  weeklyItems?: (c: SClient, weekStart: string) => Item[],
): { rows: PreviewRow[]; hidden: number; done: number; planned: number } {
  const rows = clients.filter((c) => c.is_active).map((c) => {
    let cells: PreviewCell[];
    if (c.tracking_mode === "weekly") {
      const w = weeks.find((x) => x.client_id === c.id && x.week_start === weekFrom);
      const items = weeklyItems ? weeklyItems(c, weekFrom) : weekItems(w);
      cells = [...items.map((it) => ({ date: weekFrom, status: it.status, linked: false })),
        ...Array.from({ length: Math.max(0, c.weekly_target - items.length) }, () => ({ date: weekFrom, status: "none" as PostStatus, linked: false }))];
    } else {
      cells = dates.map((d) => {
        const l = links.find((x) => x.social_client_id === c.id && x.post_date === d);
        return { date: d, status: l ? socialLinkStatus(l, videos, edits) : posts.find((p) => p.client_id === c.id && p.post_date === d)?.status ?? "none", linked: !!l };
      });
    }
    const done = cells.filter((x) => x.status === "scheduled").length;
    const target = c.tracking_mode === "weekly" ? c.weekly_target : cells.filter((x) => x.status !== "none").length;
    return { id: c.id, name: c.name, abbreviation: c.abbreviation, cells, done, target, open: !(target > 0 && done >= target) };
  });
  rows.sort((a, b) => (a.open === b.open ? a.name.localeCompare(b.name) : a.open ? -1 : 1));
  const done = rows.reduce((n, r) => n + r.done, 0);
  const planned = rows.reduce((n, r) => n + r.target, 0);
  return { rows: rows.slice(0, limit), hidden: Math.max(0, rows.length - limit), done, planned };
}

/** One row of the checklist settings (gear): an existing client or a new one without id. */
export type ClientDraft = { id?: string; key: string; name: string; abbreviation: string; tracking_mode: "daily" | "weekly"; weekly_target: number; is_active: boolean };
export const toDraft = (c: SClient): ClientDraft => ({ id: c.id, key: c.id, name: c.name, abbreviation: c.abbreviation ?? "", tracking_mode: c.tracking_mode === "weekly" ? "weekly" : "daily", weekly_target: c.weekly_target ?? 0, is_active: c.is_active });

/** Why the settings cannot be saved yet, or null. Names must be unique because Media matches on them. */
export function clientDraftsError(drafts: ClientDraft[]): string | null {
  const seen = new Set<string>();
  for (const d of drafts) {
    const key = socialNameKey(d.name);
    if (!key) return "Vul bij elke klant een naam in.";
    if (seen.has(key)) return `${d.name.trim()} staat er twee keer in.`;
    seen.add(key);
    if (d.tracking_mode === "weekly" && !(Number.isInteger(d.weekly_target) && d.weekly_target >= 1 && d.weekly_target <= 50)) return `Kies bij ${d.name.trim()} een weekdoel van 1 tot 50.`;
  }
  return null;
}

/** Move row `index` one place up (-1) or down (1); out of range leaves the list as is. */
export function moveDraft<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[index], out[to]] = [out[to]!, out[index]!];
  return out;
}

/** Live call to the HIBE Review Hub checklist through the server-side proxy. */
export async function callSocials<T>(body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke("socials-proxy", { body: body as Record<string, unknown> });
  if (error) {
    // Pass on the readable reason the proxy gave (e.g. why a client cannot be removed).
    let reason: unknown;
    try { reason = (await (error as { context?: Response }).context?.json())?.error; } catch { /* keep the generic error */ }
    throw typeof reason === "string" ? new Error(reason) : error;
  }
  if ((data as { error?: unknown })?.error) throw new Error(String((data as { error?: unknown }).error));
  return data as T;
}
