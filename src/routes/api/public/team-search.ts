import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { stepLabel } from "@/lib/api-schemas/team-video";
import { likePattern, TeamSearch } from "@/lib/api-schemas/team-work";
import { clientNames, requireTeam } from "@/lib/team.server";

// Find a client or a video by name; the search runs in the database, so it also finds what no list on the phone shows.
export const Route = createFileRoute("/api/public/team-search")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchTeam",
        input: z.object({ q: z.string().trim().min(2).max(80) }),
        output: TeamSearch,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const pattern = likePattern(input.q);
          const [clients, videos, names] = await Promise.all([
            supabase.from("clients").select("id, name").ilike("name", pattern).is("archived_at", null).order("name").order("id").limit(10),
            supabase.from("video_items").select("id, title, client_id, status").ilike("title", pattern).is("trashed_at", null).order("status_changed_at", { ascending: false }).order("id").limit(30),
            clientNames(supabase),
          ]);
          if (clients.error) throw clients.error;
          if (videos.error) throw videos.error;
          return {
            clients: clients.data,
            videos: videos.data.map((v) => ({ id: v.id, title: v.title, client: names.get(v.client_id) ?? "Klant", step: stepLabel(v.status) })),
          };
        },
      }),
    ),
  },
});
