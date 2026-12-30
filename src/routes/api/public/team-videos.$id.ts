import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { approveAction, stepLabel, TeamVideo } from "@/lib/api-schemas/team-video";
import { playUrl } from "@/lib/client-video.server";
import { loadTeamVideo } from "@/lib/team-video.server";
import { requireTeam } from "@/lib/team.server";

const first = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? "";

// One video as HIBE reviews it on the phone: the current version, every comment on it and still-open ones from earlier versions.
export const Route = createFileRoute("/api/public/team-videos/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamVideo",
        input: z.object({ id: z.string() }),
        output: TeamVideo,
        handler: async ({ input, supabase, userId, request }) => {
          await requireTeam(supabase, userId);
          const { item, status, versions, version, kind } = await loadTeamVideo(supabase, input.id);
          const [comments, client, people, url] = await Promise.all([
            supabase
              .from("video_comments")
              .select("id, version_id, number, time_seconds, text, internal, resolved, user_id, created_at")
              .eq("item_id", item.id)
              .order("time_seconds")
              .order("number")
              .limit(500),
            supabase.from("clients").select("name").eq("id", item.client_id).maybeSingle(),
            supabase.rpc("visible_profiles"),
            version ? playUrl(request, version.id) : Promise.resolve(null),
          ]);
          if (comments.error) throw comments.error;
          const names = new Map((people.data ?? []).map((p) => [p.id, first(p.name)]));
          const no = new Map(versions.map((v) => [v.id, v.version]));
          const current = version?.version ?? 0;
          const approve = approveAction(status, kind, item.title);
          return {
            id: item.id,
            title: item.title,
            client: client.data?.name ?? "Klant",
            step: status,
            stepLabel: stepLabel(status),
            round: kind === "capcut" ? "CapCut" : "Edit",
            version: current,
            playUrl: url,
            comments: (comments.data ?? [])
              .filter((c) => c.version_id === version?.id || (!c.resolved && (no.get(c.version_id) ?? 0) < current))
              .map((c) => ({
                id: c.id,
                number: c.number,
                timeSeconds: Number(c.time_seconds),
                text: c.text,
                internal: c.internal,
                resolved: c.resolved,
                author: names.get(c.user_id) ?? "",
                earlier: c.version_id !== version?.id,
                createdAt: new Date(c.created_at).toISOString(),
              })),
            approve: approve && version ? { label: approve.label, confirm: approve.confirm } : null,
            commentMoves: status === "internal_review",
          };
        },
      }),
    ),
  },
});
