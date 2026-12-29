import type { ListClientMomentsOutput } from "./api.gen";

export type Moment = ListClientMomentsOutput["moments"][number];

// The list's last answer, so opening a moment shows it at once instead of asking again.
let known: Moment[] = [];

export function rememberMoments(moments: Moment[]): void {
  known = moments;
}
export function rememberMoment(moment: Moment): void {
  known = [moment, ...known.filter((m) => m.id !== moment.id)];
}
export function knownMoment(id: string): Moment | null {
  return known.find((m) => m.id === id) ?? null;
}
