import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientMilestones, networkLabel, thumbUrl } from "@/lib/api-schemas/client-app";
import { callerClient } from "@/lib/client-app.server";
import { milestoneLabel } from "@/lib/reviewPush";

// The newest views milestones of the caller's own client (RLS-scoped); recorded by the database when the sync brings new figures.
export const Route = createFileRoute("/api/public/client-milestones")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientMilestones",
        output: ClientMilestones,
        handler: async ({ supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          // Outside a video-only package, like Resultaten.
          if (!client || client.videoOnly) return { milestones: [] };
          const { data, error } = await supabase
            .from("video_milestones")
            .select("id, threshold, reached_at, videos(title, network, views, url, thumbnail_url)")
            .eq("client_id", client.id)
            .order("reached_at", { ascending: false })
            .order("id")
            .limit(20);
          if (error) throw error;
          return {
            milestones: (data ?? []).flatMap((m) => {
              const v = m.videos as { title: string | null; network: string; views: number | null; url: string | null; thumbnail_url: string | null } | null;
              if (!v) return [];
              return [{
                id: m.id,
                reached: milestoneLabel(Number(m.threshold)),
                reachedAt: m.reached_at,
                title: v.title?.trim() || "Zonder titel",
                label: networkLabel(v.network),
                views: Math.max(Number(v.views ?? 0), Number(m.threshold)),
                url: v.url && /^https?:\/\//i.test(v.url) ? v.url : null,
                thumb: thumbUrl(v.thumbnail_url),
              }];
            }),
          };
        },
      }),
    ),
  },
});
