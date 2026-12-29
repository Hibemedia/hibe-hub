import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ClientVideoComment, toComment } from "@/lib/api-schemas/client-video";
import { clientVideoDetail } from "@/lib/client-video.server";

export const Route = createFileRoute("/api/public/client-videos/$id/comments")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addClientVideoComment",
        input: z.object({
          id: z.string(),
          timeSeconds: z.number().min(0).max(86400),
          text: z.string().trim().min(1).max(4000),
          // The client says what the remark is about: it decides who at HIBE gets the task.
          kind: z.enum(["edit", "subtitle"]),
        }),
        output: ClientVideoComment,
        handler: async ({ input, supabase, userId, request }) => {
          const { detail, versionId } = await clientVideoDetail(supabase, userId, input.id, request);
          if (detail.state !== "review" || !versionId) throw apiError(409, "Deze video staat niet meer klaar om te beoordelen");
          const { data, error } = await supabase
            .from("video_comments")
            .insert({
              item_id: detail.id,
              version_id: versionId,
              time_seconds: Math.round(input.timeSeconds * 100) / 100,
              text: input.text,
              kind: input.kind,
              internal: false,
              user_id: userId,
            })
            .select("id, number, time_seconds, text, kind, resolved, created_at")
            .single();
          if (error) throw error;
          return toComment(data);
        },
      }),
    ),
  },
});
