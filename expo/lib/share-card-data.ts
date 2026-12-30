import type { GetClientResultsOutput } from "@/lib/api.gen";
import { fmtCount } from "@/lib/format";

export type SharePeriod = "month" | "7d" | "30d" | "90d" | "12m";

export const SHARE_PERIODS: { label: string; value: SharePeriod }[] = [
  { label: "Deze maand", value: "month" },
  { label: "7 dagen", value: "7d" },
  { label: "30 dagen", value: "30d" },
  { label: "90 dagen", value: "90d" },
  { label: "12 maanden", value: "12m" },
];

export function sharePeriod(value: unknown): SharePeriod | null {
  return SHARE_PERIODS.find((p) => p.value === value)?.value ?? null;
}

/** What the results card says. Every figure is of one period; a figure that is missing, zero or negative is not on the card. */
export type ResultsCard = {
  clientName: string | null;
  /** A path on our own API or an https link. */
  logo: string | null;
  /** "December 2026" */
  period: string;
  /** All channels together, written out: "247.600". */
  views: string | null;
  /** The most watched video published in the period; `cover` decides whether the phone is drawn. */
  best: { views: string; channel: string; cover: string | null } | null;
  stats: { value: string; label: string }[];
};

const dots = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const counts = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && Math.round(n) > 0;

export function resultsCard(
  results: GetClientResultsOutput,
  who: { clientName: string | null; clientLogo?: string | null } | null,
): ResultsCard {
  const t = results.totals;
  const top = results.topVideos[0];
  const stats: ResultsCard["stats"] = [];
  if (counts(t.followersGrowth)) stats.push({ value: `+${fmtCount(t.followersGrowth)}`, label: "nieuwe volgers" });
  if (counts(t.interactions)) stats.push({ value: fmtCount(t.interactions), label: "interacties" });
  if (counts(t.posts)) stats.push({ value: fmtCount(t.posts), label: Math.round(t.posts) === 1 ? "post" : "posts" });
  return {
    clientName: who?.clientName?.trim() || null,
    logo: who?.clientLogo ?? null,
    period: results.shareLabel || results.rangeLabel,
    views: counts(t.views) ? dots(t.views) : null,
    best: top && counts(top.views) ? { views: fmtCount(top.views), channel: top.label, cover: top.thumb ?? null } : null,
    stats,
  };
}
