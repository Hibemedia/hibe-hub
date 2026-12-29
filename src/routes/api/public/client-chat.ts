import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ClientChatMessage, toChatMessage, unreadFromHibe } from "@/lib/api-schemas/client-chat";
import { callerClientId } from "@/lib/client-video.server";

const COLUMNS = "id, from_hibe, sender_id, body, created_at";

// The client's one conversation with the HIBE team. Row-level security keeps every read and write inside the caller's own client.
export const Route = createFileRoute("/api/public/client-chat")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientChat",
        // peek: only count what is new, without marking the conversation as read.
        input: z.object({ peek: z.boolean().optional() }),
        output: z.object({ messages: z.array(ClientChatMessage), unread: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) return { messages: [], unread: 0 };
          const [rows, read, people] = await Promise.all([
            supabase.from("client_chat_messages").select(COLUMNS).eq("client_id", clientId).order("created_at", { ascending: false }).order("id").limit(200),
            supabase.from("client_chat_reads").select("last_read_at").eq("client_id", clientId).eq("side", "client").maybeSingle(),
            supabase.rpc("visible_profiles"),
          ]);
          if (rows.error) throw rows.error;
          if (read.error) throw read.error;
          const unread = unreadFromHibe(rows.data ?? [], read.data?.last_read_at ?? null);
          if (input.peek) return { messages: [], unread };
          const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
          if (unread > 0 || !read.data) {
            const mark = await supabase.from("client_chat_reads").upsert({ client_id: clientId, side: "client", last_read_at: new Date().toISOString() });
            if (mark.error) throw mark.error;
          }
          return { messages: (rows.data ?? []).reverse().map((r) => toChatMessage(r, userId, names)), unread };
        },
      }),
      apiPost({
        name: "sendClientChatMessage",
        input: z.object({ text: z.string().trim().min(1).max(4000) }),
        output: ClientChatMessage,
        handler: async ({ input, supabase, userId }) => {
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) throw apiError(403, "Je account is niet aan een klant gekoppeld");
          const { data, error } = await supabase
            .from("client_chat_messages")
            .insert({ client_id: clientId, sender_id: userId, from_hibe: false, body: input.text })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return toChatMessage(data, userId, new Map());
        },
      }),
    ),
  },
});
