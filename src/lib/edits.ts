export type EditStatus = "assign" | "todo" | "editing" | "on_hold" | "delivered";
export const EDIT_STATUSES: EditStatus[] = ["assign", "todo", "editing", "on_hold", "delivered"];
export const EDIT_STATUS_LABEL: Record<EditStatus, string> = {
  assign: "Editor aanwijzen", todo: "To-do", editing: "Wordt gemonteerd", on_hold: "On hold", delivered: "Ingeleverd",
};
export type Edit = { id: string; client_id: string; title: string; editor_id: string | null; status: EditStatus; deadline: string | null; notes: string | null; video_item_id: string | null; drive_link?: string | null; shoot_date?: string | null; moment_id?: string | null; planned_date?: string | null; created_at: string };

/** One edit per non-empty pasted line. */
export const parseTitles = (text: string) => text.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);

/** Assigning an editor to an unassigned edit moves it to To-do (mirrors the database trigger). */
export function statusAfterAssign(current: EditStatus, editor: string | null): EditStatus {
  return editor && current === "assign" ? "todo" : current;
}

export type EditFilters = { client: string; editor: string; status: string; mine: boolean; showDelivered: boolean };
export function filterEdits(list: Edit[], f: EditFilters, me: string | null) {
  return list.filter((e) =>
    (f.client === "all" || e.client_id === f.client) &&
    (f.editor === "all" || (f.editor === "none" ? !e.editor_id : e.editor_id === f.editor)) &&
    (f.status === "all" || e.status === f.status) &&
    (!f.mine || (!!me && e.editor_id === me)) &&
    (f.showDelivered || f.status === "delivered" || e.status !== "delivered"));
}

export const progressLabel = (list: Edit[]) => `${list.filter((e) => e.status === "delivered").length} van ${list.length} ingeleverd`;

/** Edits that still have to reach CapCut, with where they are now. Derived from edits + their video, never stored. */
export type CapcutUpcoming = { edit: Edit; stage: string; videoId: string | null };
export function upcomingForCapcut(edits: Edit[], videos: { id: string; status: string; capcut?: boolean; source?: string | null }[]): CapcutUpcoming[] {
  const byId = new Map(videos.map((v) => [v.id, v]));
  const out: CapcutUpcoming[] = [];
  for (const edit of edits) {
    if (!edit.video_item_id) { if (edit.status !== "delivered") out.push({ edit, stage: EDIT_STATUS_LABEL[edit.status], videoId: null }); continue; }
    const v = byId.get(edit.video_item_id);
    // Only the montage round counts: once it is in CapCut (or further) it is on the normal list.
    if (!v || v.capcut || v.source === "capcut") continue;
    if (v.status === "internal_review") out.push({ edit, stage: "Interne controle", videoId: v.id });
    else if (v.status === "feedback") out.push({ edit, stage: "Feedback verwerken", videoId: v.id });
  }
  return out;
}

/**
 * Shoot days of one client, newest first. `rows` are the edits shown, `all` every edit of that client.
 * A day can only be closed once all of its edits are delivered (`ready`); HIBE closes it by hand
 * (`closedDates`). A closed day that gets an undelivered edit again reads as open.
 * With `keepOpen` a day that is not closed stays listed even when all its edits are filtered out.
 */
export type ShootDay<T> = { date: string | null; rows: T[]; total: number; delivered: number; ready: boolean; closed: boolean; momentId: string | null };
type DayEdit = { shoot_date?: string | null; moment_id?: string | null; status: string };
export function shootDays<T extends DayEdit>(rows: T[], all: T[] = rows, opts: { closedDates?: Set<string>; keepOpen?: boolean } = {}): ShootDay<T>[] {
  const m = new Map<string | null, T[]>();
  rows.forEach((r) => { const k = r.shoot_date ?? null; m.set(k, [...(m.get(k) ?? []), r]); });
  if (opts.keepOpen) all.forEach((e) => { if (e.shoot_date && !opts.closedDates?.has(e.shoot_date) && !m.has(e.shoot_date)) m.set(e.shoot_date, []); });
  return [...m.entries()].map(([date, rows]) => {
    const whole = all.filter((e) => (e.shoot_date ?? null) === date);
    const delivered = whole.filter((e) => e.status === "delivered").length;
    const ready = !!date && whole.length > 0 && delivered === whole.length;
    return { date, rows, total: whole.length, delivered, ready, closed: ready && !!opts.closedDates?.has(date!), momentId: whole.find((e) => e.moment_id)?.moment_id ?? null };
  }).sort((a, b) => (a.date === null ? 1 : b.date === null ? -1 : b.date.localeCompare(a.date)));
}

/** Days a new edit can be put on: the client's shoots from the agenda plus earlier shoot dates that only exist on edits. */
export type ShootDayOption = { value: string; date: string | null; momentId: string | null; title: string };
export function shootDayOptions(moments: { id: string; title: string; date: string | null }[], edits: { shoot_date?: string | null }[]): ShootDayOption[] {
  const out: ShootDayOption[] = moments.map((m) => ({ value: `m:${m.id}`, date: m.date, momentId: m.id, title: m.title }));
  const covered = new Set(moments.map((m) => m.date));
  const dates = [...new Set(edits.map((e) => e.shoot_date).filter((d): d is string => !!d && !covered.has(d)))];
  dates.forEach((d) => out.push({ value: `d:${d}`, date: d, momentId: null, title: "Eerdere draaidag" }));
  return out.sort((a, b) => (a.date === null ? 1 : b.date === null ? -1 : b.date.localeCompare(a.date)));
}
