import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ClientScript, shortDate } from "@/lib/api-schemas/client-app";
import { callerClient } from "@/lib/client-app.server";
import { safeUrl } from "@/lib/safeUrl";

// Scripts HIBE shared with the caller's own client; unshared scripts never leave the database (RLS and the filter below).
export const Route = createFileRoute("/api/public/client-scripts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientScripts",
        output: z.object({ scripts: z.array(ClientScript) }),
        handler: async ({ supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          if (!client) return { scripts: [] };
          const { data, error } = await supabase.from("scripts").select("id,title,body,link,moment_id,created_at")
            .eq("client_id", client.id).eq("shared_with_client", true).order("created_at", { ascending: false }).order("id").limit(500);
          if (error) throw error;
          const ids = [...new Set((data ?? []).map((s) => s.moment_id).filter((id): id is string => !!id))];
          const days = new Map<string, string>();
          if (ids.length) {
            const moments = await supabase.from("content_moments").select("id,title,date").in("id", ids);
            if (moments.error) throw moments.error;
            for (const m of moments.data ?? []) days.set(m.id, `${m.title}${m.date ? ` · ${shortDate(m.date)}` : ""}`);
          }
          return {
            scripts: (data ?? []).map((s) => ({
              id: s.id, title: s.title, body: s.body ?? "", link: safeUrl(s.link) ?? null,
              day: (s.moment_id && days.get(s.moment_id)) || null, dateLabel: shortDate(s.created_at),
            })),
          };
        },
      }),
    ),
  },
});
