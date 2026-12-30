import { z } from "zod/v4";

import { thumbUrl } from "@/lib/api-schemas/client-app";
import { type DailyStat, NETWORK_LABELS, type Network, pctChange, periodRange, totalsFor } from "@/lib/stats";

// What a client sees of their results on the phone: the same figures as Resultaten on the website.
// "month": the calendar month of the newest figures so far, for the share card ("December 2026").
export const ResultsPeriod = z.enum(["7d", "30d", "90d", "12m", "month"]);
export type ResultsPeriodValue = z.infer<typeof ResultsPeriod>;

const Point = z.object({
  // Full name of the slot, e.g. "3 nov" or "Week van 3 nov".
  label: z.string(),
  // Short axis label; empty where the axis stays clear.
  tick: z.string(),
  views: z.number().nullable(),
});

export const ClientResults = z.object({
  // locked: outside the client's package; empty: no channels linked or no figures yet.
  state: z.enum(["ready", "locked", "empty"]),
  period: ResultsPeriod,
  rangeLabel: z.string(),
  // The period as the share card names it: "December 2026" for a month, otherwise the dates with their year.
  shareLabel: z.string().optional(),
  totals: z.object({
    followers: z.number().nullable(),
    followersGrowth: z.number().nullable(),
    views: z.number(),
    viewsChange: z.number().nullable(),
    interactions: z.number(),
    interactionsChange: z.number().nullable(),
    posts: z.number(),
    postsChange: z.number().nullable(),
  }),
  // The calendar month of the newest figures so far ("december"); absent when the period does not reach back to its first day.
  // `change`: percent against the same days of the month before; null when those days are not in view or had no figures.
  month: z.object({ label: z.string(), views: z.number(), change: z.number().nullable().optional() }).nullable().optional(),
  // What HIBE wrote about a month's figures: the newest note of this month or the one before. `month`: "December 2026".
  note: z.object({ month: z.string(), text: z.string(), author: z.string() }).nullable().optional(),
  series: z.array(Point),
  networks: z.array(z.object({ network: z.string(), label: z.string(), followers: z.number().nullable(), views: z.number() })),
  topVideos: z.array(
    z.object({ id: z.uuid(), title: z.string(), label: z.string(), views: z.number(), url: z.string().nullable(), thumb: z.string().nullable().optional() }),
  ),
});
export type ClientResultsValue = z.infer<typeof ClientResults>;

export interface ResultVideoRow {
  id: string;
  network: string;
  title: string | null;
  views: number | null;
  url: string | null;
  thumbnail_url?: string | null;
}

const MONTH_NAMES = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const day = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ""}`;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
const networkLabel = (n: string) => NETWORK_LABELS[n as Network] ?? n;

const EMPTY_TOTALS: ClientResultsValue["totals"] = {
  followers: null, followersGrowth: null, views: 0, viewsChange: null, interactions: 0, interactionsChange: null, posts: 0, postsChange: null,
};

export function emptyResults(state: "locked" | "empty", period: ResultsPeriodValue): ClientResultsValue {
  return { state, period, rangeLabel: "", totals: EMPTY_TOTALS, series: [], networks: [], topVideos: [] };
}

/** The dates a period covers and the equally long stretch before it. "month" runs from the 1st to the newest day, against the same days of the month before. */
export function resultsRange(period: ResultsPeriodValue, today: Date): { start: string; end: string; prevStart: string; prevEnd: string } {
  if (period !== "month") {
    const r = periodRange(period, today);
    return { start: r.start!, end: r.end, prevStart: r.prevStart!, prevEnd: r.prevEnd! };
  }
  const end = today.toISOString().slice(0, 10);
  const start = `${end.slice(0, 7)}-01`;
  const first = new Date(`${start}T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() - 1);
  const prevStart = first.toISOString().slice(0, 10);
  // The month before can be shorter: 31 March is compared up to the last day of February.
  const lastOfPrev = addDays(start, -1);
  const sameDay = `${prevStart.slice(0, 7)}-${end.slice(8, 10)}`;
  return { start, end, prevStart, prevEnd: sameDay < lastOfPrev ? sameDay : lastOfPrev };
}

/** Views per slot: a day up to 30 days, a week for 90 days, a month for 12 months. A slot without rows is a gap. */
export function viewSeries(stats: DailyStat[], period: ResultsPeriodValue, start: string, end: string): ClientResultsValue["series"] {
  const perDay = new Map<string, number>();
  for (const r of stats) {
    if (r.date < start || r.date > end || r.views == null) continue;
    perDay.set(r.date, (perDay.get(r.date) ?? 0) + r.views);
  }
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);

  if (period === "7d" || period === "30d" || period === "month") {
    const step = period === "7d" ? 1 : 7;
    return days.map((d, i) => ({ label: day(d), tick: (days.length - 1 - i) % step === 0 ? day(d) : "", views: perDay.get(d) ?? null }));
  }

  const slots: { key: string; label: string; tick: string; views: number | null }[] = [];
  days.forEach((d, i) => {
    const key = period === "90d" ? String(Math.floor(i / 7)) : d.slice(0, 7);
    let slot = slots[slots.length - 1];
    if (!slot || slot.key !== key) {
      const month = MONTHS[Number(d.slice(5, 7)) - 1] ?? "";
      slot = { key, label: period === "90d" ? `Week van ${day(d)}` : `${month} ${d.slice(0, 4)}`, tick: period === "90d" ? "" : month, views: null };
      slots.push(slot);
    }
    const v = perDay.get(d);
    if (v != null) slot.views = (slot.views ?? 0) + v;
  });
  if (period === "90d") slots.forEach((s, i) => { if ((slots.length - 1 - i) % 4 === 0) s.tick = s.label.replace("Week van ", ""); });
  else slots.forEach((s, i) => { if ((slots.length - 1 - i) % 3 !== 0) s.tick = ""; });
  return slots.map(({ label, tick, views }) => ({ label, tick, views }));
}

