/** Position in a video as m:ss. */
export function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Day and month in Dutch, e.g. "3 nov". */
export function fmtDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const months = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  return `${d.getDate()} ${months[d.getMonth()] ?? ""}`;
}

/** Whole numbers up to 9.999, then 12,3K and 1,2 mln, as on the website. */
export function fmtCount(n: number | null): string {
  if (n == null) return "–";
  const abs = Math.abs(n);
  const one = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
  if (abs >= 1_000_000) return `${one(n / 1_000_000)} mln`;
  if (abs >= 10_000) return `${one(n / 1000)}K`;
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
