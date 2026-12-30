export type OverviewPeriod = "7d" | "30d" | "month" | "prev_month";
export const OVERVIEW_PERIODS: { value: OverviewPeriod; label: string; against: string }[] = [
  { value: "7d", label: "7 dagen", against: "de 7 dagen ervoor" },
  { value: "30d", label: "30 dagen", against: "de 30 dagen ervoor" },
  { value: "month", label: "Deze maand", against: "dezelfde dagen vorige maand" },
  { value: "prev_month", label: "Vorige maand", against: "de maand ervoor" },
];
export type OverviewSort = "views" | "rising" | "falling";
export const OVERVIEW_SORTS: { value: OverviewSort; label: string }[] = [
  { value: "views", label: "Weergaven" },
  { value: "rising", label: "Stijgers" },
  { value: "falling", label: "Dalers" },
];

/** "+12,3%" or "−4%": one decimal below ten percent, whole numbers above. */
export function pct(n: number): string {
  const size = Math.abs(n) < 10 ? Math.round(Math.abs(n) * 10) / 10 : Math.round(Math.abs(n));
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${String(size).replace(".", ",")}%`;
}

type Line = { name: string; views: number | null; change: number | null };

/** The clients as listed: filtered on name, then by views, biggest riser or biggest faller. A client without the figure sorted on goes last. */
export function orderClients<T extends Line>(rows: T[], sort: OverviewSort, search: string): T[] {
  const words = search.trim().toLocaleLowerCase("nl-NL");
  const key = (r: T) => (sort === "views" ? r.views : r.change);
  const dir = sort === "falling" ? 1 : -1;
  return rows
    .filter((r) => !words || r.name.toLocaleLowerCase("nl-NL").includes(words))
    .sort((a, b) => {
      const x = key(a);
      const y = key(b);
      if (x === null || y === null) return x === y ? a.name.localeCompare(b.name, "nl") : x === null ? 1 : -1;
      return (x - y) * dir || a.name.localeCompare(b.name, "nl");
    });
}

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

/** "Bijgewerkt vandaag om 07:31", "… gisteren om 07:31" or "… op 28 dec om 07:31". */
export function updatedText(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "Nog niet bijgewerkt";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Nog niet bijgewerkt";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(d)) / 86_400_000);
  const day = days === 0 ? "vandaag" : days === 1 ? "gisteren" : `op ${d.getDate()} ${MONTHS[d.getMonth()] ?? ""}`;
  return `Bijgewerkt ${day} om ${time}`;
}
