import { z } from "zod/v4";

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

export const TeamDay = z.object({
  dayLabel: z.string(),
  agenda: z.array(TeamAgendaItem),
  tasks: z.array(TeamTask),
  edits: z.array(TeamEdit),
  // Videos waiting for the internal check.
  toReview: z.number(),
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
