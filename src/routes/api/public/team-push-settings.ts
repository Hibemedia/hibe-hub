import { createFileRoute } from "@tanstack/react-router";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { TeamPushSettings, TeamPushSettingsUpdate } from "@/lib/api-schemas/team-notifications";
import { requireTeam } from "@/lib/team.server";
import { TEAM_PUSH_DEFAULTS } from "@/lib/teamPush";

async function read(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from("team_push_prefs")
    .select("client_chat, team_chat, client_video, assigned, internal_review, request, shoot_change, shoot_reminder, quiet, quiet_from, quiet_to, quiet_weekend")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const p = { ...TEAM_PUSH_DEFAULTS, ...data };
  return {
    kinds: {
      clientChat: p.client_chat, teamChat: p.team_chat, clientVideo: p.client_video, assigned: p.assigned,
      internalReview: p.internal_review, request: p.request, shootChange: p.shoot_change, shootReminder: p.shoot_reminder,
    },
    quiet: { on: p.quiet, from: p.quiet_from.slice(0, 5), to: p.quiet_to.slice(0, 5), weekend: p.quiet_weekend },
  };
}

// Which pushes the signed-in HIBE colleague wants, and when the phone stays quiet. Everyone only reaches their own row.
export const Route = createFileRoute("/api/public/team-push-settings")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamPushSettings",
        output: TeamPushSettings,
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          return read(supabase, userId);
        },
      }),
      apiPatch({
        name: "updateTeamPushSettings",
        input: TeamPushSettingsUpdate,
        output: TeamPushSettings,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const now = await read(supabase, userId);
          const defined = <T extends object>(o: T | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined));
          const k = { ...now.kinds, ...defined(input.kinds) };
          const q = { ...now.quiet, ...defined(input.quiet) };
          const { error } = await supabase.from("team_push_prefs").upsert({
            user_id: userId, client_chat: k.clientChat, team_chat: k.teamChat, client_video: k.clientVideo, assigned: k.assigned,
            internal_review: k.internalReview, request: k.request, shoot_change: k.shootChange, shoot_reminder: k.shootReminder,
            quiet: q.on, quiet_from: q.from, quiet_to: q.to, quiet_weekend: q.weekend, updated_at: new Date().toISOString(),
          });
          if (error) throw error;
          return read(supabase, userId);
        },
      }),
    ),
  },
});
