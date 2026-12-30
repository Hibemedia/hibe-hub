import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { avatarUrl, CHAT_BUCKET, ChatTeamMember, ClientChatMessage, ownChatPath, toChatMessage, unreadFromHibe } from "@/lib/api-schemas/client-chat";
import { callerClientId } from "@/lib/client-video.server";

const COLUMNS = "id, from_hibe, sender_id, body, created_at, attachment_path, attachment_name, attachment_type, attachment_size";

// The client's one conversation with the HIBE team. Row-level security keeps every read and write inside the caller's own client.
export const Route = createFileRoute("/api/public/client-chat")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientChat",
        // peek: only count what is new, without marking the conversation as read.
        input: z.object({ peek: z.boolean().optional() }),
        output: z.object({ messages: z.array(ClientChatMessage), unread: z.number(), team: z.array(ChatTeamMember).optional() }),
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
          // Who answers: a failed read leaves the names out, the conversation still opens.
          const team = await supabase.rpc("client_chat_team");
          if (team.error) console.error("client_chat_team failed", team.error);
          const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
          const avatars = new Map((people.data ?? []).map((p) => [p.id, p.avatar_url]));
          if (unread > 0 || !read.data) {
            const mark = await supabase.from("client_chat_reads").upsert({ client_id: clientId, side: "client", last_read_at: new Date().toISOString() });
            if (mark.error) throw mark.error;
          }
          return {
            messages: (rows.data ?? []).reverse().map((r) => toChatMessage(r, userId, names, avatars)),
            unread,
            team: (team.data ?? []).filter((p) => p.name).map((p) => ({ name: p.name, avatar: avatarUrl(p.avatar_url) })),
          };
        },
      }),
      apiPost({
        name: "sendClientChatMessage",
        // `attachment`: a file this caller uploaded first through /api/public/client-chat-file.
        input: z.object({
          text: z.string().trim().max(4000).optional(),
          attachment: z.object({ path: z.string().max(400), name: z.string().trim().min(1).max(200) }).optional(),
        }),
        output: ClientChatMessage,
        handler: async ({ input, supabase, userId }) => {
          const clientId = await callerClientId(supabase, userId);
          if (!clientId) throw apiError(403, "Je account is niet aan een klant gekoppeld");
          const text = input.text ?? "";
          if (!text && !input.attachment) throw apiError(400, "Een bericht heeft tekst of een bijlage nodig");
          let file: { attachment_path: string; attachment_name: string; attachment_type: string; attachment_size: number | null } | null = null;
          if (input.attachment) {
            const path = input.attachment.path;
            if (!ownChatPath(path, clientId)) throw apiError(403, "Deze bijlage hoort niet bij je account");
            // Size and kind come from the stored file itself, never from the phone.
            const [, folder, fileName] = path.split("/");
            const found = await supabase.storage.from(CHAT_BUCKET).list(`${clientId}/${folder}`, { limit: 10 });
            const stored = found.data?.find((f) => f.name === fileName);
            if (found.error || !stored) throw apiError(404, "De bijlage is niet gevonden");
            const meta = (stored.metadata ?? {}) as { size?: number; mimetype?: string };
            file = { attachment_path: path, attachment_name: input.attachment.name, attachment_type: meta.mimetype ?? "application/octet-stream", attachment_size: meta.size ?? null };
          }
          const { data, error } = await supabase
            .from("client_chat_messages")
            .insert({ client_id: clientId, sender_id: userId, from_hibe: false, body: text, ...file })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return toChatMessage(data, userId, new Map());
        },
      }),
    ),
  },
});
