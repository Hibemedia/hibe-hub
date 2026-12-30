import { createFileRoute } from "@tanstack/react-router";

import { logoUrl } from "@/lib/api-schemas/client-app";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { CHAT_BUCKET, ClientChatMessage, ownChatPath, toChatMessage } from "@/lib/api-schemas/client-chat";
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
        output: z.object({ clientName: z.string(), clientLogo: z.string().nullable().optional(), messages: z.array(ClientChatMessage) }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [client, rows, people] = await Promise.all([
            supabase.from("clients").select("name, logo_url").eq("id", input.clientId).maybeSingle(),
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
          return { clientName: client.data.name, clientLogo: logoUrl(client.data.logo_url), messages: (rows.data ?? []).reverse().map((r) => toChatMessage(r, userId, names, avatars)) };
        },
      }),
      apiPost({
        name: "sendTeamChatMessage",
        // `attachment`: a file this caller uploaded first through /api/public/client-chat-file?client=.
        input: z.object({
          clientId: z.uuid(),
          text: z.string().trim().max(4000).optional(),
          attachment: z.object({ path: z.string().max(400), name: z.string().trim().min(1).max(200) }).optional(),
        }),
        output: ClientChatMessage,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const text = input.text ?? "";
          if (!text && !input.attachment) throw apiError(400, "Een bericht heeft tekst of een bijlage nodig");
          let file: { attachment_path: string; attachment_name: string; attachment_type: string; attachment_size: number | null } | null = null;
          if (input.attachment) {
            const path = input.attachment.path;
            if (!ownChatPath(path, input.clientId)) throw apiError(403, "Deze bijlage hoort niet bij deze klant");
            // Size and kind come from the stored file itself, never from the phone.
            const [, folder, fileName] = path.split("/");
            const found = await supabase.storage.from(CHAT_BUCKET).list(`${input.clientId}/${folder}`, { limit: 10 });
            const stored = found.data?.find((f) => f.name === fileName);
            if (found.error || !stored) throw apiError(404, "De bijlage is niet gevonden");
            const meta = (stored.metadata ?? {}) as { size?: number; mimetype?: string };
            file = { attachment_path: path, attachment_name: input.attachment.name, attachment_type: meta.mimetype ?? "application/octet-stream", attachment_size: meta.size ?? null };
          }
          const { data, error } = await supabase
            .from("client_chat_messages")
            .insert({ client_id: input.clientId, sender_id: userId, from_hibe: true, body: text, ...file })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          const mark = await supabase.from("client_chat_reads").upsert({ client_id: input.clientId, side: "hibe", last_read_at: new Date().toISOString() });
          if (mark.error) console.error("Marking the client chat as read failed", mark.error);
          // Best effort: the client's phones hear about the answer, as when HIBE answers on the website.
          await notifyClientOfReply(input.clientId, text || `Bijlage: ${input.attachment?.name ?? "bestand"}`);
          return toChatMessage(data, userId, new Map());
        },
      }),
    ),
  },
});
