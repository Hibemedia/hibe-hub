import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ClientChatMessage, toChatMessage } from "@/lib/api-schemas/client-chat";
import { notifyClientOfReply } from "@/lib/client-chat.server";
import { requireTeam } from "@/lib/team.server";

const COLUMNS = "id, from_hibe, sender_id, body, created_at, attachment_path, attachment_name, attachment_type, attachment_size";

// One client's conversation, read and answered by HIBE on the phone. Opening it counts as read for the whole team.
export const Route = createFileRoute("/api/public/team-chat/$clientId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamChat",
        input: z.object({ clientId: z.uuid() }),
        output: z.object({ clientName: z.string(), messages: z.array(ClientChatMessage) }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [client, rows, people] = await Promise.all([
            supabase.from("clients").select("name").eq("id", input.clientId).maybeSingle(),
            supabase.from("client_chat_messages").select(COLUMNS).eq("client_id", input.clientId).order("created_at", { ascending: false }).order("id").limit(200),
            supabase.rpc("visible_profiles"),
          ]);
          if (client.error) throw client.error;
          if (!client.data) throw apiError(404, "Klant niet gevonden");
          if (rows.error) throw rows.error;
          const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
          const avatars = new Map((people.data ?? []).map((p) => [p.id, p.avatar_url]));
          const mark = await supabase.from("client_chat_reads").upsert({ client_id: input.clientId, side: "hibe", last_read_at: new Date().toISOString() });
          if (mark.error) console.error("Marking the client chat as read failed", mark.error);
          return { clientName: client.data.name, messages: (rows.data ?? []).reverse().map((r) => toChatMessage(r, userId, names, avatars)) };
        },
      }),
      apiPost({
        name: "sendTeamChatMessage",
        input: z.object({ clientId: z.uuid(), text: z.string().trim().min(1).max(4000) }),
        output: ClientChatMessage,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const { data, error } = await supabase
            .from("client_chat_messages")
            .insert({ client_id: input.clientId, sender_id: userId, from_hibe: true, body: input.text })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          const mark = await supabase.from("client_chat_reads").upsert({ client_id: input.clientId, side: "hibe", last_read_at: new Date().toISOString() });
          if (mark.error) console.error("Marking the client chat as read failed", mark.error);
          // Best effort: the client's phones hear about the answer, as when HIBE answers on the website.
          await notifyClientOfReply(input.clientId, input.text);
          return toChatMessage(data, userId, new Map());
        },
      }),
    ),
  },
});
