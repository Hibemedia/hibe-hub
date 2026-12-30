/** "nu", "5 min", "2 u", "3 d", "2 w": how long ago, short enough for the end of a line. */
export function ago(iso: string, now: Date = new Date()): string {
  const min = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (!Number.isFinite(min)) return "";
  if (min < 1) return "nu";
  if (min < 60) return `${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} u`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d`;
  return `${Math.floor(days / 7)} w`;
}

export type NoteGroup = "Nieuw" | "Vandaag" | "Deze week" | "Eerder";
const ORDER: NoteGroup[] = ["Nieuw", "Vandaag", "Deze week", "Eerder"];

/** Unread first as "Nieuw"; what was read by day: today, the last seven days, and everything before. */
export function groupNotes<T extends { at: string; read: boolean }>(items: T[], now: Date = new Date()): { key: NoteGroup; title: NoteGroup; data: T[] }[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const of = (n: T): NoteGroup => {
    if (!n.read) return "Nieuw";
    const t = new Date(n.at).getTime();
    return t >= midnight ? "Vandaag" : t >= midnight - 6 * 86_400_000 ? "Deze week" : "Eerder";
  };
  return ORDER.map((key) => ({ key, title: key, data: items.filter((n) => of(n) === key) })).filter((s) => s.data.length > 0);
}

/** The line cut around the name shown bold; the whole line when the name is not in it. */
export function boldParts(text: string, bold: string | null): { before: string; bold: string; after: string } {
  const at = bold ? text.indexOf(bold) : -1;
  if (!bold || at < 0) return { before: text, bold: "", after: "" };
  return { before: text.slice(0, at), bold, after: text.slice(at + bold.length) };
}

export const QUICK: Record<string, string> = { view: "Bekijk", reply: "Antwoord", assign: "Wijs toe" };

export type TeamFilter = "all" | "clients" | "team" | "work";
export const TEAM_FILTERS: { value: TeamFilter; label: string }[] = [
  { value: "all", label: "Alles" },
  { value: "clients", label: "Klanten" },
  { value: "team", label: "Team" },
  { value: "work", label: "Mijn werk" },
];
