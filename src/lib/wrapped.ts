import { groupPosted } from "./posted-videos";

export type WrappedRow = { id: string; network: string; title: string | null; views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null; published_at: string | null; url: string | null; thumbnail_url: string | null };
export type WrappedVideo = { id: string; title: string | null; thumbnail_url: string | null; published_at: string | null; networks: string[]; views: number; likes: number; comments: number; shares: number; saves: number };
export type Metric = "views" | "likes" | "comments" | "shares" | "saves";
export type Wrapped = {
  year: number; videoCount: number; postCount: number; totals: Record<Metric, number>;
  mostViewed: WrappedVideo | null; mostLiked: WrappedVideo | null; mostShared: WrappedVideo | null; mostCommented: WrappedVideo | null; mostSaved: WrappedVideo | null;
  topChannel: { network: string; views: number; share: number } | null;
  bestMonth: { month: number; views: number; videos: number } | null;
  bestWeekday: { day: number; avgViews: number; videos: number } | null;
  top5: WrappedVideo[];
};

/** Wrapped is shown every December for that year, and stays through January for the year before. */
export function wrappedYear(now: Date): number | null {
  const m = now.getMonth();
  return m === 11 ? now.getFullYear() : m === 0 ? now.getFullYear() - 1 : null;
}

const METRICS: Metric[] = ["views", "likes", "comments", "shares", "saves"];
const best = (list: WrappedVideo[], m: Metric) => {
  const top = [...list].sort((a, b) => b[m] - a[m] || b.views - a.views)[0];
  return top && top[m] > 0 ? top : null;
};

/** Year review from the synced videos: the same video on several channels counts once, its numbers summed. */
export function buildWrapped(rows: WrappedRow[], year: number): Wrapped {
  const mine = rows.filter((r) => r.published_at?.slice(0, 4) === String(year));
  const byId = new Map(mine.map((r) => [r.id, r]));
  const videos: WrappedVideo[] = groupPosted(mine).map((g) => {
    const v: WrappedVideo = { id: g.id, title: g.title, thumbnail_url: g.thumbnail_url, published_at: g.published_at, networks: g.posts.map((p) => p.network), views: 0, likes: 0, comments: 0, shares: 0, saves: 0 };
    for (const p of g.posts) { const r = byId.get(p.id); if (r) for (const m of METRICS) v[m] += r[m] ?? 0; }
    return v;
  });
  const totals = { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 };
  for (const v of videos) for (const m of METRICS) totals[m] += v[m];

  const perNet = new Map<string, number>();
  for (const r of mine) perNet.set(r.network, (perNet.get(r.network) ?? 0) + (r.views ?? 0));
  const net = [...perNet].sort((a, b) => b[1] - a[1])[0];

  const months = Array.from({ length: 12 }, (_, month) => ({ month, views: 0, videos: 0 }));
  const days = Array.from({ length: 7 }, (_, day) => ({ day, views: 0, videos: 0 }));
  for (const v of videos) {
    if (!v.published_at) continue;
    const mo = months[Number(v.published_at.slice(5, 7)) - 1], d = days[new Date(v.published_at).getUTCDay()];
    if (mo) { mo.views += v.views; mo.videos++; }
    if (d) { d.views += v.views; d.videos++; }
  }
  const month = [...months].sort((a, b) => b.views - a.views)[0];
  // A weekday needs at least three videos, otherwise one lucky hit decides it.
  const day = days.filter((d) => d.videos >= 3).map((d) => ({ day: d.day, videos: d.videos, avgViews: Math.round(d.views / d.videos) })).sort((a, b) => b.avgViews - a.avgViews)[0];

  return {
    year, videoCount: videos.length, postCount: mine.length, totals,
    mostViewed: best(videos, "views"), mostLiked: best(videos, "likes"), mostShared: best(videos, "shares"), mostCommented: best(videos, "comments"), mostSaved: best(videos, "saves"),
    topChannel: net && totals.views > 0 ? { network: net[0], views: net[1], share: Math.round((net[1] / totals.views) * 100) } : null,
    bestMonth: month && month.views > 0 ? month : null,
    bestWeekday: day && day.avgViews > 0 ? day : null,
    top5: videos.slice(0, 5),
  };
}

export type FollowerPoint = { network: string; followers: number | null };
export type FollowerGrowth = { start: number; end: number; gained: number; channels: { network: string; start: number; end: number }[] };
/** Followers gained over the year: per channel the first and the last known count, summed. Pass every row of the year — a channel whose history starts later must still count. */
export function followerGrowth(first: FollowerPoint[], last: FollowerPoint[]): FollowerGrowth | null {
  const pick = (rows: FollowerPoint[]) => { const m = new Map<string, number>(); for (const r of rows) if (r.followers != null && !m.has(r.network)) m.set(r.network, r.followers); return m; };
  const a = pick(first), b = pick(last);
  const channels = [...a].filter(([k]) => b.has(k)).map(([network, start]) => ({ network, start, end: b.get(network)! })).sort((x, y) => y.end - x.end);
  if (!channels.length) return null;
  const start = channels.reduce((n, c) => n + c.start, 0), end = channels.reduce((n, c) => n + c.end, 0);
  return { start, end, gained: end - start, channels };
}
