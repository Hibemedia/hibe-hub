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

/** The text a client sees when HIBE confirms a content moment or changes its date, time or place. */
export function momentPush(i: { clientId: string; title: string | null; changed: boolean }) {
  return {
    title: i.changed ? "Contentmoment gewijzigd" : "Contentmoment bevestigd",
    body: i.title?.trim() || "Bekijk je contentmomenten",
    collapseId: `moment-${i.clientId}`,
    threadId: "moment",
    data: { kind: "moment" as const },
  };
}

/** The text a client sees when new posts went live; one notification per day, whatever the number of posts. */
export function postPush(i: { clientId: string; count: number }) {
  const n = Math.max(1, Math.floor(i.count) || 1);
  return {
    title: n === 1 ? "Er is een post geplaatst" : `Er zijn ${n} posts geplaatst`,
    body: "Bekijk je resultaten in de app.",
    collapseId: `post-${i.clientId}`,
    threadId: "post",
    data: { kind: "post" as const },
  };
}

/** Which switch under Instellingen in the app silences which notification. */
export type PushPref = "new_video" | "chat" | "moment" | "post";

/** The accounts that still want this notification: everyone except those who switched it off. */
export function wantsPush(userIds: string[], prefs: { user_id: string; new_video: boolean; chat: boolean; moment: boolean; post: boolean }[], pref: PushPref): string[] {
  const off = new Set(prefs.filter((p) => !p[pref]).map((p) => p.user_id));
  return userIds.filter((id) => !off.has(id));
}

/** Apple's answers that mean the phone no longer accepts pushes for this app. */
export const tokenIsGone = (status: number, reason: string | undefined) =>
  status === 410 || reason === "Unregistered" || reason === "DeviceTokenNotForTopic";
