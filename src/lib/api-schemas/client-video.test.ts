import { describe, expect, it } from "vitest";

import { approvable, clientState, clientVersionNo, downloadName } from "./client-video";

const row = (status: string, current_version = 2, client_feedback_version: number | null = null) => ({ status, current_version, client_feedback_version });

describe("what a client sees of a video in the phone app", () => {
  it("shows a video only from 'Ter controle bij klant' onward", () => {
    expect(clientState(row("internal_review"))).toBeNull();
    expect(clientState(row("approved_internal"))).toBeNull();
    expect(clientState(row("client_review"))).toBe("review");
    expect(clientState(row("approved_client"))).toBe("approved");
    expect(clientState(row("scheduled"))).toBe("approved");
  });
  it("keeps a video visible as waiting while HIBE processes the client's feedback", () => {
    expect(clientState(row("feedback", 3, 2))).toBe("waiting");
    expect(clientState(row("feedback", 3, null))).toBeNull();
  });
  it("never offers a version HIBE has not sent back yet", () => {
    expect(clientVersionNo(row("feedback", 3, 2))).toBe(2);
    expect(clientVersionNo(row("client_review", 3, 2))).toBe(3);
  });
});

describe("approving several videos at once in the phone app", () => {
  const item = (id: string, status: string, extra: Partial<{ archived_at: string | null; trashed_at: string | null; current_version: number }> = {}) => ({
    id, status, current_version: 1, client_feedback_version: null, archived_at: null, trashed_at: null, ...extra,
  });
  it("approves only chosen videos that wait for the client's review", () => {
    const rows = [item("a", "client_review"), item("b", "approved_client"), item("c", "feedback"), item("d", "client_review")];
    expect(approvable(rows, ["a", "b", "c"])).toEqual(["a"]);
  });
  it("skips videos in the trash or archive, and videos that are not the client's own", () => {
    const rows = [item("a", "client_review", { trashed_at: "2026-01-01" }), item("b", "client_review", { archived_at: "2026-01-01" }), item("c", "client_review")];
    expect(approvable(rows, ["a", "b", "c", "someone-elses"])).toEqual(["c"]);
  });
  it("approves a video once, however often it was chosen", () => {
    expect(approvable([item("a", "client_review")], ["a", "a"])).toEqual(["a"]);
  });
});

describe("the name of a downloaded video", () => {
  it("uses the title the client knows, not the internal file name", () => {
    expect(downloadName("Tulpen: de oogst!", "tulp_v3_capcut-final.MOV")).toBe("Tulpen de oogst.mov");
    expect(downloadName("///", null)).toBe("video.mp4");
  });
});
