import { WORKFLOW } from "./workflow";
export type VideoStatus = "internal_review" | "feedback" | "approved_internal" | "ready_for_client" | "client_review" | "approved_client" | "scheduled" | "archived";

/** Board order. */
export const VIDEO_STATUSES: VideoStatus[] = ["internal_review", "feedback", "approved_internal", "ready_for_client", "client_review", "approved_client", "scheduled", "archived"];
export const VIDEO_STATUS_LABEL: Record<VideoStatus, string> = Object.fromEntries(Object.entries(WORKFLOW).map(([key, value]) => [key, value.label])) as Record<VideoStatus, string>;
/** Statuses a client can see (from "Ter controle bij klant" onward). */
export const CLIENT_VISIBLE: VideoStatus[] = ["client_review", "approved_client", "scheduled", "archived"];
export const isClientVisible = (s: VideoStatus) => CLIENT_VISIBLE.includes(s);
/** The client asked for changes and HIBE is still working on them: the client keeps seeing the video, but only the version they reviewed, and cannot approve. */
type ClientView = { status: VideoStatus; current_version: number; client_feedback_version?: number | null };
export const clientWaiting = (i: ClientView) => !isClientVisible(i.status) && i.client_feedback_version != null;
export const clientSees = (i: ClientView) => isClientVisible(i.status) || i.client_feedback_version != null;
/** Newest version the client may watch: never a version HIBE has not sent back yet. */
export const clientVersion = (i: ClientView) => (clientWaiting(i) ? Math.min(i.current_version, i.client_feedback_version!) : i.current_version);
export const CLIENT_WAITING_LABEL = "Feedback wordt verwerkt";

/** Feedback needs a saved recipient, including when moving several videos at once. A video that is already with the client can always be put back, editor or not. */
export function missingFeedbackEditors<T extends { editor_id: string | null; status?: VideoStatus; capcut?: boolean | null; capcut_editor_id?: string | null; capcut_uploader?: string | null; source?: string | null; uploader?: string | null }>(items: T[]) {
  return items.filter((item) => !feedbackEditorFor(item) && item.status !== "client_review");
}

/** Same subtitle recipient as video_feedback_tasks: saved CapCut person, latest ready CapCut uploader, then montage editor. */
export function feedbackEditorFor(item: { editor_id: string | null; capcut?: boolean | null; capcut_editor_id?: string | null; capcut_uploader?: string | null; source?: string | null; uploader?: string | null }, versions: { source: string | null; version: number; uploaded_by?: string | null }[] = []): string | null {
  const capcutVersion = versions.filter(v => v.source === "capcut").sort((a, b) => b.version - a.version)[0];
  if (videoKind(item) === "capcut" || capcutVersion) {
    return item.capcut_editor_id ?? capcutVersion?.uploaded_by ?? item.capcut_uploader ?? (item.source === "capcut" ? item.uploader : null) ?? item.editor_id;
  }
  return item.editor_id;
}

/** Where a version came from: a normal upload, or the final that was finished in CapCut. */
export type VersionSource = "upload" | "capcut";
export const VERSION_SOURCE_LABEL: Record<VersionSource, string> = { upload: "Montage", capcut: "CapCut-final" };
/** Only "capcut" is a CapCut final; anything missing or unknown reads as a normal upload. */
export const versionSource = (s: string | null | undefined): VersionSource => (s === "capcut" ? "capcut" : "upload");
/** Shown to the client next to the CapCut final so they know what they are looking at. */

/** Who finished the video in CapCut: the saved pick, else whoever uploaded the CapCut final. */
export function capcutEditorOf(i: { capcut_editor_id: string | null; source: string | null; uploader: string | null }): string | null {
  return i.capcut_editor_id ?? (versionSource(i.source) === "capcut" ? i.uploader : null);
}

/** Which round a video is in: the main montage ("edit") or the CapCut finish ("capcut"). Once a CapCut final exists, later versions stay CapCut work. */
export type VideoKind = "edit" | "capcut";
export const VIDEO_KIND_LABEL: Record<VideoKind, string> = { edit: "Edit", capcut: "CapCut edit" };
export const videoKind = (i: { capcut?: boolean | null; source?: string | null }): VideoKind => (i.capcut || versionSource(i.source) === "capcut" ? "capcut" : "edit");
/** What a comment is about: decides who gets the task — the editor ("edit") or the CapCut person ("subtitle"). */
export type FeedbackKind = "edit" | "subtitle";
export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = { edit: "Edit", subtitle: "Ondertiteling" };
/** A comment without a kind follows the round the video is in (same fallback as video_feedback_tasks in the database). */
export const feedbackKindOf = (c: { kind?: string | null }, video: VideoKind): FeedbackKind => (c.kind === "edit" || c.kind === "subtitle" ? c.kind : video === "capcut" ? "subtitle" : "edit");
export const kindFromParam = (p: string | null | undefined): VideoKind => (p === "capcut" ? "capcut" : "edit");

