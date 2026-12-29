import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientWrapped, wrappedSlides } from "@/lib/api-schemas/client-app";
import { allRows, callerClient, thumbLinks } from "@/lib/client-app.server";
import { buildWrapped, followerGrowth, wrappedYear, type WrappedRow } from "@/lib/wrapped";

// The year review of the caller's own client, derived at read time like the website; open in December and January only.
export const Route = createFileRoute("/api/public/client-wrapped")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientWrapped",
        output: ClientWrapped,
        handler: async ({ supabase, userId }) => {
          const year = wrappedYear(new Date());
          const client = await callerClient(supabase, userId);
          if (!client) return { state: "empty" as const, year, slides: [] };
          if (client.videoOnly) return { state: "locked" as const, year, slides: [] };
          if (year === null) return { state: "closed" as const, year, slides: [] };
          const rows = await allRows<WrappedRow>((from, to) =>
            supabase.from("videos").select("id,network,title,views,likes,comments,shares,saves,published_at,url,thumbnail_url")
              .eq("client_id", client.id).gte("published_at", `${year}-01-01`).lt("published_at", `${year + 1}-01-01`).order("published_at").order("id").range(from, to),
          );
          const w = buildWrapped(rows, year);
          if (w.videoCount === 0) return { state: "empty" as const, year, slides: [] };
          const points = await allRows<{ network: string; followers: number | null }>((from, to) =>
            supabase.from("daily_stats").select("network,followers").eq("client_id", client.id).gte("date", `${year}-01-01`).lte("date", `${year}-12-31`)
              .not("followers", "is", null).order("date").order("network").order("id").range(from, to),
          );
          const slides = wrappedSlides(w, followerGrowth(points, [...points].reverse()), client.name);
          const links = await thumbLinks(supabase, slides.map((s) => s.thumb));
          return { state: "ready" as const, year, slides: slides.map((s) => ({ ...s, thumb: (s.thumb && links.get(s.thumb)) || null })) };
        },
      }),
    ),
  },
});
