import { z } from "zod/v4";

import { ClientResults, resultsRange, viewSeries } from "@/lib/api-schemas/client-results";
import { type DailyStat, pctChange, totalsFor } from "@/lib/stats";

// The figures of every client on HIBE's phone. One client's figures are built by the same code as the
// client's own Resultaten screen, each from its own newest day of figures, so both always read the same.

export const OverviewPeriod = z.enum(["7d", "30d", "month", "prev_month"]);
export type OverviewPeriodValue = z.infer<typeof OverviewPeriod>;

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const OverviewClient = z.object({
  id: z.uuid(),
  name: z.string(),
  logo: z.string().nullable(),
  // false: no channels linked, or no figures in this period. Then there are no numbers at all, never a 0.
  linked: z.boolean(),
  views: z.number().nullable(),
  // Percent against the period before; null when there is nothing to compare with.
  change: z.number().nullable(),
  // Views per day of the period, oldest first; a day without figures is a gap.
  spark: z.array(z.number().nullable()),
  // Fell more than 25% against the period before.
  drop: z.boolean(),
  // Has figures but nothing posted in the last seven days.
  quiet: z.boolean(),
});
export const TeamResultsOverview = z.object({
  // Like the website: the totals of all clients are for beheerders.
  allowed: z.boolean(),
  period: OverviewPeriod,
  rangeLabel: z.string(),
  // When the figures were last brought in.
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
  views: z.number().nullable(),
  change: z.number().nullable(),
  clients: z.array(OverviewClient),
  videos: z.array(z.object({ id: z.string(), title: z.string(), client: z.string(), views: z.number(), cover: z.string().nullable(), url: z.string().nullable() })),
});
export type OverviewClientValue = z.infer<typeof OverviewClient>;

export const InternalNote = z.object({ text: z.string(), updatedAt: z.iso.datetime({ offset: true }), author: z.string() });
export const TeamClientResults = z.object({
  client: z.object({ id: z.uuid(), name: z.string(), logo: z.string().nullable(), videoOnly: z.boolean(), linked: z.boolean() }),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
  results: ClientResults,
  // HIBE's own note about this client. Never part of anything a client receives.
  internalNote: InternalNote.nullable(),
});
export const InternalNoteInput = z.object({ clientId: z.uuid(), text: z.string().max(4000) });
export const DAY = Day;

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
const monthBefore = (first: string) => {
  const d = new Date(`${first}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 10);
};
const day = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ""}`;

/** The days a period covers and the stretch it is compared with, counted from the newest day with figures. */
export function overviewRange(period: OverviewPeriodValue, last: string): { start: string; end: string; prevStart: string; prevEnd: string } {
  if (period !== "prev_month") return resultsRange(period, new Date(`${last}T00:00:00Z`));
  // The whole month before the newest figures, against the whole month before that.
  const thisMonth = `${last.slice(0, 7)}-01`;
  const start = monthBefore(thisMonth);
  return { start, end: addDays(thisMonth, -1), prevStart: monthBefore(start), prevEnd: addDays(start, -1) };
}

export const rangeLabel = (r: { start: string; end: string }) => `${day(r.start)} – ${day(r.end)}`;

/** The newest day a client has a figure for; null when it has none. */
export function lastFigureDay(stats: DailyStat[]): string | null {
  let last: string | null = null;
  for (const r of stats) if ((r.views != null || r.followers != null) && (!last || r.date > last)) last = r.date;
  return last;
}

/** One client's line in the overview. `posted`: whether anything was published in the last seven days. */
export function overviewClient(stats: DailyStat[], period: OverviewPeriodValue, posted: boolean): Pick<OverviewClientValue, "linked" | "views" | "change" | "spark" | "drop" | "quiet"> & { previous: number | null } {
  const none = { linked: false, views: null, previous: null, change: null, spark: [], drop: false, quiet: false };
  const last = lastFigureDay(stats);
  if (!last) return none;
  const r = overviewRange(period, last);
  const now = totalsFor(stats, r.start, r.end);
  if (!now.hasData) return none;
  const before = totalsFor(stats, r.prevStart, r.prevEnd);
  const change = before.hasData ? pctChange(now.views, before.views) : null;
  return {
    linked: true,
    views: now.views,
    previous: before.hasData ? before.views : null,
    change,
    spark: viewSeries(stats, "30d", r.start, r.end).map((p) => p.views),
    drop: change !== null && change < -25,
    quiet: !posted,
  };
}

/** All clients together: the sum of the lines, compared over the clients that have a period before to compare with. */
export function overviewTotal(rows: { views: number | null; previous: number | null }[]): { views: number | null; change: number | null } {
  const known = rows.filter((r): r is { views: number; previous: number | null } => r.views !== null);
  if (known.length === 0) return { views: null, change: null };
  const compared = known.filter((r) => r.previous !== null);
  return {
    views: known.reduce((n, r) => n + r.views, 0),
    change: pctChange(compared.reduce((n, r) => n + r.views, 0), compared.length ? compared.reduce((n, r) => n + (r.previous ?? 0), 0) : null),
  };
}
