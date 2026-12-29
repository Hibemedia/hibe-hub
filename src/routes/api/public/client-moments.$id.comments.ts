import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { MomentComment } from "@/lib/api-schemas/client-app";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Comments on one content moment; row-level security limits both reading and writing to the caller's own client.
export const Route = createFileRoute("/api/public/client-moments/$id/comments")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientMomentComments",
        input: z.object({ id: z.string() }),
        output: z.object({ comments: z.array(MomentComment) }),
        handler: async ({ input, supabase, userId }) => {
          if (!UUID.test(input.id)) throw apiError(404, "Moment niet gevonden");
          const [rows, names] = await Promise.all([
            supabase.from("content_moment_comments").select("id,user_id,text,created_at").eq("moment_id", input.id).order("created_at").order("id").limit(500),
            supabase.rpc("visible_profiles"),
          ]);
          if (rows.error) throw rows.error;
          const name = new Map(((names.data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
          return {
            comments: (rows.data ?? []).map((c) => ({
              id: c.id, mine: c.user_id === userId, author: c.user_id === userId ? "Jij" : name.get(c.user_id) || "HIBE",
              text: c.text, createdAt: new Date(c.created_at).toISOString(),
            })),
          };
        },
      }),
      apiPost({
        name: "addClientMomentComment",
        input: z.object({ id: z.string(), text: z.string().trim().min(1).max(2000) }),
        output: z.object({ comment: MomentComment }),
        handler: async ({ input, supabase, userId }) => {
          if (!UUID.test(input.id)) throw apiError(404, "Moment niet gevonden");
          const { data, error } = await supabase.from("content_moment_comments").insert({ moment_id: input.id, user_id: userId, text: input.text })
            .select("id,text,created_at").single();
          if (error) throw error;
          return { comment: { id: data.id, mine: true, author: "Jij", text: data.text, createdAt: new Date(data.created_at).toISOString() } };
        },
      }),
    ),
  },
});
