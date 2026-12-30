import { z } from "zod/v4";

// The Meldingen screen on the phone, for HIBE and for clients: one row shape, bundled server-side.

export const AppNotification = z.object({
  /** The newest notification of the row; `ids` holds every one it stands for. */
  id: z.string(),
  ids: z.array(z.string()),
  text: z.string(),
  /** The part of `text` shown bold: the person's or the client's name. */
  bold: z.string().nullable(),
  detail: z.string().nullable(),
  at: z.iso.datetime({ offset: true }),
  read: z.boolean(),
  avatar: z.string().nullable(),
  logo: z.string().nullable(),
  /** The video a small cover is shown for. */
  videoId: z.string().nullable(),
  /** HIBE's filter: "clients", "team" or "work". */
  scope: z.string(),
  /** Where a tap goes; "none" for what only the website shows. */
  to: z.string(),
  targetId: z.string().nullable(),
  /** The moment in the video a comment is about. */
  seconds: z.number().nullable(),
  /** The quick button: "view", "reply", "assign" or none. */
  action: z.string().nullable(),
  editId: z.string().nullable(),
});
export type AppNotificationValue = z.infer<typeof AppNotification>;
export const AppNotifications = z.object({ unread: z.number(), items: z.array(AppNotification) });

export interface RawNote extends Omit<AppNotificationValue, "ids" | "text"> {
  /** Rows with the same key, the same read state and less than a day apart become one row. */
  bundle: string | null;
  count: number;
  say: (count: number) => string;
}

const DAY = 86_400_000;
const many = (n: number, one: string, more: string) => (n === 1 ? one : `${n} ${more}`);

/** Newest first, with repeats of the same thing by the same person folded into one row. */
export function bundleNotes(raw: RawNote[], limit = 40): AppNotificationValue[] {
  const sorted = [...raw].sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  const rows: { head: RawNote; ids: string[]; count: number; seconds: number | null }[] = [];
  const open = new Map<string, number>();
  for (const n of sorted) {
    const key = n.bundle ? `${n.bundle}|${n.read}` : null;
    const at = key === null ? undefined : open.get(key);
    const row = at === undefined ? undefined : rows[at];
    if (row && new Date(row.head.at).getTime() - new Date(n.at).getTime() < DAY) {
      row.ids.push(n.id);
      row.count += n.count;
      if (n.seconds !== null) row.seconds = row.seconds === null ? n.seconds : Math.min(row.seconds, n.seconds);
    } else {
      if (key !== null) open.set(key, rows.length);
      rows.push({ head: n, ids: [n.id], count: n.count, seconds: n.seconds });
    }
  }
  return rows.slice(0, limit).map(({ head, ids, count, seconds }) => {
    const { bundle: _bundle, count: _count, say, ...rest } = head;
    return { ...rest, ids, seconds, text: say(count) };
  });
}

interface FeedbackNote { id: string; item: string; actor: string | null; at: string }
interface FeedbackComment { item: string; user: string | null; at: string; seconds: number }

/** How many comments a "feedback given" notification stands for, and the first moment in the video among them. */
export function feedbackCounts(notes: FeedbackNote[], comments: FeedbackComment[]): Map<string, { count: number; seconds: number | null }> {
  const out = new Map<string, { count: number; seconds: number | null }>();
  const t = (v: string) => new Date(v).getTime();
  for (const n of notes) {
    // From the same person's previous round on this video up to this one; a few seconds of slack for clock order.
    const earlier = notes.filter((o) => o.item === n.item && o.actor === n.actor && t(o.at) < t(n.at)).map((o) => t(o.at));
    const from = earlier.length ? Math.max(...earlier) : -Infinity;
    const mine = comments.filter((c) => c.item === n.item && c.user === n.actor && t(c.at) > from && t(c.at) <= t(n.at) + 5000);
    out.set(n.id, { count: Math.max(1, mine.length), seconds: mine.length ? Math.min(...mine.map((c) => c.seconds)) : null });
  }
  return out;
}

type Wording = Pick<RawNote, "say" | "bold" | "detail" | "scope" | "to" | "action">;

