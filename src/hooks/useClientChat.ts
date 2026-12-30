import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { chatThreads, type ChatLine } from "@/lib/clientChat";

const COLUMNS = "id, client_id, sender_id, from_hibe, body, created_at, attachment_path, attachment_name, attachment_type, attachment_size";

/** HIBE's list of client conversations, from the newest messages across all clients. */
export function useClientChatThreads(enabled = true) {
  return useQuery({
    queryKey: ["client-chat-threads"],
    enabled,
    refetchInterval: 20_000,
    queryFn: async () => {
      const [lines, reads] = await Promise.all([
        supabase.from("client_chat_messages").select(COLUMNS).order("created_at", { ascending: false }).order("id").limit(500),
        supabase.from("client_chat_reads").select("client_id, last_read_at").eq("side", "hibe"),
      ]);
      if (lines.error) throw lines.error;
      if (reads.error) throw reads.error;
      const readAt = Object.fromEntries((reads.data ?? []).map((r) => [r.client_id, r.last_read_at]));
      return chatThreads((lines.data ?? []) as ChatLine[], readAt);
    },
  });
}

/** One client's conversation, oldest first. */
export function useClientChatMessages(clientId: string | null) {
  return useQuery({
    queryKey: ["client-chat", clientId],
    enabled: !!clientId,
    refetchInterval: 8_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_chat_messages")
        .select(COLUMNS)
        .eq("client_id", clientId!)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(300);
      if (error) throw error;
      return ((data ?? []) as ChatLine[]).reverse();
    },
  });
}

export async function markClientChatRead(clientId: string) {
  await supabase.from("client_chat_reads").upsert({ client_id: clientId, side: "hibe", last_read_at: new Date().toISOString() });
}
