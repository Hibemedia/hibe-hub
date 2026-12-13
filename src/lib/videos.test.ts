// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { clientSees, clientWaiting, clientVersion, clientApprovalBatch } from "./videos";
import { VIDEO_STATUSES, VIDEO_STATUS_LABEL, clientsReadyToSend, isClientVisible, hibeNext, fmtTime, fmtStamp, clientArchive, missingFeedbackEditors, capcutEditorOf } from "./videos";

describe("feedback recipient", () => {
  it("requires a selected editor for each video returned, not its uploader", () => {
    const assigned = { id: "assigned", editor_id: "robin", uploader: "jeroen" };
    const unassigned = { id: "unassigned", editor_id: null, uploader: "robin" };
    expect(missingFeedbackEditors([assigned])).toEqual([]);
    expect(missingFeedbackEditors([assigned, unassigned])).toEqual([unassigned]);
  });
  it("lets a video that is with the client go back to feedback without an editor", () => {
    const atClient = { id: "c", editor_id: null, status: "client_review" as const };
    const internal = { id: "i", editor_id: null, status: "internal_review" as const };
    expect(missingFeedbackEditors([atClient, internal])).toEqual([internal]);
  });
});

describe("client video archive", () => {
  const archived = { client_id: "own", status: "archived" as const, current_version: 2, archived_at: "2026-11-13T09:00:00Z" };
  it("keeps a video in the client's archive when archiving stamps a date", () => {
    expect(clientArchive([archived], "own")).toEqual([archived]);
  });
  it("only includes the client's own videos", () => {
    expect(clientArchive([archived], "other")).toEqual([]);
  });
  it("excludes active and unfinished uploads", () => {
    expect(clientArchive([{ ...archived, status: "scheduled" }, { ...archived, current_version: 0 }], "own")).toEqual([]);
  });
});

describe("videos", () => {
  it("batch approval includes only checked videos waiting for the client, never trash or other steps", () => {
    const items = [
      { id: "a", status: "client_review" as const },
      { id: "b", status: "client_review" as const },
      { id: "unchecked", status: "client_review" as const },
      { id: "trash", status: "client_review" as const, trashed_at: "2026-12-01" },
      { id: "internal", status: "internal_review" as const },
    ];
    const batch = clientApprovalBatch(items, new Set(["a", "b", "trash", "internal"]));
    expect(batch.map(i => i.id)).toEqual(["a", "b"]);
    expect(batch.map(i => hibeNext(i.status, "approve"))).toEqual(["approved_client", "approved_client"]);
  });
  it("statuses are in the agreed board order", () => {
    expect(VIDEO_STATUSES.map((s) => VIDEO_STATUS_LABEL[s])).toEqual([
      "Interne controle", "Feedback verwerken", "CapCut", "Mag naar klant",
      "Ter controle bij klant", "Goedgekeurd (klant)", "Ingepland", "Archief",
    ]);
  });
  it("client sees nothing before 'Ter controle bij klant'", () => {
    expect(isClientVisible("ready_for_client")).toBe(false);
    expect(isClientVisible("internal_review")).toBe(false);
    expect(isClientVisible("client_review")).toBe(true);
    expect(isClientVisible("archived")).toBe(true);
  });
  it("notice appears at 3 ready videos for one client, not at 2", () => {
    const r = (c: string) => ({ client_id: c, status: "ready_for_client" as const });
    expect(clientsReadyToSend([r("a"), r("a"), r("b")])).toEqual([]);
    expect(clientsReadyToSend([r("a"), r("a"), r("a"), r("b")])).toEqual([{ client_id: "a", count: 3 }]);
  });
  it("other statuses don't count toward the notice", () => {
    expect(clientsReadyToSend([{ client_id: "a", status: "client_review" }, { client_id: "a", status: "ready_for_client" }, { client_id: "a", status: "ready_for_client" }])).toEqual([]);
  });
  it("HIBE approve from internal check goes to Goedgekeurd (intern)", () => expect(hibeNext("internal_review", "approve")).toBe("approved_internal"));
  it("feedback always goes to Feedback verwerken", () => expect(hibeNext("client_review", "feedback")).toBe("feedback"));
  it("HIBE approval on behalf of the client goes to Approved for both edit types", () => {
    expect(hibeNext("client_review", "approve", "edit")).toBe("approved_client");
    expect(hibeNext("client_review", "approve", "capcut")).toBe("approved_client");
  });
  it("formats timecodes", () => { expect(fmtTime(65.7)).toBe("1:05"); expect(fmtTime(3725)).toBe("1:02:05"); });
});

