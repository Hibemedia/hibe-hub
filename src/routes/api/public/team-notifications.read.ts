import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { requireTeam } from "@/lib/team.server";

const Id = z.string().regex(/^[nci]:[0-9a-f-]{36}$/i);

// Marks notifications read exactly like the website's bell, so both show the same state. No ids means all of them.
export const Route = createFileRoute("/api/public/team-notifications/read")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "markTeamNotificationsRead",
        input: z.object({ ids: z.array(Id).max(100).optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const now = new Date().toISOString();
          const pick = (prefix: string) => input.ids?.filter((i) => i.startsWith(prefix)).map((i) => i.slice(2));
          const n = pick("n:");
          const c = pick("c:");
          const i = pick("i:");
          const mine = `recipient_id.is.null,recipient_id.eq.${userId}`;
          const jobs = [];
          if (!n || n.length) {
            const q = supabase.from("hibe_notifications").update({ read_at: now }).is("read_at", null).or(mine);
            jobs.push(n ? q.in("id", n) : q);
          }
          if (!c || c.length) {
            const q = supabase.from("chat_notifications").update({ read_at: now }).is("read_at", null).eq("recipient_id", userId);
            jobs.push(c ? q.in("id", c) : q);
          }
          if (!i || i.length) {
            const q = supabase.from("calendar_attendees").update({ seen_at: now }).is("seen_at", null).eq("user_id", userId);
            jobs.push(i ? q.in("event_id", i) : q);
          }
          for (const r of await Promise.all(jobs)) if (r.error) throw r.error;
          return { ok: true };
        },
      }),
    ),
  },
});