/** Archive status is client-visible even when archiving also stamps archived_at. */
export function clientArchive<T extends { client_id: string; status: VideoStatus; current_version: number; trashed_at?: string | null }>(items: T[], clientId: string | null) {
  return items.filter((item) => item.client_id === clientId && item.status === "archived" && item.current_version > 0 && !item.trashed_at);
}

/** Number of videos waiting in "Mag naar klant" that triggers the notice. */
export const READY_THRESHOLD = 3;
export function clientsReadyToSend<T extends { client_id: string; status: VideoStatus }>(items: T[], threshold = READY_THRESHOLD) {
  const counts = new Map<string, number>();
  for (const i of items) if (i.status === "ready_for_client") counts.set(i.client_id, (counts.get(i.client_id) ?? 0) + 1);
  return [...counts].filter(([, n]) => n >= threshold).map(([client_id, count]) => ({ client_id, count }));
}

/** Where HIBE's "Goedkeuren" / "Feedback geven" buttons move a video. */
/** A CapCut edit that passes the internal check is finished and goes to the client; a montage goes on to CapCut. */
export const internalApproveTarget = (kind: VideoKind): VideoStatus => (kind === "capcut" ? "client_review" : "approved_internal");

/** Only selected active videos waiting for client approval belong in this batch. */
export function clientApprovalBatch<T extends { id: string; status: VideoStatus; trashed_at?: string | null; archived_at?: string | null }>(items: T[], selected: ReadonlySet<string>) {
  return items.filter(i => selected.has(i.id) && i.status === "client_review" && !i.trashed_at && !i.archived_at);
}

export function hibeNext(status: VideoStatus, action: "approve" | "feedback", kind: VideoKind = "edit"): VideoStatus | null {
  if (action === "feedback") return status === "archived" ? null : "feedback";
  // Feedback is processed by a new upload, never by approving the unchanged version.
  if (status === "feedback") return null;
  if (status === "internal_review") return internalApproveTarget(kind);
  const map: Partial<Record<VideoStatus, VideoStatus>> = {
    approved_internal: "client_review",
    ready_for_client: "client_review", client_review: "approved_client", approved_client: "scheduled",
  };
  return map[status] ?? null;
}

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0"), ss = String(r).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const DAY_MS = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** When feedback was placed: "vandaag 12:50", "gisteren 12:50", "17 nov 12:50", "13 nov 2025 08:42". */
export function fmtStamp(iso: string | null | undefined, now: Date = new Date()) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY_MS);
  if (days === 0) return `vandaag ${time}`;
  if (days === 1) return `gisteren ${time}`;
  const date = d.toLocaleDateString("nl-NL", d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  return `${date} ${time}`;
}

export function fmtSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  const u = ["B", "KB", "MB", "GB"]; let v = bytes, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i >= 2 ? 1 : 0)} ${u[i]}`;
}

/* ---------- Phases (who is at turn) ---------- */
export type VideoPhase = "internal" | "client" | "plan" | "done";
export const PHASES: VideoPhase[] = ["internal", "client", "plan", "done"];
export const PHASE_LABEL: Record<VideoPhase, string> = { internal: "Interne review", client: "Bij klant", plan: "Inplannen", done: "Klaar" };
export const PHASE_STATUSES: Record<VideoPhase, VideoStatus[]> = {
  internal: ["internal_review", "feedback", "approved_internal"],
  client: ["ready_for_client", "client_review"],
  plan: ["approved_client"],
  done: ["scheduled", "archived"],
};
export const phaseOf = (s: VideoStatus): VideoPhase => PHASES.find((p) => PHASE_STATUSES[p].includes(s))!;

export type VideoTab = "mine" | VideoPhase;
export const TABS: VideoTab[] = ["mine", "internal", "client", "plan", "done"];
export const TAB_LABEL: Record<VideoTab, string> = { mine: "Voor mij", ...PHASE_LABEL };

/** "Voor mij": my uploads waiting in Feedback verwerken, plus everything in Interne controle. */
export function isForMe(i: { status: VideoStatus; uploader: string | null }, me: string | null) {
  return i.status === "internal_review" || (i.status === "feedback" && !!me && i.uploader === me);
}
export function inTab(i: { status: VideoStatus; uploader: string | null }, tab: VideoTab, me: string | null) {
  return tab === "mine" ? isForMe(i, me) : phaseOf(i.status) === tab;
}
/** Dashboard ?status= links open the matching tab. */
export const tabForStatus = (s: VideoStatus): VideoTab => (s === "internal_review" ? "mine" : phaseOf(s));

/** Age in this status: neutral, orange after 3 days, red after 7 days. */
export function ageTone(changedAt: string, now = Date.now()): "ok" | "warn" | "late" {
  const d = (now - new Date(changedAt).getTime()) / 86400000;
  return d >= 7 ? "late" : d >= 3 ? "warn" : "ok";
}
export function fmtAge(changedAt: string, now = Date.now()) {
  const h = Math.max(0, Math.floor((now - new Date(changedAt).getTime()) / 3600000));
  if (h < 1) return "zojuist";
  if (h < 24) return `${h} uur`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "dag" : "dagen"}`;
}

