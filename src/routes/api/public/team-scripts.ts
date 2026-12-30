import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { amsterdamDay, dueLabel } from "@/lib/api-schemas/team";
import { TeamScriptRow } from "@/lib/api-schemas/team-work";
import { clientNames, requireTeam } from "@/lib/team.server";

// Scripts of every client on the phone, newest first; reading only, writing stays on the website.
export const Route = createFileRoute("/api/public/team-scripts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamScripts",
        output: z.object({ scripts: z.array(TeamScriptRow) }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [scripts, names] = await Promise.all([
            supabase.from("scripts").select("id, title, client_id, updated_at, shared_with_client").order("updated_at", { ascending: false }).order("id").limit(300),
            clientNames(supabase),
          ]);
          if (scripts.error) throw scripts.error;
          const today = amsterdamDay(new Date());
          return {
            scripts: scripts.data.map((s) => ({ id: s.id, title: s.title, client: names.get(s.client_id) ?? "Klant", updated: dueLabel(amsterdamDay(new Date(s.updated_at)), today) ?? "", shared: s.shared_with_client })),
          };
        },
      }),
    ),
  },
});
