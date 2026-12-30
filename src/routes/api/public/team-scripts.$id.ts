import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { amsterdamDay, dueLabel } from "@/lib/api-schemas/team";
import { TeamScript } from "@/lib/api-schemas/team-work";
import { safeUrl } from "@/lib/safeUrl";
import { clientNames, requireTeam } from "@/lib/team.server";

export const Route = createFileRoute("/api/public/team-scripts/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamScript",
        input: z.object({ id: z.uuid() }),
        output: TeamScript,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { data: s, error } = await supabase.from("scripts").select("id, title, client_id, updated_at, shared_with_client, body, link").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!s) throw apiError(404, "Script niet gevonden");
          const names = await clientNames(supabase);
          return {
            id: s.id, title: s.title, client: names.get(s.client_id) ?? "Klant", shared: s.shared_with_client, body: s.body,
            updated: dueLabel(amsterdamDay(new Date(s.updated_at)), amsterdamDay(new Date())) ?? "",
            // Only a real web link opens on the phone, like on the website.
            link: safeUrl(s.link) ?? null,
          };
        },
      }),
    ),
  },
});