/** This month so far against the same days of the month before (1–29 dec against 1–29 nov), so a half month is never held against a whole one. */
function monthChange(stats: DailyStat[], monthStart: string, end: string, loadedFrom: string, views: number): number | null {
  const first = new Date(`${monthStart}T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() - 1);
  const prevStart = first.toISOString().slice(0, 10);
  if (prevStart < loadedFrom) return null;
  // The month before can be shorter: 31 March is compared up to the last day of February.
  const lastOfPrev = addDays(monthStart, -1);
  const sameDay = `${prevStart.slice(0, 7)}-${end.slice(8, 10)}`;
  const before = totalsFor(stats, prevStart, sameDay < lastOfPrev ? sameDay : lastOfPrev);
  return before.hasData ? pctChange(views, before.views) : null;
}

/** The phone's results for one period, from the same rows and rules as the website's Resultaten page. */
export function buildResults(stats: DailyStat[], videos: ResultVideoRow[], period: ResultsPeriodValue, lastDataDate: string | null): ClientResultsValue {
  const range = resultsRange(period, lastDataDate ? new Date(`${lastDataDate}T00:00:00Z`) : new Date());
  const start = range.start;
  const cur = totalsFor(stats, start, range.end);
  if (!cur.hasData) return emptyResults("empty", period);
  const prev = totalsFor(stats, range.prevStart, range.prevEnd);
  const change = (c: number, p: number) => (prev.hasData ? pctChange(c, p) : null);

  const networks = Array.from(new Set(stats.filter((r) => r.date >= start && r.date <= range.end).map((r) => r.network)))
    .map((network) => {
      const t = totalsFor(stats, start, range.end, network);
      return { network, label: networkLabel(network), followers: t.followers, views: t.views };
    })
    .filter((n) => n.followers != null || n.views > 0)
    .sort((a, b) => b.views - a.views || a.label.localeCompare(b.label));

  const monthStart = `${range.end.slice(0, 7)}-01`;
  const monthViews = totalsFor(stats, monthStart, range.end).views;
  const month =
    range.prevStart && monthStart >= range.prevStart
      ? { label: MONTH_NAMES[Number(monthStart.slice(5, 7)) - 1] ?? "", views: monthViews, change: monthChange(stats, monthStart, range.end, range.prevStart, monthViews) }
      : null;

  const rangeLabel = period === "12m" ? `${day(start)} ${start.slice(0, 4)} – ${day(range.end)} ${range.end.slice(0, 4)}` : `${day(start)} – ${day(range.end)}`;
  const monthName = MONTH_NAMES[Number(range.end.slice(5, 7)) - 1] ?? "";

  return {
    state: "ready",
    period,
    month,
    rangeLabel,
    shareLabel:
      period === "month"
        ? `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${range.end.slice(0, 4)}`
        : period === "12m"
          ? rangeLabel
          : `${day(start)} – ${day(range.end)} ${range.end.slice(0, 4)}`,
    totals: {
      followers: cur.followers,
      followersGrowth: cur.followersGrowth,
      views: cur.views,
      viewsChange: change(cur.views, prev.views),
      interactions: cur.interactions,
      interactionsChange: change(cur.interactions, prev.interactions),
      posts: cur.posts,
      postsChange: change(cur.posts, prev.posts),
    },
    series: viewSeries(stats, period, start, range.end),
    networks,
    topVideos: videos.slice(0, 5).map((v) => ({ id: v.id, title: v.title?.trim() || "Zonder titel", label: networkLabel(v.network), views: v.views ?? 0, url: v.url, thumb: thumbUrl(v.thumbnail_url) })),
  };
}

/** "December 2026" for the first day of a month (2026-12-01). */
export function monthTitle(month: string): string {
  const name = MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? "";
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

/** First day of the month before the one `date` (yyyy-mm-dd) falls in: a note counts from there on. */
export function noteSince(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
}

/** The note the client reads: the newest one that is not older than last month; a blank one counts as none. */
export function pickMonthNote(rows: { month: string; body: string; author_id: string }[], today: string, names: Map<string, string>): NonNullable<ClientResultsValue["note"]> | null {
  const since = noteSince(today);
  const row = rows.filter((r) => r.month >= since && r.month <= today && r.body.trim()).sort((a, b) => (a.month < b.month ? 1 : -1))[0];
  if (!row) return null;
  return { month: monthTitle(row.month), text: row.body.trim(), author: names.get(row.author_id)?.trim().split(/\s+/)[0] ?? "" };
}