/** One HIBE notification as a sentence. `person` is who did it (a client's employee or a colleague), when known. */
export function hibeNote(kind: string, x: { client: string; person: string | null; subject: string }): Wording {
  const who = x.person ?? x.client;
  switch (kind) {
    case "client_feedback":
      return { say: (n) => `${who} plaatste ${many(n, "een opmerking", "opmerkingen")} op ${x.subject}`, bold: who, detail: x.person ? x.client : null, scope: "clients", to: "video", action: "view" };
    case "client_approved":
      return { say: () => `${who} keurde ${x.subject} goed`, bold: who, detail: x.person ? x.client : null, scope: "clients", to: "video", action: null };
    case "client_chat":
      return { say: () => `${x.client} stuurde een bericht`, bold: x.client, detail: x.subject, scope: "clients", to: "klantchat", action: "reply" };
    case "account_delete":
      return { say: () => `${x.subject} (${x.client}) vraagt om het account te verwijderen`, bold: x.subject, detail: "Afhandelen kan op de website.", scope: "clients", to: "none", action: null };
    case "crew_assigned":
      return { say: () => `Je staat op een draaidag bij ${x.client}`, bold: x.client, detail: x.subject, scope: "work", to: "agenda", action: null };
    case "edit_assigned":
      return { say: () => `Nieuwe edit voor jou bij ${x.client}`, bold: x.client, detail: x.subject, scope: "work", to: "today", action: null };
    case "edit_unassigned":
      return { say: () => `Edit zonder editor bij ${x.client}`, bold: x.client, detail: x.subject, scope: "work", to: "today", action: "assign" };
    default:
      return { say: () => `Melding van ${x.client}`, bold: x.client, detail: x.subject, scope: "clients", to: "none", action: null };
  }
}

/** One team chat notification; several from the same colleague in one conversation read as one. */
export function chatNote(kind: string, person: string, preview: string): Wording {
  return {
    say: (n) => (kind === "dm" ? `${person} stuurde je ${many(n, "een bericht", "berichten")}` : n === 1 ? `${person} noemde je in de chat` : `${person} noemde je ${n} keer in de chat`),
    bold: person,
    detail: preview,
    scope: "team",
    to: "room",
    action: "reply",
  };
}

/** Kinds a client sees. Anything else (a kind added later, an internal step) gives null and is left out. */
export function clientNote(kind: string, x: { subject: string; person: string | null; milestone: string | null }): Wording | null {
  const who = x.person ?? "HIBE";
  const base = { scope: "all", action: null, detail: null };
  switch (kind) {
    case "video_ready":
      return { ...base, say: () => `${x.subject} staat klaar om te beoordelen`, bold: x.subject, to: "video", action: "view" };
    case "hibe_comment":
      return { ...base, say: (n) => `${who} plaatste ${many(n, "een opmerking", "opmerkingen")} op ${x.subject}`, bold: who, to: "video", action: "view" };
    case "hibe_chat":
      return { ...base, say: (n) => `${who} stuurde ${many(n, "een bericht", "berichten")}`, bold: who, detail: x.subject || null, to: "chat", action: "reply" };
    case "moment_confirmed":
      return { ...base, say: () => `Je contentmoment ${x.subject} is bevestigd`, bold: x.subject, to: "agenda" };
    case "moment_changed":
      return { ...base, say: () => `Je contentmoment ${x.subject} is gewijzigd`, bold: x.subject, to: "agenda" };
    case "post": {
      const n = Number(x.subject) || 1;
      return { ...base, say: () => (n === 1 ? "Er staat een nieuwe post online" : `Er staan ${n} nieuwe posts online`), bold: null, to: "results" };
    }
    case "milestone":
      return x.milestone
        ? { ...base, say: () => `Een video van je is ${x.milestone} keer bekeken`, bold: x.milestone, to: "milestone" }
        : { ...base, say: () => "Een video van je heeft een mijlpaal bereikt", bold: null, to: "milestone" };
    default:
      return null;
  }
}

/** Kinds outside a video-only package, like Resultaten itself. */
export const FULL_PACKAGE_KINDS = ["post", "milestone"];
