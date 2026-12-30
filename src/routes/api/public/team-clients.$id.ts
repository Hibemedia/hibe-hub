import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { amsterdamDay, dayLabel, shortTime } from "@/lib/api-schemas/team";
import { stepLabel, TEAM_STEPS } from "@/lib/api-schemas/team-video";
import { TeamClientDetail } from "@/lib/api-schemas/team-work";
import { requireTeam } from "@/lib/team.server";
import { fmtAge } from "@/lib/videos";

// One client on the phone: the briefing, the next content moment and the videos HIBE is working on.
export const Route = createFileRoute("/api/public/team-clients/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamClient",
        input: z.object({ id: z.uuid() }),
        output: TeamClientDetail,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const [client, videos, moment] = await Promise.all([
            supabase.from("clients").select("id, name, logo_url, video_only, brief").eq("id", input.id).maybeSingle(),
            supabase.from("video_items").select("id, title, status, status_changed_at").eq("client_id", input.id).in("status", TEAM_STEPS).is("trashed_at", null).is("archived_at", null).order("status_changed_at", { ascending: false }).order("id").limit(200),
            supabase.from("content_moments").select("title, date, start_time").eq("client_id", input.id).gte("date", today).neq("status", "geannuleerd").order("date").order("id").limit(1).maybeSingle(),
          ]);
          if (client.error) throw client.error;
          if (videos.error) throw videos.error;
          if (moment.error) throw moment.error;
          if (!client.data) throw apiError(404, "Klant niet gevonden");
          const c = client.data;
          const m = moment.data;
          const time = shortTime(m?.start_time);
          return {
            id: c.id, name: c.name, logo: logoUrl(c.logo_url), videoOnly: c.video_only,
            toReview: videos.data.filter((v) => v.status === "internal_review").length,
            atClient: videos.data.filter((v) => v.status === "client_review").length,
            brief: c.brief?.trim() || null,
            nextMoment: m?.date ? `${dayLabel(m.date)}${time ? ` om ${time}` : ""}: ${m.title}` : null,
            videos: videos.data.map((v) => ({ id: v.id, title: v.title, step: stepLabel(v.status), waiting: fmtAge(v.status_changed_at) })),
          };
        },
      }),
    ),
  },
});
