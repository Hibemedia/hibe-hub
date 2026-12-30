import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { amsterdamDay } from "@/lib/api-schemas/team";
import { SocialDay, SocialStatusKey, SocialsWeek, socialsWeek } from "@/lib/api-schemas/team-socials";
import { hubLoad, loadSocialsWeek } from "@/lib/team-socials.server";
import { callTeamFunction, requireTeam } from "@/lib/team.server";

// The Socials checklist on the phone. It reads and writes the Review Hub rows through the website's own function,
// as the signed-in colleague, so both sites and the phone always show the same thing.
export const Route = createFileRoute("/api/public/team-socials")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamSocials",
        // Any day of the week to show; left out it is this week.
        input: z.object({ day: SocialDay.optional() }),
        output: SocialsWeek,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          return socialsWeek(await loadSocialsWeek(supabase, today, input.day ?? today));
        },
      }),
      apiPatch({
        name: "setTeamSocialPost",
        // Only what is sent changes; the link on the cell (kept on the website) stays as it is.
        input: z.object({ clientId: z.uuid(), date: SocialDay, status: SocialStatusKey.optional(), title: z.string().trim().max(500).nullable().optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [hub, link] = await Promise.all([
            hubLoad(supabase, input.date, input.date, input.date),
            supabase.from("social_post_video_links").select("id").eq("social_client_id", input.clientId).eq("post_date", input.date).maybeSingle(),
          ]);
          if (link.error) throw link.error;
          if (!(hub.clients ?? []).some((c) => c.id === input.clientId)) throw apiError(404, "Deze klant staat niet in de checklist");
          // A linked cell follows its video: status and title are not typed in by hand.
          if (link.data) throw apiError(409, "Deze post volgt de gekoppelde video. Haal eerst de koppeling weg.");
          const now = (hub.posts ?? []).find((p) => p.client_id === input.clientId && p.post_date === input.date);
          await callTeamFunction(supabase, "socials-proxy", {
            action: "set_post",
            client_id: input.clientId,
            post_date: input.date,
            status: input.status ?? now?.status ?? "none",
            note: now?.note || null,
            title: input.title === undefined ? now?.title || null : input.title || null,
          });
          return { ok: true };
        },
      }),
    ),
  },
});
