import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { callTeamFunction, requireTeam } from "@/lib/team.server";

// Ends an upload from the phone: with its parts it becomes a video in Interne controle, without them it is thrown away.
export const Route = createFileRoute("/api/public/team-upload/finish")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "finishTeamUpload",
        input: z.object({ versionId: z.uuid(), parts: z.array(z.object({ number: z.number().int().min(1).max(10000), etag: z.string().min(1).max(200) })).max(10000).optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          if (input.parts?.length) {
            await callTeamFunction(supabase, "r2-video", { action: "complete", version_id: input.versionId, parts: input.parts.map((p) => ({ PartNumber: p.number, ETag: p.etag })) });
          } else {
            await callTeamFunction(supabase, "r2-video", { action: "abort", version_id: input.versionId });
          }
          return { ok: true };
        },
      }),
    ),
  },
});
