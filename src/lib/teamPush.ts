// Notifications for the HIBE team on the phone: who gets one, when it stays quiet, and what it says.
// Texts carry titles and names only; comment and note text never appears on a lock screen.

export const TEAM_PUSH_KINDS = ["client_chat", "team_chat", "client_video", "assigned", "internal_review", "request", "shoot_change", "shoot_reminder"] as const;
export type TeamPushKind = (typeof TEAM_PUSH_KINDS)[number];

export type TeamPushPrefs = Record<TeamPushKind, boolean> & { quiet: boolean; quiet_from: string; quiet_to: string; quiet_weekend: boolean };
export const TEAM_PUSH_DEFAULTS: TeamPushPrefs = {
  client_chat: true, team_chat: true, client_video: true, assigned: true, internal_review: true, request: true, shoot_change: true, shoot_reminder: true,
  quiet: true, quiet_from: "19:00", quiet_to: "08:00", quiet_weekend: true,
};

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** The Amsterdam clock for a moment: weekday (0 = Sunday), minutes since midnight and the date. */
export function amsterdamClock(now: Date): { weekday: number; minutes: number; date: string } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/** Quiet hours in Amsterdam time: between the two times (also across midnight) and, when chosen, the whole weekend. */
export function inQuietHours(prefs: TeamPushPrefs, now: Date): boolean {
  if (!prefs.quiet) return false;
  const clock = amsterdamClock(now);
  if (prefs.quiet_weekend && (clock.weekday === 0 || clock.weekday === 6)) return true;
  const from = minutes(prefs.quiet_from);
  const to = minutes(prefs.quiet_to);
  if (from === to) return false;
  return from < to ? clock.minutes >= from && clock.minutes < to : clock.minutes >= from || clock.minutes < to;
}

/** Who gets the push: everyone it concerns, minus whoever did it, minus who switched this kind off or has quiet hours now. */
export function teamRecipients(i: { candidates: string[]; actor: string | null; prefs: ({ user_id: string } & Partial<TeamPushPrefs>)[]; kind: TeamPushKind; now: Date }): string[] {
  const saved = new Map(i.prefs.map((p) => [p.user_id, p]));
  return [...new Set(i.candidates)].filter((id) => {
    if (id === i.actor) return false;
    const prefs = { ...TEAM_PUSH_DEFAULTS, ...saved.get(id) };
    return prefs[i.kind] && !inQuietHours(prefs, i.now);
  });
}

