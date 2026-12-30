import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { buildResults, ClientResults, emptyResults, noteSince, pickMonthNote, resultsRange, ResultsPeriod, type ResultVideoRow } from "@/lib/api-schemas/client-results";
import { callerClientId } from "@/lib/client-video.server";
import type { DailyStat } from "@/lib/stats";

const PAGE = 1000; // The Data API caps a response at 1000 rows.

// Results for the caller's own client, read from daily_stats and videos like the website; never from Metricool directly.
export const Route = createFileRoute("/api/public/client-results")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientResults",
        input: z.object({ period: ResultsPeriod.optional() }),
        output: ClientResults,
        handler: async ({ input, supabase, userId }) => {
          const period = input.period ?? "30d";
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) return emptyResults("empty", period);
          const client = await supabase.from("clients").select("video_only").eq("id", clientId).maybeSingle();
          if (client.error) throw client.error;
          // Outside a video-only package: the phone shows a lock and no figures are read.
          if (client.data?.video_only) return emptyResults("locked", period);

          const last = await supabase
            .from("daily_stats")
            .select("date")
            .eq("client_id", clientId)
            .or("followers.not.is.null,views.not.is.null")
            .order("date", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (last.error) throw last.error;
          if (!last.data) return emptyResults("empty", period);
          const range = resultsRange(period, new Date(`${last.data.date}T00:00:00Z`));

          const stats: DailyStat[] = [];
          for (let from = 0; ; ) {
            const { data, error } = await supabase
              .from("daily_stats")
              .select("network,date,followers,views,interactions,posts,reach")
              .eq("client_id", clientId)
              .gte("date", range.prevStart)
              .lte("date", range.end)
              .order("date", { ascending: true })
              .order("id", { ascending: true })
              .range(from, from + PAGE - 1);
            if (error) throw error;
            stats.push(...(data ?? []));
            if (!data || data.length === 0) break;
            // A response can be shorter than asked for, so only an empty one ends the read.
            from += data.length;
          }

          const videos = await supabase
            .from("videos")
            .select("id,network,title,views,url,thumbnail_url")
            .eq("client_id", clientId)
            .gte("published_at", range.start)
            .order("views", { ascending: false, nullsFirst: false })
            .order("id")
            .limit(5);
          if (videos.error) throw videos.error;

          const built = buildResults(stats, (videos.data ?? []) as ResultVideoRow[], period, last.data.date);
          if (built.state !== "ready") return built;
          // HIBE's explanation of the month: an extra, so a failed read leaves it out and the figures still show.
          const today = new Date().toISOString().slice(0, 10);
          const [notes, people] = await Promise.all([
            supabase.from("client_month_notes").select("month, body, author_id").eq("client_id", clientId).gte("month", noteSince(today)).order("month", { ascending: false }).limit(3),
            supabase.rpc("visible_profiles"),
          ]);
          if (notes.error) console.error("client_month_notes read failed", notes.error);
          const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
          return { ...built, note: pickMonthNote(notes.data ?? [], today, names) };
        },
      }),
    ),
  },
});
