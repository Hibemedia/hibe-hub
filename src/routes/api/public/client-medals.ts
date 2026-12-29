import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientMedals, medalCard, networkLabel } from "@/lib/api-schemas/client-app";
import { allRows, callerClient, thumbLinks } from "@/lib/client-app.server";
import { computeMedals, type MedalStat, type MedalVideo } from "@/lib/medals";
import { thisWeekRange } from "@/lib/stats";

// Medals for the caller's own client, computed from videos and daily_stats exactly as on the website; nothing is stored.
export const Route = createFileRoute("/api/public/client-medals")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientMedals",
        output: ClientMedals,
        handler: async ({ supabase, userId }) => {
          const none = { medals: [], week: [], hall: [] };
          const client = await callerClient(supabase, userId);
          if (!client) return { state: "empty" as const, ...none };
          if (client.videoOnly) return { state: "locked" as const, ...none };
          const [videos, stats] = await Promise.all([
            allRows<MedalVideo>((from, to) =>
              supabase.from("videos").select("id,network,title,views,published_at,url,thumbnail_url").eq("client_id", client.id).order("id").range(from, to),
            ),
            allRows<MedalStat>((from, to) =>
              supabase.from("daily_stats").select("network,date,followers,views,posts").eq("client_id", client.id).order("date").order("id").range(from, to),
            ),
          ]);
          if (!videos.length && !stats.length) return { state: "empty" as const, ...none };
          const byViews = [...videos].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
          const wk = thisWeekRange();
          const hall = byViews.slice(0, 5);
          const week = byViews.filter((v) => v.published_at && v.published_at >= wk.start && v.published_at < wk.end).slice(0, 5);
          const links = await thumbLinks(supabase, [...hall, ...week].map((v) => v.thumbnail_url));
          const row = (v: MedalVideo) => ({
            id: v.id, title: v.title || "Zonder titel", label: networkLabel(v.network), views: v.views ?? 0,
            url: v.url && /^https?:\/\//i.test(v.url) ? v.url : null, thumb: (v.thumbnail_url && links.get(v.thumbnail_url)) || null,
          });
          return { state: "ready" as const, medals: computeMedals(videos, stats).map(medalCard), week: week.map(row), hall: hall.map(row) };
        },
      }),
    ),
  },
});
