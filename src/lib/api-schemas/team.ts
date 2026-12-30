import { z } from "zod/v4";
import { safeFileName } from "@/lib/api-schemas/client-chat";
import { SocialsToday } from "@/lib/api-schemas/team-socials";
import { momentStatus } from "@/lib/content-moment-list";

// What the HIBE team sees in the phone app: the same tasks, agenda and client conversations as on the website.

export const TeamTask = z.object({
  id: z.uuid(),
  title: z.string(),
  notes: z.string().nullable(),
  client: z.string().nullable(),
  // "Vandaag", "Morgen" or a short date; null when the task has no day.
  due: z.string().nullable(),
  overdue: z.boolean(),
  done: z.boolean(),
});

export const TeamAgendaItem = z.object({
  id: z.string(),
  // "Draaidag", "Afspraak", "Vakantie"
  kind: z.string(),
  title: z.string(),
  time: z.string().nullable(),
  detail: z.string().nullable(),
});

export const TeamEdit = z.object({ id: z.uuid(), title: z.string(), client: z.string().nullable(), deadline: z.string().nullable(), late: z.boolean() });

export const TeamMoment = z.object({
  id: z.uuid(),
  title: z.string(),
  client: z.string(),
  date: z.string().nullable(),
  day: z.string(),
  time: z.string().nullable(),
  location: z.string().nullable(),
  status: z.string(),
});
const MOMENT_LABEL: Record<string, string> = { bevestigd: "Bevestigd", aangevraagd: "In optie", geannuleerd: "Geannuleerd", afgerond: "Afgerond" };
type MomentRow = { id: string; title: string; client_id: string; date: string | null; start_time: string | null; location: string | null; status: string };
/** A content moment as the phone lists it: the day in words and the status as the website names it. */
export const teamMoment = (m: MomentRow, names: Map<string, string>, today: string): z.infer<typeof TeamMoment> => ({
  id: m.id,
  title: m.title,
  client: names.get(m.client_id) ?? "Klant",
  date: m.date,
  day: m.date ? dayLabel(m.date) : "Datum volgt",
  time: shortTime(m.start_time),
  location: m.location?.trim() || null,
  status: MOMENT_LABEL[momentStatus(m, today)] ?? "In optie",
});

export const TeamDay = z.object({
  dayLabel: z.string(),
  agenda: z.array(TeamAgendaItem),
  tasks: z.array(TeamTask),
  edits: z.array(TeamEdit),
  // Videos waiting for the internal check.
  toReview: z.number(),
  // What waits where, as on the website's dashboard; a tap opens that list.
  counters: z.object({ toReview: z.number(), atClient: z.number(), feedback: z.number(), unassignedEdits: z.number() }).optional(),
  // Today's posts from the Socials checklist that are not planned yet; null when the checklist cannot be reached.
  toPost: z.array(z.object({ id: z.string(), client: z.string(), title: z.string().nullable(), status: z.string() })).nullable().optional(),
  // Today's posts per client with the week's progress; null when the checklist cannot be reached.
  socials: SocialsToday.nullable().optional(),
  // The first content moment that is still to come.
  nextMoment: TeamMoment.nullable().optional(),
});

export const TeamChatThread = z.object({
  clientId: z.uuid(),
  clientName: z.string(),
  logo: z.string().nullable(),
  preview: z.string(),
  fromHibe: z.boolean(),
  at: z.iso.datetime({ offset: true }),
  unread: z.number(),
});

const AM = "Europe/Amsterdam";

/** Today's date in the Netherlands, as YYYY-MM-DD. */
export const amsterdamDay = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: AM });

