import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { TeamLookups } from "@/lib/api-schemas/team-work";
import { requireTeam, teamPeople } from "@/lib/team.server";

// The choices the phone's forms and filters offer: active clients and HIBE colleagues.
export const Route = createFileRoute("/api/public/team-lookups")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamLookups",
        output: TeamLookups,
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [clients, people, boss] = await Promise.all([
            supabase.from("clients").select("id, name").is("archived_at", null).order("name").order("id").limit(1000),
            teamPeople(supabase),
            supabase.rpc("is_beheerder", { _user_id: userId }),
          ]);
          if (clients.error) throw clients.error;
          if (boss.error) throw boss.error;
          return { clients: clients.data, people, canAssignTasks: boss.data === true };
        },
      }),
    ),
  },
});
