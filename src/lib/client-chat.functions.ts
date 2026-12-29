import { createServerFn } from "@tanstack/react-start";
import { z } from "zod/v4";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { notifyClientOfReply } from "./client-chat.server";

/** HIBE answers in a client's chat; the client's iPhones get a notification. Only HIBE staff pass the database rule. */
export const replyToClientChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ clientId: z.uuid(), text: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("client_chat_messages")
      .insert({ client_id: data.clientId, sender_id: context.userId, from_hibe: true, body: data.text });
    if (error) return { ok: false as const };
    // Reading the thread you answer in counts as read for the team.
    await context.supabase.from("client_chat_reads").upsert({ client_id: data.clientId, side: "hibe", last_read_at: new Date().toISOString() });
    const notified = await notifyClientOfReply(data.clientId, data.text);
    return { ok: true as const, notified };
  });
