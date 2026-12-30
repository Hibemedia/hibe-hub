import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { TeamUpload } from "@/lib/api-schemas/team-work";
import { callTeamFunction, requireTeam } from "@/lib/team.server";

// Starts a video upload from the phone through the website's own upload service: the file goes in parts straight to video storage.
export const Route = createFileRoute("/api/public/team-upload")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "startTeamUpload",
        input: z.object({ clientId: z.uuid(), title: z.string().trim().min(1).max(300), fileName: z.string().min(1).max(300), size: z.number().int().positive(), mime: z.string().max(100).optional() }),
        output: TeamUpload,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const r = await callTeamFunction<{ item_id: string; version_id: string; part_size: number; urls: string[] }>(supabase, "r2-video", {
            action: "create", client_id: input.clientId, title: input.title, file_name: input.fileName, size: input.size, ...(input.mime ? { mime: input.mime } : {}),
          });
          return { itemId: r.item_id, versionId: r.version_id, partSize: r.part_size, urls: r.urls };
        },
      }),
    ),
  },
});
