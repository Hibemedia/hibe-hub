import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { playUrl } from "@/lib/client-video.server";
import { requireTeam } from "@/lib/team.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Where the team's phone reads one still of a video for a small cover, as the signed-in colleague.
export const Route = createFileRoute("/api/public/team-videos/$id/frame")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamVideoFrame",
        input: z.object({ id: z.string() }),
        output: z.object({ url: z.string().nullable() }),
        handler: async ({ input, supabase, userId, request }) => {
          await requireTeam(supabase, userId);
          if (!UUID.test(input.id)) return { url: null };
          const { data, error } = await supabase.from("video_versions").select("id").eq("item_id", input.id).eq("upload_status", "ready").order("version", { ascending: false }).limit(1).maybeSingle();
          if (error) throw error;
          return { url: data ? await playUrl(request, data.id) : null };
        },
      }),
    ),
  },
});
