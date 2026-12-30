import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { avatarUrl, ClientChatMessage } from "@/lib/api-schemas/client-chat";
import { ownRoomPath, roomAttachment } from "@/lib/api-schemas/team";
import { extractMentions, roomTitle } from "@/lib/chat";
import { requireTeam } from "@/lib/team.server";

const COLUMNS = "id, user_id, body, image_path, created_at";
const first = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? "";

// One team chat room on the phone. It answers in the shape of the client chat so the phone draws both with one screen:
// `fromHibe` here marks the caller's own messages (the right-hand side).
export const Route = createFileRoute("/api/public/team-rooms/$roomId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamRoom",
        input: z.object({ roomId: z.uuid() }),
        output: z.object({ name: z.string(), messages: z.array(ClientChatMessage) }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [room, rows, people] = await Promise.all([
            supabase.from("chat_rooms").select("id, kind, name, chat_members(user_id)").eq("id", input.roomId).maybeSingle(),
            supabase.from("chat_messages").select(COLUMNS).eq("room_id", input.roomId).order("created_at", { ascending: false }).order("id").limit(200),
            supabase.rpc("visible_profiles"),
          ]);
          if (room.error) throw room.error;
          if (!room.data || !room.data.chat_members.some((m) => m.user_id === userId)) throw apiError(404, "Gesprek niet gevonden");
          if (rows.error) throw rows.error;
          const profile = new Map((people.data ?? []).map((p) => [p.id, p]));
          const others = room.data.chat_members
            .filter((m) => m.user_id !== userId)
            .map((m) => ({ id: m.user_id, name: profile.get(m.user_id)?.name ?? "Collega", avatar_url: profile.get(m.user_id)?.avatar_url ?? null }));
          const now = new Date().toISOString();
          const [seen, notes] = await Promise.all([
            supabase.from("chat_members").update({ last_read_at: now }).eq("room_id", input.roomId).eq("user_id", userId),
            supabase.from("chat_notifications").update({ read_at: now }).eq("room_id", input.roomId).is("read_at", null),
          ]);
          if (seen.error || notes.error) console.error("Marking the team room as read failed", seen.error ?? notes.error);
          return {
            name: roomTitle(room.data, others),
            messages: (rows.data ?? []).reverse().map((m) => ({
              id: m.id,
              fromHibe: m.user_id === userId,
              senderName: first(profile.get(m.user_id)?.name),
              senderAvatar: m.user_id === userId ? null : avatarUrl(profile.get(m.user_id)?.avatar_url),
              mine: m.user_id === userId,
              text: m.body,
              attachment: m.image_path ? roomAttachment(m.image_path) : null,
              createdAt: new Date(m.created_at).toISOString(),
            })),
          };
        },
      }),
      apiPost({
        name: "sendTeamRoomMessage",
        input: z.object({
          roomId: z.uuid(),
          text: z.string().trim().max(4000).optional(),
          // A photo or file that went up through /api/public/team-room-file first.
          attachment: z.object({ path: z.string().max(400), name: z.string().max(200) }).optional(),
        }),
        output: ClientChatMessage,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const text = input.text ?? "";
          const file = input.attachment?.path ?? null;
          if (!text && !file) throw apiError(400, "Schrijf een bericht of voeg een bestand toe");
          if (file && !ownRoomPath(file, input.roomId)) throw apiError(400, "Ongeldige bijlage");
          const [room, people] = await Promise.all([
            supabase.from("chat_rooms").select("id, chat_members(user_id)").eq("id", input.roomId).maybeSingle(),
            supabase.rpc("visible_profiles"),
          ]);
          if (room.error) throw room.error;
          if (!room.data || !room.data.chat_members.some((m) => m.user_id === userId)) throw apiError(404, "Gesprek niet gevonden");
          const members = new Set(room.data.chat_members.map((m) => m.user_id));
          const team = (people.data ?? []).filter((p) => members.has(p.id) && p.id !== userId).map((p) => ({ id: p.id, name: p.name ?? "", avatar_url: null }));
          const { data, error } = await supabase
            .from("chat_messages")
            .insert({ room_id: input.roomId, user_id: userId, body: text, image_path: file, mentions: extractMentions(text, team) })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          await supabase.from("chat_members").update({ last_read_at: new Date().toISOString() }).eq("room_id", input.roomId).eq("user_id", userId);
          return { id: data.id, fromHibe: true, senderName: "", senderAvatar: null, mine: true, text: data.body, attachment: data.image_path ? roomAttachment(data.image_path) : null, createdAt: new Date(data.created_at).toISOString() };
        },
      }),
    ),
  },
});
