import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { TeamVideoComment } from "@/lib/api-schemas/team-video";
import { loadTeamVideo } from "@/lib/team-video.server";
import { requireTeam } from "@/lib/team.server";

// An internal comment from HIBE at a moment in the video. As on the website, a comment during the internal check
// sends the video to Feedback verwerken at once; the database notifies the editor.
export const Route = createFileRoute("/api/public/team-videos/$id/comments")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addTeamVideoComment",
        input: z.object({ id: z.string(), text: z.string().trim().min(1).max(2000), timeSeconds: z.number().min(0).max(86_400) }),
        output: z.object({ comment: TeamVideoComment, moved: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { item, status, version, kind } = await loadTeamVideo(supabase, input.id);
          if (!version) throw apiError(409, "Deze video heeft nog geen versie");
          const { data, error } = await supabase
            .from("video_comments")
            .insert({
              item_id: item.id,
              version_id: version.id,
              user_id: userId,
              time_seconds: Math.round(input.timeSeconds * 100) / 100,
              text: input.text,
              internal: true,
              kind: kind === "capcut" ? "subtitle" : "edit",
            })
            .select("id, number, time_seconds, text, internal, resolved, created_at")
            .single();
          if (error) throw error;
          let moved = false;
          if (status === "internal_review") {
            // Only from the internal check, so a video someone else already moved is left where it is.
            const move = await supabase.from("video_items").update({ status: "feedback" }).eq("id", item.id).eq("status", "internal_review").select("id");
            if (move.error) console.error("Moving the video to feedback failed", move.error);
            moved = (move.data?.length ?? 0) > 0;
          }
          return {
            comment: {
              id: data.id,
              number: data.number,
              timeSeconds: Number(data.time_seconds),
              text: data.text,
              internal: data.internal,
              resolved: data.resolved,
              author: "",
              earlier: false,
              createdAt: new Date(data.created_at).toISOString(),
            },
            moved,
          };
        },
      }),
    ),
  },
});
