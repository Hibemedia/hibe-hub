import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl, thumbUrl } from "@/lib/api-schemas/client-app";
import { amsterdamDay } from "@/lib/api-schemas/team";
import { OverviewPeriod, overviewClient, overviewRange, overviewTotal, rangeLabel, TeamResultsOverview } from "@/lib/api-schemas/team-results";
import type { DailyStat } from "@/lib/stats";
import { requireTeam } from "@/lib/team.server";

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);

// Prestaties on Home: every client with the full package, each line built like that client's own Resultaten.
export const Route = createFileRoute("/api/public/team-results")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamResults",
        input: z.object({ period: OverviewPeriod.optional() }),
        output: TeamResultsOverview,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const period = input.period ?? "30d";
          const none = { period, rangeLabel: "", updatedAt: null, views: null, change: null, clients: [], videos: [] };
          // The website shows the totals of all clients to beheerders only; the phone follows it.
          const lead = await supabase.rpc("is_beheerder", { _user_id: userId });
          if (lead.error) throw lead.error;
          if (lead.data !== true) return { allowed: false, ...none };

          const [clients, newest, sync] = await Promise.all([
            supabase.from("clients").select("id, name, logo_url, metricool_blog_id").is("archived_at", null).eq("video_only", false).order("name").order("id").limit(1000),
            supabase.from("daily_stats").select("date").or("followers.not.is.null,views.not.is.null").order("date", { ascending: false }).limit(1).maybeSingle(),
            supabase.from("sync_runs").select("finished_at").eq("status", "ok").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1).maybeSingle(),
          ]);
          for (const r of [clients, newest, sync]) if (r.error) throw r.error;
          const updatedAt = sync.data?.finished_at ? new Date(sync.data.finished_at).toISOString() : null;
          const ids = (clients.data ?? []).map((c) => c.id);
          const last = newest.data?.date ?? null;
          if (!last || ids.length === 0) {
            return { allowed: true, ...none, updatedAt, clients: (clients.data ?? []).map((c) => ({ id: c.id, name: c.name, logo: logoUrl(c.logo_url), linked: false, views: null, change: null, spark: [], drop: false, quiet: false })) };
          }

          const range = overviewRange(period, last);
          // Each client is counted from its own newest day of figures, like its own Resultaten screen,
          // so the rows are read back to the earliest day any client's comparison needs.
          const lastDays = await Promise.all(
            ids.map((id) => supabase.from("daily_stats").select("date").eq("client_id", id).or("followers.not.is.null,views.not.is.null").order("date", { ascending: false }).limit(1).maybeSingle()),
          );
          for (const r of lastDays) if (r.error) throw r.error;
          const from = lastDays.reduce((min, r) => {
            const start = r.data ? overviewRange(period, r.data.date).prevStart : min;
            return start < min ? start : min;
          }, range.prevStart);
          const byClient = new Map<string, DailyStat[]>();
          for (let at = 0; ; ) {
            const { data, error } = await supabase
              .from("daily_stats")
              .select("client_id, network, date, followers, views, interactions, posts")
              .in("client_id", ids)
              .gte("date", from)
              .lte("date", last)
              .order("date")
              .order("id")
              .range(at, at + 999);
            if (error) throw error;
            for (const r of data ?? []) byClient.set(r.client_id, [...(byClient.get(r.client_id) ?? []), r]);
            if (!data || data.length === 0) break;
            at += data.length;
          }

          // Who posted in the last seven days.
          const week = new Date(`${addDays(amsterdamDay(new Date()), -7)}T00:00:00Z`).toISOString();
          const posted = new Set<string>();
          for (let at = 0; ; ) {
            const { data, error } = await supabase.from("videos").select("client_id").in("client_id", ids).gte("published_at", week).order("id").range(at, at + 999);
            if (error) throw error;
            for (const v of data ?? []) posted.add(v.client_id);
            if (!data || data.length === 0) break;
            at += data.length;
          }

          const top = await supabase
            .from("videos")
            .select("id, client_id, title, views, url, thumbnail_url")
            .in("client_id", ids)
            .gte("published_at", range.start)
            .lt("published_at", new Date(Date.parse(`${range.end}T00:00:00Z`) + 86_400_000).toISOString())
            .order("views", { ascending: false, nullsFirst: false })
            .order("id")
            .limit(5);
          if (top.error) throw top.error;

          const name = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
          const rows = (clients.data ?? []).map((c) => {
            // Without a linked account there is nothing to show, whatever old rows exist.
            const line = c.metricool_blog_id ? overviewClient(byClient.get(c.id) ?? [], period, posted.has(c.id)) : overviewClient([], period, false);
            return { id: c.id, name: c.name, logo: logoUrl(c.logo_url), ...line };
          });
          const total = overviewTotal(rows);
          return {
            allowed: true,
            period,
            rangeLabel: rangeLabel(range),
            updatedAt,
            ...total,
            clients: rows.map(({ previous: _previous, ...row }) => row),
            videos: (top.data ?? []).map((v) => ({ id: v.id, title: v.title?.trim() || "Zonder titel", client: name.get(v.client_id) ?? "Klant", views: v.views ?? 0, cover: thumbUrl(v.thumbnail_url), url: v.url && /^https:\/\//i.test(v.url) ? v.url : null })),
          };
        },
      }),
    ),
  },
});