import { phaseOf, inTab, tabForStatus, ageTone, ROW_ACTION, clientColorSlot } from "./videos";
describe("video phases", () => {
  it("groups statuses by who is at turn", () => {
    expect(phaseOf("approved_internal")).toBe("internal");
    expect(phaseOf("ready_for_client")).toBe("client");
    expect(phaseOf("approved_client")).toBe("plan");
    expect(phaseOf("archived")).toBe("done");
  });
  it("Voor mij = all Interne controle + my own Feedback verwerken", () => {
    expect(inTab({ status: "internal_review", uploader: "x" }, "mine", "me")).toBe(true);
    expect(inTab({ status: "feedback", uploader: "me" }, "mine", "me")).toBe(true);
    expect(inTab({ status: "feedback", uploader: "x" }, "mine", "me")).toBe(false);
    expect(inTab({ status: "approved_internal", uploader: "me" }, "mine", "me")).toBe(false);
  });
  it("dashboard counters open the right tab", () => {
    expect(tabForStatus("internal_review")).toBe("mine");
    expect(tabForStatus("client_review")).toBe("client");
    expect(tabForStatus("feedback")).toBe("internal");
  });
  it("age turns orange after 3 days and red after 7", () => {
    const now = Date.parse("2026-11-11T12:00:00Z");
    expect(ageTone("2026-11-09T12:00:00Z", now)).toBe("ok");
    expect(ageTone("2026-11-08T12:00:00Z", now)).toBe("warn");
    expect(ageTone("2026-11-04T12:00:00Z", now)).toBe("late");
  });
  it("Mag naar klant has no per-video button", () => {
    expect(ROW_ACTION.ready_for_client).toBeNull();
    expect(ROW_ACTION.approved_client).toBe("schedule");
  });
  it("client colour is stable", () => { expect(clientColorSlot("abc")).toBe(clientColorSlot("abc")); });
});

import { STEPS, stepNo, statusFromSlug, STEP_ACTION, worstTone } from "./videos";
describe("media management steps", () => {
  it("has six numbered steps", () => { expect(STEPS.length).toBe(6); expect(stepNo("internal_review")).toBe(1); expect(stepNo("scheduled")).toBe(6); expect(stepNo("archived")).toBe(0); });
  it("slugs round-trip", () => { expect(statusFromSlug("mag-naar-klant")).toBe("ready_for_client"); expect(statusFromSlug("x")).toBeNull(); });
  it("CapCut step asks for a final upload", () => { expect(STEP_ACTION.approved_internal?.kind).toBe("new_version"); expect(STEP_ACTION.ready_for_client).toBeUndefined(); });
  it("counter tone takes the oldest video", () => {
    const now = Date.parse("2026-11-11T12:00:00Z");
    expect(worstTone(["2026-11-11T00:00:00Z", "2026-11-03T00:00:00Z"], now)).toBe("late");
    expect(worstTone([], now)).toBe("ok");
  });
});

describe("CapCut final skips Mag naar klant", () => {
  it("no Mag naar klant step", () => expect(STEPS.includes("ready_for_client")).toBe(false));
  it("approve from CapCut goes to client", () => expect(hibeNext("approved_internal", "approve")).toBe("client_review"));
});

describe("feedback date and time", () => {
  const now = new Date("2026-11-18T11:56:00");
  it("shows the time the feedback was placed", () => {
    expect(fmtStamp("2026-11-17T12:50:09", now)).toBe("gisteren 12:50");
    expect(fmtStamp("2026-11-13T08:42:57", now)).toBe("13 nov 08:42");
  });
  it("same day reads vandaag, other years keep the year", () => {
    expect(fmtStamp("2026-11-18T11:52:07", now)).toBe("vandaag 11:52");
    expect(fmtStamp("2025-11-13T08:42:57", now)).toBe("13 nov 2025 08:42");
  });
  it("missing or broken dates stay empty", () => {
    expect(fmtStamp(null, now)).toBe("");
    expect(fmtStamp("niet een datum", now)).toBe("");
  });
});

describe("who did the CapCut", () => {
  const item = (over: Partial<{ capcut_editor_id: string | null; source: string | null; uploader: string | null }>) =>
    ({ capcut_editor_id: null, source: null, uploader: null, ...over });
  it("uses the saved pick when there is one", () => {
    expect(capcutEditorOf(item({ capcut_editor_id: "tom", source: "capcut", uploader: "bram" }))).toBe("tom");
  });
  it("falls back to whoever uploaded the CapCut final", () => {
    expect(capcutEditorOf(item({ source: "capcut", uploader: "bram" }))).toBe("bram");
  });
  it("a plain montage upload names nobody", () => {
    expect(capcutEditorOf(item({ source: "upload", uploader: "merlijn" }))).toBeNull();
    expect(capcutEditorOf(item({ uploader: "merlijn" }))).toBeNull();
  });
});

import { videoKind, kindFromParam, internalApproveTarget } from "./videos";
import { MEDIA_NAV, isMediaActive, feedbackUrl, internalUrl, stepUrl } from "./mediaNav";

describe("edit or CapCut edit", () => {
  it("is a CapCut edit once a CapCut final exists, also after a later re-upload", () => {
    expect(videoKind({ source: "upload", capcut: false })).toBe("edit");
    expect(videoKind({ source: "capcut" })).toBe("capcut");
    expect(videoKind({ source: "upload", capcut: true })).toBe("capcut");
    expect(videoKind({ source: null })).toBe("edit");
  });
  it("splits feedback so each group sees only its own", () => {
    const items = [{ id: "a", source: "upload", capcut: false }, { id: "b", source: "capcut", capcut: true }];
    expect(items.filter((i) => videoKind(i) === kindFromParam(null)).map((i) => i.id)).toEqual(["a"]);
    expect(items.filter((i) => videoKind(i) === kindFromParam("capcut")).map((i) => i.id)).toEqual(["b"]);
  });
});

