import { STEP_SLUG, VideoKind, VideoStatus, kindFromParam } from "./videos";

/** One link in the Media Management menu. `count` names the key in the media counts. */
export type MediaNavItem = { title: string; url: string; also?: string[]; count?: string; soort?: VideoKind };

export const stepUrl = (s: VideoStatus) => `/hibe/videos/stap/${STEP_SLUG[s]}`;
export const feedbackUrl = (kind: VideoKind) => (kind === "capcut" ? `${stepUrl("feedback")}?soort=capcut` : stepUrl("feedback"));
/** Interne controle is split the same way: edits on the first tab, CapCut edits on the second. */
export const internalUrl = (kind: VideoKind) => (kind === "capcut" ? `${stepUrl("internal_review")}?soort=capcut` : stepUrl("internal_review"));
export const EDITS_URL = "/hibe/edits";

/** The menu in the order the work flows; pages that belong together share one item and switch with tabs on the page. */
export const MEDIA_NAV: MediaNavItem[] = [
  { title: "Overzicht", url: "/hibe/videos" },
  { title: "Edits", url: EDITS_URL },
  { title: "Interne controle", url: stepUrl("internal_review"), count: "internal_review" },
  { title: "CapCut", url: stepUrl("approved_internal"), count: "approved_internal" },
  { title: "Feedback verwerken", url: stepUrl("feedback"), count: "feedback" },
  { title: "Ter controle bij klant", url: stepUrl("client_review"), count: "client_review" },
  { title: "Goedgekeurd / Ingepland", url: stepUrl("approved_client"), also: [stepUrl("scheduled")], count: "approved_client" },
  { title: "Archief", url: stepUrl("archived") },
  { title: "Prullenbak", url: "/hibe/videos/stap/prullenbak" },
];
export const mediaLeaves = (): MediaNavItem[] => MEDIA_NAV;

/** A feedback link is only active for its own kind; Goedgekeurd / Ingepland covers both pages. */
export function isMediaActive(item: MediaNavItem, pathname: string, search = "") {
  const path = item.url.split("?")[0];
  if (path !== pathname && !(item.also ?? []).includes(pathname)) return false;
  return !item.soort || kindFromParam(new URLSearchParams(search).get("soort")) === item.soort;
}
