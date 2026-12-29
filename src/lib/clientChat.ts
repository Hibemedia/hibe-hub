export interface ChatLine {
  id: string;
  client_id: string;
  sender_id: string;
  from_hibe: boolean;
  body: string;
  created_at: string;
}

export interface ChatThread {
  clientId: string;
  last: ChatLine;
  /** Messages from the client that nobody at HIBE has opened yet. */
  unread: number;
}

/** One thread per client from the newest messages, the client that wrote last on top. */
export function chatThreads(lines: ChatLine[], hibeReadAt: Record<string, string | undefined>): ChatThread[] {
  const byClient = new Map<string, ChatThread>();
  for (const line of lines) {
    const since = hibeReadAt[line.client_id];
    const fresh = !line.from_hibe && (!since || Date.parse(line.created_at) > Date.parse(since)) ? 1 : 0;
    const thread = byClient.get(line.client_id);
    if (!thread) byClient.set(line.client_id, { clientId: line.client_id, last: line, unread: fresh });
    else {
      thread.unread += fresh;
      if (Date.parse(line.created_at) > Date.parse(thread.last.created_at)) thread.last = line;
    }
  }
  return [...byClient.values()].sort((a, b) => Date.parse(b.last.created_at) - Date.parse(a.last.created_at));
}
