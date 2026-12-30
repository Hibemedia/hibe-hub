import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { avatarUrl } from "@/lib/api-schemas/client-chat";
import { TeamRoom } from "@/lib/api-schemas/team";
import { roomTitle } from "@/lib/chat";
import { requireTeam } from "@/lib/team.server";

// The caller's team chat rooms on the phone. Membership rules in the database decide which rooms come back.
export const Route = createFileRoute("/api/public/team-rooms")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamRooms",
        output: z.object({ rooms: z.array(TeamRoom), unread: z.number() }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [rooms, unread, people] = await Promise.all([
            supabase.from("chat_rooms").select("id, kind, name, created_at, chat_members(user_id)").order("created_at").order("id").limit(200),
            supabase.rpc("chat_unread"),
            supabase.rpc("visible_profiles"),
          ]);
          if (rooms.error) throw rooms.error;
          if (unread.error) throw unread.error;
          if (people.error) throw people.error;
          const profile = new Map((people.data ?? []).map((p) => [p.id, p]));
          const counts = new Map((unread.data ?? []).map((r) => [r.room_id, Number(r.unread)]));
          const list = (rooms.data ?? [])
            // The Hibby assistant room needs the website; only rooms the caller is a member of are conversations.
            .filter((r) => r.kind !== "hibby" && r.chat_members.some((m) => m.user_id === userId))
            .map((r) => {
              const others = r.chat_members
                .filter((m) => m.user_id !== userId)
                .map((m) => ({ id: m.user_id, name: profile.get(m.user_id)?.name ?? "Collega", avatar_url: profile.get(m.user_id)?.avatar_url ?? null }));
              const direct = r.kind === "dm";
              return { id: r.id, name: roomTitle(r, others), direct, avatar: direct ? avatarUrl(others[0]?.avatar_url) : null, unread: counts.get(r.id) ?? 0 };
            })
            .sort((a, b) => b.unread - a.unread);
          return { rooms: list, unread: list.reduce((n, r) => n + r.unread, 0) };
        },
      }),
    ),
  },
});
