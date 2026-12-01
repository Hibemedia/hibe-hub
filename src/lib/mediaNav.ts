import { STEP_SLUG, VideoKind, VideoStatus, kindFromParam } from "./videos";

/** One link in the Media Management menu. `count` names the key in the media counts. */
export type MediaNavItem = { title: string; url: string; also?: string[]; count?: string; soort?: VideoKind };
export type MediaNavGroup = { title: string; children: MediaNavItem[] };
export type MediaNavEntry = MediaNavItem | MediaNavGroup;

export const stepUrl = (s: VideoStatus) => `/hibe/videos/stap/${STEP_SLUG[s]}`;
export const feedbackUrl = (kind: VideoKind) => (kind === "capcut" ? `${stepUrl("feedback")}?soort=capcut` : stepUrl("feedback"));
export const EDITS_URL = "/hibe/edits";

/** The menu in the order the work flows: production, internal check, feedback, client, planned, done. */
export const MEDIA_NAV: MediaNavEntry[] = [
  { title: "Overzicht", url: "/hibe/videos" },
  { title: "Productie & Edits", children: [
    { title: "Edits", url: EDITS_URL },
    { title: "CapCut edits", url: stepUrl("approved_internal"), count: "approved_internal" },
  ] },
  { title: "Interne controle", url: stepUrl("internal_review"), count: "internal_review" },
  { title: "Feedback verwerken", children: [
    { title: "Feedback: Edits", url: feedbackUrl("edit"), count: "feedback_edit", soort: "edit" },
    { title: "Feedback: CapCut", url: feedbackUrl("capcut"), count: "feedback_capcut", soort: "capcut" },
  ] },
  { title: "Ter controle bij klant", url: stepUrl("client_review"), count: "client_review" },
  { title: "Goedgekeurd / Ingepland", url: stepUrl("approved_client"), also: [stepUrl("scheduled")], count: "approved_client" },
  { title: "Archief", url: stepUrl("archived") },
];
/** Sits apart at the bottom of the menu. */
export const MEDIA_TRASH: MediaNavItem = { title: "Prullenbak", url: "/hibe/videos/stap/prullenbak" };

export const isGroup = (e: MediaNavEntry): e is MediaNavGroup => "children" in e;
export const mediaLeaves = (): MediaNavItem[] => [...MEDIA_NAV.flatMap((e) => (isGroup(e) ? e.children : [e])), MEDIA_TRASH];

/** A feedback link is only active for its own kind; Goedgekeurd / Ingepland covers both pages. */
export function isMediaActive(item: MediaNavItem, pathname: string, search = "") {
  const path = item.url.split("?")[0];
  if (path !== pathname && !(item.also ?? []).includes(pathname)) return false;
  return !item.soort || kindFromParam(new URLSearchParams(search).get("soort")) === item.soort;
}