const shift = (day: string, days: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("nl-NL") + s.slice(1);

/** "Woensdag 30 december" */
export const dayLabel = (day: string) =>
  cap(new Date(`${day}T12:00:00Z`).toLocaleDateString("nl-NL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }));

/** How a task's or edit's day reads next to today: "Vandaag", "Morgen", "Gisteren" or "di 5 jan". */
export function dueLabel(due: string | null | undefined, today: string): string | null {
  if (!due) return null;
  if (due === today) return "Vandaag";
  if (due === shift(today, 1)) return "Morgen";
  if (due === shift(today, -1)) return "Gisteren";
  return new Date(`${due}T12:00:00Z`).toLocaleDateString("nl-NL", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}

/** "09:30:00" → "09:30" */
export const shortTime = (time: string | null | undefined) => (time ? time.slice(0, 5) : null);

const EVENT_KINDS: Record<string, string> = { meeting: "Afspraak", vacation: "Vakantie" };
export const eventKind = (kind: string) => EVENT_KINDS[kind] ?? "Agenda";

// --- Agenda: one week of the whole team's plans, read-only on the phone ---

export const TeamAgendaDay = z.object({ date: z.string(), label: z.string(), today: z.boolean(), items: z.array(TeamAgendaItem) });
export const TeamAgendaWeek = z.object({ label: z.string(), days: z.array(TeamAgendaDay) });

/** Monday..Sunday of the week `offset` weeks from the one holding `today` (YYYY-MM-DD). */
export function weekDays(today: string, offset: number): string[] {
  const d = new Date(`${today}T12:00:00Z`);
  const monday = shift(today, -((d.getUTCDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => shift(monday, i));
}

const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("nl-NL", { timeZone: "UTC", day: "numeric", month: "short" });
/** "28 dec – 3 jan" */
export const weekLabel = (days: string[]) => `${short(days[0]!)} – ${short(days[days.length - 1]!)}`;

export type AgendaSpan = { id: string; kind: string; title: string; start: string; end: string; time: string | null; detail: string | null };

const RANK: Record<string, number> = { Draaidag: 0, Afspraak: 1, Edit: 2, Taak: 3, Vakantie: 4 };

/** Puts every plan on each day it covers; within a day shoots first, then by time. */
export function agendaWeek(days: string[], spans: AgendaSpan[], today: string): z.infer<typeof TeamAgendaDay>[] {
  return days.map((date) => ({
    date,
    label: dayLabel(date),
    today: date === today,
    items: spans
      .filter((s) => s.start <= date && date <= s.end)
      .sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) || (a.time ?? "").localeCompare(b.time ?? ""))
      .map((s) => ({ id: `${s.id}:${date}`, kind: s.kind, title: s.title, time: s.time, detail: s.detail })),
  }));
}

// --- Team chat ---

export const TeamRoom = z.object({
  id: z.uuid(),
  name: z.string(),
  // One colleague (direct message) or a group/channel.
  direct: z.boolean(),
  avatar: z.string().nullable(),
  unread: z.number(),
});

// --- Team chat files ---
// The website keeps team chat photos and files in this bucket as <room>/<upload id>-<file name>; the phone uses the same place.
export const ROOM_BUCKET = "chat-images";
const ROOM_IMAGE_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", heic: "image/heic" };

export const roomFilePath = (roomId: string, uploadId: string, name: string) => `${roomId}/${uploadId}-${safeFileName(name)}`;

/** True when `path` is one file directly in this room's own folder. */
export function ownRoomPath(path: string, roomId: string): boolean {
  const parts = path.split("/");
  return path.length <= 400 && parts.length === 2 && parts[0] === roomId && !!parts[1] && parts[1] !== "." && parts[1] !== ".." && !/[\\?#%]/.test(parts[1]);
}

export const roomFileUrl = (path: string) => `/api/public/team-room-file?p=${encodeURIComponent(path)}`;

/** A team chat file in the shape the phone draws: a photo shows in the conversation, anything else as a file row. */
export function roomAttachment(path: string) {
  const name = path.split("/").pop()!.replace(/^[0-9a-f-]{36}-/i, "");
  const type = ROOM_IMAGE_TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
  return { name, type: type ?? "application/octet-stream", size: null, url: roomFileUrl(path), image: !!type };
}
