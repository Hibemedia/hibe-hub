import { z } from "zod/v4";

// One conversation per client with the whole HIBE team, the same on the phone and the website.
export const ClientChatMessage = z.object({
  id: z.uuid(),
  fromHibe: z.boolean(),
  // First name of the HIBE colleague or the client's own user; empty when unknown.
  senderName: z.string(),
  mine: z.boolean(),
  text: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type ClientChatMessageValue = z.infer<typeof ClientChatMessage>;

export interface ChatRow {
  id: string;
  from_hibe: boolean;
  sender_id: string;
  body: string;
  created_at: string;
}

const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] ?? "";

export function toChatMessage(row: ChatRow, userId: string, names: Map<string, string>): ClientChatMessageValue {
  return {
    id: row.id,
    fromHibe: row.from_hibe,
    senderName: firstName(names.get(row.sender_id)),
    mine: row.sender_id === userId,
    text: row.body,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Messages from HIBE the client has not opened yet. */
export function unreadFromHibe(rows: { from_hibe: boolean; created_at: string }[], lastReadAt: string | null): number {
  const since = lastReadAt ? Date.parse(lastReadAt) : 0;
  return rows.filter((r) => r.from_hibe && Date.parse(r.created_at) > since).length;
}
