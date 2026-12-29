export type ReviewPush = {
  title: string;
  body: string;
  /** One notification per client on the lock screen: a newer one replaces the older one. */
  collapseId: string;
  /** What the app opens on a tap: the video itself when one waits, the list when several do. */
  data: { kind: "review"; id: string | null; count: number };
};

/** The text a client sees when HIBE puts a video ready; clients see only the title, never a version or label. */
export function reviewPush(i: { waiting: number; title: string | null; itemId: string; clientId: string }): ReviewPush {
  const count = Math.max(1, i.waiting);
  const title = i.title?.trim() || "Nieuwe video";
  const collapseId = `review-${i.clientId}`;
  return count === 1
    ? { title: "Nieuwe video om te beoordelen", body: title, collapseId, data: { kind: "review", id: i.itemId, count } }
    : { title: `${count} video's wachten op je`, body: `Nieuw: ${title}`, collapseId, data: { kind: "review", id: null, count } };
}

/** The text a client sees when HIBE answers in the chat; a newer answer replaces the older one on the lock screen. */
export function chatPush(i: { clientId: string; text: string }) {
  const text = i.text.trim().replace(/\s+/g, " ");
  return {
    title: "Bericht van HIBE",
    body: text.length > 140 ? `${text.slice(0, 139)}…` : text,
    collapseId: `chat-${i.clientId}`,
    threadId: "chat",
    data: { kind: "chat" as const },
  };
}

/** Apple's answers that mean the phone no longer accepts pushes for this app. */
export const tokenIsGone = (status: number, reason: string | undefined) =>
  status === 410 || reason === "Unregistered" || reason === "DeviceTokenNotForTopic";
