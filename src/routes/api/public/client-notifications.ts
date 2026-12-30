import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { avatarUrl } from "@/lib/api-schemas/client-chat";
import { AppNotifications, bundleNotes, clientNote, FULL_PACKAGE_KINDS, type RawNote } from "@/lib/api-schemas/notifications";
import { callerClient } from "@/lib/client-app.server";
import { milestoneLabel } from "@/lib/reviewPush";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The Meldingen screen of a client. Read as the caller: the database only hands over the own account's rows,
// and a row about a video or comment only while the client may see that video and comment.
export const Route = createFileRoute("/api/public/client-notifications")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientNotifications",
        output: AppNotifications,
        handler: async ({ supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          if (!client) return { unread: 0, items: [] };
          const [notes, chatRead, people, logo] = await Promise.all([
            supabase
              .from("client_notifications")
              .select("id, kind, subject, item_id, comment_id, actor_id, created_at")
              .eq("client_id", client.id)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(80),
            supabase.from("client_chat_reads").select("last_read_at").eq("client_id", client.id).eq("side", "client").maybeSingle(),
            supabase.rpc("visible_profiles"),
            supabase.from("clients").select("logo_url").eq("id", client.id).maybeSingle(),
          ]);
          for (const r of [notes, chatRead, people, logo]) if (r.error) throw r.error;
          const rows = (notes.data ?? []).filter((n) => !(client.videoOnly && FULL_PACKAGE_KINDS.includes(n.kind)));
          const ids = rows.map((n) => n.id);
          const commentIds = rows.flatMap((n) => (n.comment_id ? [n.comment_id] : []));
          const milestoneIds = rows.flatMap((n) => (n.kind === "milestone" && UUID.test(n.subject) ? [n.subject] : []));
          const [reads, comments, milestones] = await Promise.all([
            ids.length ? supabase.from("client_notification_reads").select("notification_id").eq("user_id", userId).in("notification_id", ids) : null,
            commentIds.length ? supabase.from("video_comments").select("id, time_seconds").in("id", commentIds) : null,
            milestoneIds.length ? supabase.from("video_milestones").select("id, threshold").in("id", milestoneIds) : null,
          ]);
          for (const r of [reads, comments, milestones]) if (r?.error) throw r.error;
          const seen = new Set((reads?.data ?? []).map((r) => r.notification_id));
          const moment = new Map((comments?.data ?? []).map((c) => [c.id, Number(c.time_seconds ?? 0)]));
          const line = new Map((milestones?.data ?? []).map((m) => [m.id, milestoneLabel(Number(m.threshold))]));
          const person = new Map((people.data ?? []).map((p) => [p.id, p]));
          const chatSeen = chatRead.data?.last_read_at ? new Date(chatRead.data.last_read_at).getTime() : 0;
          const own = logoUrl(logo.data?.logo_url);

          const raw = rows.flatMap((n): RawNote[] => {
            const who = n.actor_id ? person.get(n.actor_id) : undefined;
            const w = clientNote(n.kind, { subject: n.subject, person: who?.name?.trim() || null, milestone: line.get(n.subject) ?? null });
            if (!w) return [];
            const personal = n.kind === "hibe_chat" || n.kind === "hibe_comment";
            return [{
              ...w,
              id: `k:${n.id}`,
              bundle: n.kind === "hibe_chat" ? `chat:${n.actor_id}` : n.kind === "hibe_comment" ? `cm:${n.item_id}:${n.actor_id}` : null,
              count: 1,
              at: new Date(n.created_at).toISOString(),
              // Opening the chat itself also reads its notifications.
              read: seen.has(n.id) || (n.kind === "hibe_chat" && new Date(n.created_at).getTime() <= chatSeen),
              avatar: personal ? avatarUrl(who?.avatar_url) : null,
              logo: personal ? null : own,
              videoId: n.item_id,
              targetId: w.to === "video" ? n.item_id : w.to === "milestone" && UUID.test(n.subject) ? n.subject : null,
              seconds: n.comment_id ? (moment.get(n.comment_id) ?? null) : null,
              editId: null,
            }];
          });
          const items = bundleNotes(raw, 60);
          return { unread: items.filter((i) => !i.read).length, items };
        },
      }),
    ),
  },
});
