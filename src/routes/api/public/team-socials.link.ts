import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { SocialDay, SocialPickable, socialPickable } from "@/lib/api-schemas/team-socials";
import { socialNameKey } from "@/lib/socials";
import { allSocialLinks, hibeClients, hubLoad } from "@/lib/team-socials.server";
import { requireTeam } from "@/lib/team.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** What may still be linked, by the website's rule: nothing planned, archived, trashed or already linked elsewhere. */
async function pickable(supabase: SupabaseClient<Database>, clientId: string, date: string, own: boolean, q: string) {
  const [hub, links, clients] = await Promise.all([hubLoad(supabase, date, date, date), allSocialLinks(supabase), hibeClients(supabase)]);
  const checklistClient = (hub.clients ?? []).find((c) => c.id === clientId);
  if (!checklistClient) throw apiError(404, "Deze klant staat niet in de checklist");
  const ownIds = clients.filter((c) => socialNameKey(c.name) === socialNameKey(checklistClient.name)).map((c) => c.id);
  if (own && ownIds.length === 0) return { videos: [], edits: [] };
  let videos = supabase.from("video_items").select("id, client_id, title, status").is("trashed_at", null).not("status", "in", "(archived,scheduled)");
  let edits = supabase.from("edits").select("id, client_id, title, status, video_item_id").neq("status", "delivered").is("video_item_id", null);
  if (own) {
    videos = videos.in("client_id", ownIds);
    edits = edits.in("client_id", ownIds);
  }
  const [v, e] = await Promise.all([
    videos.order("status_changed_at", { ascending: false }).order("id").limit(1000),
    edits.order("created_at", { ascending: false }).order("id").limit(1000),
  ]);
  if (v.error) throw v.error;
  if (e.error) throw e.error;
  return socialPickable({ checklistClient: checklistClient.name, own, q, videos: v.data, edits: e.data, links, hibeClients: clients });
}

// Linking a checklist cell to a video or an edit. The links live in HIBE Hub itself, as on the website.
export const Route = createFileRoute("/api/public/team-socials/link")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamSocialPickable",
        input: z.object({ clientId: z.uuid(), date: SocialDay, all: z.boolean().optional(), q: z.string().trim().max(100).optional() }),
        output: SocialPickable,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          return pickable(supabase, input.clientId, input.date, !input.all, input.q ?? "");
        },
      }),
      apiPost({
        name: "linkTeamSocialPost",
        input: z.object({ clientId: z.uuid(), date: SocialDay, videoId: z.uuid().optional(), editId: z.uuid().optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          if (!input.videoId === !input.editId) throw apiError(400, "Kies een video of een edit");
          // Checked again here on the chosen row itself (never on a capped list): planned, archived, trashed or linked elsewhere is refused.
          const hub = await hubLoad(supabase, input.date, input.date, input.date);
          if (!(hub.clients ?? []).some((c) => c.id === input.clientId)) throw apiError(404, "Deze klant staat niet in de checklist");
          const taken = apiError(409, "Deze video is al ingepland of aan een andere post gekoppeld");
          if (input.videoId) {
            const row = await supabase.from("video_items").select("id").eq("id", input.videoId).is("trashed_at", null).not("status", "in", "(archived,scheduled)").maybeSingle();
            if (row.error) throw row.error;
            if (!row.data) throw taken;
          } else {
            const row = await supabase.from("edits").select("id").eq("id", input.editId!).neq("status", "delivered").is("video_item_id", null).maybeSingle();
            if (row.error) throw row.error;
            if (!row.data) throw taken;
          }
          const used = await supabase
            .from("social_post_video_links")
            .select("social_client_id, post_date")
            .eq(input.videoId ? "video_item_id" : "edit_id", (input.videoId ?? input.editId)!)
            .limit(5);
          if (used.error) throw used.error;
          if (used.data.some((l) => l.social_client_id !== input.clientId || l.post_date !== input.date)) throw taken;
          const { error } = await supabase
            .from("social_post_video_links")
            .upsert({ social_client_id: input.clientId, post_date: input.date, video_item_id: input.videoId ?? null, edit_id: input.editId ?? null }, { onConflict: "social_client_id,post_date" });
          if (error) throw error;
          return { ok: true };
        },
      }),
      apiDelete({
        name: "unlinkTeamSocialPost",
        input: z.object({ clientId: z.uuid(), date: SocialDay }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { error } = await supabase.from("social_post_video_links").delete().eq("social_client_id", input.clientId).eq("post_date", input.date);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
