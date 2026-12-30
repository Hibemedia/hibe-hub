import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl, thumbUrl } from "@/lib/api-schemas/client-app";
import { movers, PerformancePeriod, TeamPerformance } from "@/lib/api-schemas/team-socials";
import { dashboardRange } from "@/lib/dashboard-view";
import { pctChange, totalsFor, type DailyStat } from "@/lib/stats";
import { requireTeam } from "@/lib/team.server";

const PAGE = 1000;
const EMPTY = { from: null, to: null, views: 0, previousViews: null, change: null, videos: [], rising: [], falling: [] };

// Prestaties on Home: every client together, with the same windows and sums as the website's dashboard.
export const Route = createFileRoute("/api/public/team-performance")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamPerformance",
        input: z.object({ period: PerformancePeriod.optional() }),
        output: TeamPerformance,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          // The website shows these totals to beheerders only; the phone follows it.
          const lead = await supabase.rpc("is_beheerder", { _user_id: userId });
          if (lead.error) throw lead.error;
          if (lead.data !== true) return { allowed: false, ...EMPTY };

          const last = await supabase.from("daily_stats").select("date").or("followers.not.is.null,views.not.is.null").order("date", { ascending: false }).limit(1).maybeSingle();
          if (last.error) throw last.error;
          const range = dashboardRange(input.period ?? "30d", last.data?.date ?? null);
          const stats: (DailyStat & { client_id: string })[] = [];
          for (let from = 0; ; from += PAGE) {
            let q = supabase.from("daily_stats").select("client_id, network, date, followers, views, interactions, posts").lte("date", range.end).order("date").order("id").range(from, from + PAGE - 1);
            if (range.prevStart) q = q.gte("date", range.prevStart);
            const { data, error } = await q;
            if (error) throw error;
            stats.push(...(data as (DailyStat & { client_id: string })[]));
            if (data.length < PAGE) break;
          }
          let top = supabase.from("videos").select("id, client_id, title, views, url, thumbnail_url").order("views", { ascending: false }).order("id").limit(5);
          top = top.lt("published_at", new Date(new Date(`${range.end}T00:00:00Z`).getTime() + 86_400_000).toISOString());
          if (range.start) top = top.gte("published_at", range.start);
          const [videos, clients] = await Promise.all([top, supabase.from("clients").select("id, name, logo_url, video_only, archived_at").order("id").limit(1000)]);
          if (videos.error) throw videos.error;
          if (clients.error) throw clients.error;

          const byClient = new Map<string, DailyStat[]>();
          for (const r of stats) byClient.set(r.client_id, [...(byClient.get(r.client_id) ?? []), r]);
          const rows = [...byClient.entries()].map(([clientId, list]) => {
            const now = totalsFor(list, range.start, range.end);
            const before = range.prevStart ? totalsFor(list, range.prevStart, range.prevEnd) : null;
            return { clientId, views: now.views, previous: before?.hasData ? before.views : null };
          });
          const views = rows.reduce((n, r) => n + r.views, 0);
          const previousViews = range.prevStart ? rows.reduce((n, r) => n + (r.previous ?? 0), 0) : null;
          const known = new Map(clients.data.map((c) => [c.id, c]));
          const ranked = movers(
            rows.flatMap((r) => {
              const c = known.get(r.clientId);
              // Like the website's ranking: clients with the full package that are still active.
              return c && !c.video_only && !c.archived_at ? [{ clientId: r.clientId, client: c.name, logo: logoUrl(c.logo_url), views: r.views, change: pctChange(r.views, r.previous) }] : [];
            }),
          );
          return {
            allowed: true,
            from: range.start,
            to: range.end,
            views,
            previousViews,
            change: pctChange(views, previousViews),
            videos: videos.data.map((v) => ({ id: v.id, title: v.title?.trim() || "Zonder titel", client: known.get(v.client_id)?.name ?? "Klant", views: v.views ?? 0, cover: thumbUrl(v.thumbnail_url), url: v.url && /^https:\/\//i.test(v.url) ? v.url : null })),
            ...ranked,
          };
        },
      }),
    ),
  },
});