/** Shoot days to remind about today: tomorrow, and on Friday also the weekend and Monday. Nothing in the weekend. */
export function reminderDates(today: string): string[] {
  const day = new Date(`${today}T12:00:00Z`);
  const weekday = day.getUTCDay();
  if (weekday === 0 || weekday === 6) return [];
  const plus = (n: number) => new Date(day.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  return weekday === 5 ? [plus(1), plus(2), plus(3)] : [plus(1)];
}

export type TeamTarget = { to: "video" | "klantchat" | "room" | "today" | "agenda" | "requests" | "none"; id: string | null };
export type TeamPush = { title: string; body: string; collapseId: string; threadId: string; silent?: boolean; data: { kind: "team"; to: TeamTarget["to"]; id: string | null } };

const clip = (text: string, max = 140) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const data = (to: TeamTarget["to"], id: string | null = null) => ({ kind: "team" as const, to, id });
const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const teamPush = {
  /** A client wrote in the client chat; the client's own words are not an internal note. */
  clientChat: (i: { clientId: string; client: string; preview: string }): TeamPush => ({
    title: `Bericht van ${i.client}`, body: clip(i.preview), collapseId: `team-cc-${i.clientId}`, threadId: "team-klantchat", data: data("klantchat", i.clientId),
  }),
  /** Team chat stays internal: the push names who and where, never the message. */
  teamChat: (i: { roomId: string; actor: string; direct: boolean }): TeamPush => ({
    title: i.direct ? `Bericht van ${i.actor}` : `${i.actor} noemde je in de teamchat`, body: "Open de teamchat om het te lezen.",
    collapseId: `team-room-${i.roomId}`, threadId: "team-chat", data: data("room", i.roomId),
  }),
  /** All of a client's remarks on one video are one notification with their number. */
  clientVideo: (i: { itemId: string; client: string; title: string; approved: boolean; comments: number }): TeamPush => ({
    title: i.approved ? `${i.client} heeft goedgekeurd` : `Feedback van ${i.client}`,
    body: i.approved || i.comments < 1 ? clip(i.title) : `${clip(i.title, 100)}: ${n(i.comments, "opmerking", "opmerkingen")}`,
    collapseId: `team-video-${i.itemId}`, threadId: "team-video", data: data("video", i.itemId),
  }),
  editAssigned: (i: { editId: string; client: string; title: string }): TeamPush => ({
    title: "Nieuwe edit voor jou", body: `${i.client}: ${clip(i.title, 100)}`, collapseId: `team-edit-${i.editId}`, threadId: "team-assigned", data: data("today"),
  }),
  /** A plain task shows its title. Tasks that come from remarks on a video show only the video and how many wait. */
  taskAssigned: (i: { taskId: string; title: string; video: { id: string; title: string; open: number } | null; silent?: boolean }): TeamPush =>
    i.video
      ? { title: "Feedback om te verwerken", body: `${clip(i.video.title, 100)}: ${n(Math.max(1, i.video.open), "opmerking", "opmerkingen")}`, collapseId: `team-fb-${i.video.id}`, threadId: "team-assigned", silent: !!i.silent, data: data("video", i.video.id) }
      : { title: "Nieuwe taak voor jou", body: clip(i.title), collapseId: `team-task-${i.taskId}`, threadId: "team-assigned", data: data("today") },
  internalReview: (i: { itemId: string; client: string; title: string }): TeamPush => ({
    title: "Video klaar voor interne controle", body: `${i.client}: ${clip(i.title, 100)}`, collapseId: `team-ir-${i.itemId}`, threadId: "team-video", data: data("video", i.itemId),
  }),
  request: (i: { count: number; name: string }): TeamPush => ({
    title: i.count === 1 ? "Nieuwe aanvraag" : `${i.count} nieuwe aanvragen`, body: i.count === 1 ? clip(i.name, 80) : "Bekijk ze bij Aanvragen.", collapseId: "team-requests", threadId: "team-requests", data: data("requests"),
  }),
  crewAssigned: (i: { momentId: string; client: string; title: string }): TeamPush => ({
    title: "Je staat op een draaidag", body: `${i.client}: ${clip(i.title, 100)}`, collapseId: `team-shoot-${i.momentId}`, threadId: "team-shoot", data: data("agenda"),
  }),
  shootChanged: (i: { momentId: string; client: string; when: string }): TeamPush => ({
    title: "Draaidag gewijzigd", body: `${i.client}${i.when ? `: ${i.when}` : ""}`, collapseId: `team-shoot-${i.momentId}`, threadId: "team-shoot", data: data("agenda"),
  }),
  shootReminder: (i: { momentId: string; client: string; when: string }): TeamPush => ({
    title: "Herinnering: draaidag", body: `${i.client}: ${i.when}`, collapseId: `team-remind-${i.momentId}`, threadId: "team-shoot", data: data("agenda"),
  }),
};

const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
/** "morgen om 09:00, Hilversum" or "maandag 4 jan om 09:00": when and where a shoot day is, next to today. */
export function shootWhen(i: { date: string | null; time: string | null; location: string | null; today: string }): string {
  if (!i.date) return "datum nog niet bekend";
  const d = new Date(`${i.date}T12:00:00Z`);
  const days = Math.round((d.getTime() - new Date(`${i.today}T12:00:00Z`).getTime()) / 86_400_000);
  const day = days === 0 ? "vandaag" : days === 1 ? "morgen" : `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return [`${day}${i.time ? ` om ${i.time.slice(0, 5)}` : ""}`, i.location?.trim()].filter(Boolean).join(", ");
}
