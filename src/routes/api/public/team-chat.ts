import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { TeamChatThread } from "@/lib/api-schemas/team";
import { chatPreview, chatThreads, type ChatLine } from "@/lib/clientChat";
import { requireTeam } from "@/lib/team.server";

// HIBE's list of client conversations on the phone: the same threads and unread counts as Klantchat on the website.
export const Route = createFileRoute("/api/public/team-chat")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamChats",
        output: z.object({ threads: z.array(TeamChatThread), unread: z.number() }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [lines, reads, clients] = await Promise.all([
            supabase
              .from("client_chat_messages")
              .select("id, client_id, sender_id, from_hibe, body, created_at, attachment_path, attachment_name")
              .order("created_at", { ascending: false })
              .order("id")
              .limit(500),
            supabase.from("client_chat_reads").select("client_id, last_read_at").eq("side", "hibe"),
            supabase.from("clients").select("id, name, logo_url"),
          ]);
          if (lines.error) throw lines.error;
          if (reads.error) throw reads.error;
          if (clients.error) throw clients.error;
          const readAt = Object.fromEntries((reads.data ?? []).map((r) => [r.client_id, r.last_read_at]));
          const byId = new Map((clients.data ?? []).map((c) => [c.id, c]));
          const threads = chatThreads((lines.data ?? []) as ChatLine[], readAt).map((t) => ({
            clientId: t.clientId,
            clientName: byId.get(t.clientId)?.name ?? "Klant",
            logo: logoUrl(byId.get(t.clientId)?.logo_url),
            preview: chatPreview(t.last),
            fromHibe: t.last.from_hibe,
            at: new Date(t.last.created_at).toISOString(),
            unread: t.unread,
          }));
          return { threads, unread: threads.reduce((n, t) => n + t.unread, 0) };
        },
      }),
    ),
  },
});
