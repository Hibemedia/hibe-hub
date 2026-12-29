import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientVideoSummary, clientState } from "@/lib/api-schemas/client-video";
import { callerClientId } from "@/lib/client-video.server";

export const Route = createFileRoute("/api/public/client-videos")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientVideos",
        output: z.object({ videos: z.array(ClientVideoSummary) }),
        handler: async ({ supabase, userId }) => {
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) return { videos: [] };
          const { data, error } = await supabase
            .from("video_items")
            .select("id, title, status, current_version, client_feedback_version, status_changed_at")
            .eq("client_id", clientId)
            .is("archived_at", null)
            .is("trashed_at", null)
            .gt("current_version", 0)
            .neq("status", "archived")
            .order("status_changed_at", { ascending: false })
            .order("id")
            .limit(500);
          if (error) throw error;
          const videos = [];
          for (const row of data ?? []) {
            const state = clientState(row);
            if (state) videos.push({ id: row.id, title: row.title, state, changedAt: new Date(row.status_changed_at).toISOString() });
          }
          return { videos };
        },
      }),
    ),
  },
});