describe("CapCut edit gets an internal check before the client", () => {
  it("approving a CapCut edit sends it to the client, a montage goes to CapCut", () => {
    expect(internalApproveTarget("capcut")).toBe("client_review");
    expect(internalApproveTarget("edit")).toBe("approved_internal");
    expect(hibeNext("internal_review", "approve", "capcut")).toBe("client_review");
    expect(hibeNext("internal_review", "feedback", "capcut")).toBe("feedback");
  });
});

describe("feedback waits for a replacement upload", () => {
  it("keeps edit feedback in Feedback verwerken instead of approving it into CapCut", () => {
    expect(hibeNext("internal_review", "feedback", "edit")).toBe("feedback");
    expect(hibeNext("feedback", "approve", "edit")).toBeNull();
    expect(STEP_ACTION.feedback?.kind).toBe("new_version");
  });
  it("also prevents an unchanged CapCut version from bypassing feedback", () => {
    expect(hibeNext("feedback", "approve", "capcut")).toBeNull();
  });
});

describe("Media menu order", () => {
  it("is one flat list in workflow order, with Prullenbak last", () => {
    expect(MEDIA_NAV.map((e) => e.title)).toEqual(["Overzicht", "Edits", "Interne controle", "CapCut", "Feedback verwerken", "Ter controle bij klant", "Goedgekeurd / Ingepland", "Archief", "Prullenbak"]);
  });
  it("one item covers both pages of a pair, whichever tab is open", () => {
    const active = (path: string, search = "") => MEDIA_NAV.filter((l) => isMediaActive(l, path, search)).map((l) => l.title);
    expect(active("/hibe/edits")).toEqual(["Edits"]);
    expect(active(stepUrl("approved_internal"))).toEqual(["CapCut"]);
    expect(active(stepUrl("feedback"))).toEqual(["Feedback verwerken"]);
    expect(active(stepUrl("feedback"), "?soort=capcut")).toEqual(["Feedback verwerken"]);
    expect(feedbackUrl("capcut")).toContain("soort=capcut");
    expect(active(internalUrl("capcut").split("?")[0], "?soort=capcut")).toEqual(["Interne controle"]);
    expect(internalUrl("edit")).toBe(stepUrl("internal_review"));
    expect(active(stepUrl("scheduled"))).toEqual(["Goedgekeurd / Ingepland"]);
  });
});

describe("client keeps seeing a video while their feedback is processed", () => {
  const asked = { status: "feedback" as const, current_version: 3, client_feedback_version: 2 };
  it("stays visible, on the version they reviewed, until it is back with them", () => {
    expect(clientSees(asked)).toBe(true);
    expect(clientWaiting(asked)).toBe(true);
    expect(clientVersion(asked)).toBe(2);
    expect(clientWaiting({ ...asked, status: "internal_review" })).toBe(true);
    const back = { status: "client_review" as const, current_version: 3, client_feedback_version: null };
    expect(clientWaiting(back)).toBe(false);
    expect(clientVersion(back)).toBe(3);
  });
  it("hides a video the client never asked changes on", () => {
    expect(clientSees({ status: "feedback", current_version: 1, client_feedback_version: null })).toBe(false);
  });
});

import { feedbackEditorFor } from "./videos";
describe("return CapCut feedback", () => {
  const video = { editor_id: null, capcut: true, capcut_editor_id: "capcutter", status: "internal_review" as const };
  it("allows returning a CapCut edit without a montage editor", () => {
    expect(missingFeedbackEditors([video])).toEqual([]);
    expect(feedbackEditorFor(video)).toBe("capcutter");
    expect(hibeNext(video.status, "feedback", "capcut")).toBe("feedback");
  });
  it("prefers the chosen CapCut person over the montage editor and uploader", () => {
    expect(feedbackEditorFor({ ...video, editor_id: "montage" }, [{ source: "capcut", version: 1, uploaded_by: "uploader" }])).toBe("capcutter");
  });
  it("uses the latest CapCut uploader, even after a normal re-upload", () => {
    expect(feedbackEditorFor({ editor_id: "montage" }, [{ source: "capcut", version: 1, uploaded_by: "old" }, { source: "capcut", version: 2, uploaded_by: "capcutter" }, { source: "upload", version: 3, uploaded_by: "other" }])).toBe("capcutter");
    expect(missingFeedbackEditors([{ ...video, capcut_editor_id: null, capcut_uploader: "capcutter", source: "upload" }])).toEqual([]);
  });
  it("falls back to the montage editor and blocks when nobody is responsible", () => {
    expect(feedbackEditorFor({ ...video, capcut_editor_id: null, editor_id: "montage" })).toBe("montage");
    expect(missingFeedbackEditors([{ ...video, capcut_editor_id: null }])).toHaveLength(1);
    expect(feedbackEditorFor({ editor_id: "montage", capcut_editor_id: "capcutter" })).toBe("montage");
  });
});
