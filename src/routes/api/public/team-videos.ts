import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { stepLabel, TEAM_STEPS, TeamVideoRow, TeamVideoStep } from "@/lib/api-schemas/team-video";
import { requireTeam } from "@/lib/team.server";
import { ageTone, fmtAge } from "@/lib/videos";

// The videos HIBE is working on, per step, for the phone. The same rows as Media Management; archive and trash stay on the website.
export const Route = createFileRoute("/api/public/team-videos")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamVideos",
        output: z.object({ steps: z.array(TeamVideoStep), videos: z.array(TeamVideoRow) }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [items, clients] = await Promise.all([
            supabase
              .from("video_items")
              .select("id, title, client_id, status, status_changed_at")
              .in("status", TEAM_STEPS)
              .is("trashed_at", null)
              .is("archived_at", null)
              .order("status_changed_at", { ascending: false })
              .order("id")
              .limit(600),
            supabase.from("clients").select("id, name"),
          ]);
          if (items.error) throw items.error;
          if (clients.error) throw clients.error;
          const rows = items.data ?? [];
          const ids = rows.map((r) => r.id);
          const capcut = new Set<string>();
          const open = new Map<string, number>();
          for (let i = 0; i < ids.length; i += 150) {
            const chunk = ids.slice(i, i + 150);
            const [versions, comments] = await Promise.all([
              supabase.from("video_versions").select("item_id").in("item_id", chunk).eq("upload_status", "ready").eq("source", "capcut").limit(1000),
              supabase.from("video_comments").select("item_id").in("item_id", chunk).eq("resolved", false).limit(1000),
            ]);
            if (versions.error) throw versions.error;
            if (comments.error) throw comments.error;
            for (const v of versions.data ?? []) capcut.add(v.item_id);
            for (const c of comments.data ?? []) open.set(c.item_id, (open.get(c.item_id) ?? 0) + 1);
          }
          const names = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
          return {
            steps: TEAM_STEPS.map((key) => ({ key, label: stepLabel(key), count: rows.filter((r) => r.status === key).length })),
            videos: rows.map((r) => ({
              id: r.id,
              title: r.title,
              client: names.get(r.client_id) ?? "Klant",
              step: r.status,
              round: capcut.has(r.id) ? "CapCut" : "Edit",
              waiting: fmtAge(r.status_changed_at),
              late: ageTone(r.status_changed_at) === "late",
              openComments: open.get(r.id) ?? 0,
            })),
          };
        },
      }),
    ),
  },
});
