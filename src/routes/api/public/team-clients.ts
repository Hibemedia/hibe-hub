import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { TeamClientRow } from "@/lib/api-schemas/team-work";
import { requireTeam } from "@/lib/team.server";

// Active clients on the phone, with what waits at HIBE and at the client.
export const Route = createFileRoute("/api/public/team-clients")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamClients",
        output: z.object({ clients: z.array(TeamClientRow) }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [clients, waiting] = await Promise.all([
            supabase.from("clients").select("id, name, logo_url, video_only").is("archived_at", null).order("name").order("id").limit(1000),
            supabase.from("video_items").select("client_id, status").in("status", ["internal_review", "client_review"]).is("trashed_at", null).is("archived_at", null).order("id").limit(1000),
          ]);
          if (clients.error) throw clients.error;
          if (waiting.error) throw waiting.error;
          const n = (id: string, status: string) => waiting.data.filter((v) => v.client_id === id && v.status === status).length;
          return {
            clients: clients.data.map((c) => ({ id: c.id, name: c.name, logo: logoUrl(c.logo_url), videoOnly: c.video_only, toReview: n(c.id, "internal_review"), atClient: n(c.id, "client_review") })),
          };
        },
      }),
    ),
  },
});