/** The one logical next step per status on the overview row. */
export type RowAction = "review" | "new_version" | "ready" | "remind" | "schedule" | null;
export const ROW_ACTION: Record<VideoStatus, RowAction> = {
  internal_review: "review", feedback: "new_version", approved_internal: "ready",
  ready_for_client: null, client_review: "remind", approved_client: "schedule", scheduled: null, archived: null,
};
export const ROW_ACTION_LABEL: Record<Exclude<RowAction, null>, string> = {
  review: "Beoordeel", new_version: "Upload nieuwe versie", ready: "Upload final", remind: "Herinner klant", schedule: "Markeer als ingepland",
};

/** Short WhatsApp message with the link to the client's start screen. */
export const whatsappText = (clientName: string, count: number, url: string) =>
  `Hoi ${clientName}! Er ${count === 1 ? "staat 1 nieuwe video" : `staan ${count} nieuwe video's`} voor je klaar om te beoordelen: ${url}`;

/** Stable colour slot (1–6) for a client without a logo. */
export function clientColorSlot(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

/* ---------- Media Management steps ---------- */
export const STEPS: VideoStatus[] = ["internal_review", "feedback", "approved_internal", "client_review", "approved_client", "scheduled"]; // ready_for_client is retired: CapCut finals go straight to the client
export const stepNo = (s: VideoStatus) => STEPS.indexOf(s) + 1; // 0 for archived
export const STEP_SLUG: Record<VideoStatus, string> = {
  internal_review: "interne-controle", feedback: "feedback-verwerken", approved_internal: "capcut", ready_for_client: "mag-naar-klant",
  client_review: "ter-controle-bij-klant", approved_client: "goedgekeurd-klant", scheduled: "ingepland", archived: "archief",
};
export const statusFromSlug = (slug?: string) => (Object.keys(STEP_SLUG) as VideoStatus[]).find((s) => STEP_SLUG[s] === slug) ?? (slug === "goedgekeurd-intern" ? "approved_internal" : null);
export const STEP_HINT: Record<VideoStatus, string> = {
  internal_review: "Klaar met monteren? Upload je video hier.",
  feedback: "Bekijk de feedback, maak een nieuwe versie en upload die bij de video. Is de video al bij de klant geweest, dan gaat de nieuwe versie direct terug naar Ter controle bij klant. Anders gaat een verwerkte edit door naar CapCut en een verwerkte CapCut edit terug naar Interne controle.",
  approved_internal: "Intern goedgekeurd. Download de video, voeg in CapCut de ondertiteling toe en upload de CapCut-versie: die komt als CapCut edit in Interne controle en gaat na goedkeuring naar Ter controle bij klant.",
  ready_for_client: "Klaar om te versturen. Bij 3 video's per klant kan het setje naar de klant.",
  client_review: "Verstuurd naar de klant, wacht op reactie.",
  approved_client: "Goedgekeurd door de klant. Moet nog worden ingepland.",
  scheduled: "Ingepland. Wordt periodiek naar het archief verplaatst.",
  archived: "Afgeronde video's.",
};
export const STEP_ACTION: Partial<Record<VideoStatus, { label: string; kind: "review" | "new_version" | "move" | "remind"; to?: VideoStatus }>> = {
  internal_review: { label: "Beoordeel", kind: "review" },
  feedback: { label: "Upload nieuwe versie", kind: "new_version" },
  approved_internal: { label: "Upload final", kind: "new_version" },
  client_review: { label: "Herinner klant", kind: "remind" },
  approved_client: { label: "Markeer als ingepland", kind: "move", to: "scheduled" },
};
/** Worst age in a set: used to colour the step counters. */
export function worstTone(dates: string[], now = Date.now()) {
  const t = dates.map((d) => ageTone(d, now));
  return t.includes("late") ? "late" : t.includes("warn") ? "warn" : "ok";
}
