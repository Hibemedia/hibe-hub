import { createServerFn } from "@tanstack/react-start";
import { z } from "zod/v4";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CHAT_BUCKET, ownChatPath } from "@/lib/api-schemas/client-chat";

import { notifyClientOfReply } from "./client-chat.server";

/** HIBE answers in a client's chat; the client's iPhones get a notification. Only HIBE staff pass the database rule. */
export const replyToClientChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clientId: z.uuid(),
        text: z.string().trim().max(4000),
        // A file the sender uploaded to the client's chat folder first.
        attachment: z.object({ path: z.string().max(400), name: z.string().trim().min(1).max(200) }).optional(),
      })
      .refine((v) => v.text.length > 0 || !!v.attachment)
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    let file: { attachment_path: string; attachment_name: string; attachment_type: string; attachment_size: number | null } | null = null;
    if (data.attachment) {
      const path = data.attachment.path;
      if (!ownChatPath(path, data.clientId)) return { ok: false as const };
      // Size and kind come from the stored file itself.
      const [, folder, fileName] = path.split("/");
      const found = await context.supabase.storage.from(CHAT_BUCKET).list(`${data.clientId}/${folder}`, { limit: 10 });
      const stored = found.data?.find((f) => f.name === fileName);
      if (found.error || !stored) return { ok: false as const };
      const meta = (stored.metadata ?? {}) as { size?: number; mimetype?: string };
      file = { attachment_path: path, attachment_name: data.attachment.name, attachment_type: meta.mimetype ?? "application/octet-stream", attachment_size: meta.size ?? null };
    }
    const { error } = await context.supabase
      .from("client_chat_messages")
      .insert({ client_id: data.clientId, sender_id: context.userId, from_hibe: true, body: data.text, ...file });
    if (error) return { ok: false as const };
    // Reading the thread you answer in counts as read for the team.
    await context.supabase.from("client_chat_reads").upsert({ client_id: data.clientId, side: "hibe", last_read_at: new Date().toISOString() });
    const notified = await notifyClientOfReply(data.clientId, data.text || `Bijlage: ${data.attachment?.name ?? "bestand"}`);
    return { ok: true as const, notified };
  });
