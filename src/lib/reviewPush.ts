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

const nl = (n: number) => new Intl.NumberFormat("nl-NL").format(n);

/** The month before `today`, as first day, last day and Dutch name ("november"). */
export function previousMonth(today: Date): { start: string; end: string; name: string } {
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
    name: new Intl.DateTimeFormat("nl-NL", { month: "long", timeZone: "UTC" }).format(first),
  };
}

/** The monthly summary a client gets on the first day of the month: views, follower growth and posts of last month. */
export function monthlyPush(i: { clientId: string; month: string; views: number; followersGrowth: number | null; posts: number }) {
  const parts = [`${nl(i.views)} weergaven`];
  if (i.followersGrowth) parts.push(`${i.followersGrowth > 0 ? "+" : "-"}${nl(Math.abs(i.followersGrowth))} volgers`);
  if (i.posts > 0) parts.push(`${nl(i.posts)} ${i.posts === 1 ? "post" : "posts"}`);
  return {
    title: `Je resultaten van ${i.month}`,
    body: parts.join(", "),
    collapseId: `monthly-${i.clientId}`,
    threadId: "results",
    data: { kind: "results" as const },
  };
}

/** The views lines a video can cross; the same steps as the "biggest video" medal. The database trigger uses these too. */
export const VIEW_MILESTONES = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000] as const;

/** "100.000" */
export const milestoneLabel = (threshold: number) => nl(threshold);

/** A video crossed a views line: the tap opens the celebration for that milestone. */
export function milestonePush(i: { clientId: string; id: string; title: string | null; threshold: number }) {
  return {
    title: `Je video heeft net ${nl(i.threshold)} weergaven gehaald!`,
    body: i.title?.trim() || "Bekijk je mijlpaal",
    collapseId: `milestone-${i.id}`,
    threadId: "results",
    data: { kind: "milestone" as const, id: i.id },
  };
}

/** Which switch under Instellingen in the app silences which notification. */
export type PushPref = "new_video" | "chat" | "moment" | "post" | "monthly" | "milestone";

/** The accounts that still want this notification: everyone except those who switched it off. */
export function wantsPush(userIds: string[], prefs: ({ user_id: string } & Record<PushPref, boolean>)[], pref: PushPref): string[] {
  const off = new Set(prefs.filter((p) => !p[pref]).map((p) => p.user_id));
  return userIds.filter((id) => !off.has(id));
}

/** Apple's answers that mean the phone no longer accepts pushes for this app. */
export const tokenIsGone = (status: number, reason: string | undefined) =>
  status === 410 || reason === "Unregistered" || reason === "DeviceTokenNotForTopic";
