import { describe, expect, it } from "vitest";

import { bundleNotes, chatNote, clientNote, feedbackCounts, hibeNote, type RawNote } from "./notifications";

const raw = (over: Partial<RawNote>): RawNote => ({
  id: "n:1", bundle: null, count: 1, say: () => "x", bold: null, detail: null, at: "2026-12-30T10:00:00.000Z", read: false,
  avatar: null, logo: null, videoId: null, scope: "clients", to: "none", targetId: null, seconds: null, action: null, editId: null, ...over,
});

describe("bundleNotes", () => {
  it("folds the same person's comments on one video into one line", () => {
    const say = hibeNote("client_feedback", { client: "Apollo", person: "Nancy Faas", subject: "Apollo zittend" }).say;
    const rows = bundleNotes([
      raw({ id: "n:1", bundle: "fb", say, count: 3, at: "2026-12-30T10:00:00.000Z", seconds: 12 }),
      raw({ id: "n:2", bundle: "fb", say, count: 1, at: "2026-12-30T09:00:00.000Z", seconds: 4 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.text).toBe("Nancy Faas plaatste 4 opmerkingen op Apollo zittend");
    expect(rows[0]!.ids).toEqual(["n:1", "n:2"]);
    expect(rows[0]!.seconds).toBe(4);
  });
  it("keeps read and unread apart, and rows more than a day apart", () => {
    const rows = bundleNotes([
      raw({ id: "a", bundle: "k", at: "2026-12-30T10:00:00.000Z" }),
      raw({ id: "b", bundle: "k", at: "2026-12-30T09:00:00.000Z", read: true }),
      raw({ id: "c", bundle: "k", at: "2026-12-28T09:00:00.000Z" }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
  it("never folds rows without a key", () => {
    expect(bundleNotes([raw({ id: "a" }), raw({ id: "b" })])).toHaveLength(2);
  });
});

describe("feedbackCounts", () => {
  it("counts the comments of that round only and takes the first moment", () => {
    const notes = [
      { id: "1", item: "v", actor: "u", at: "2026-12-29T10:00:00Z" },
      { id: "2", item: "v", actor: "u", at: "2026-12-30T10:00:00Z" },
    ];
    const comments = [
      { item: "v", user: "u", at: "2026-12-29T09:59:00Z", seconds: 30 },
      { item: "v", user: "u", at: "2026-12-30T09:58:00Z", seconds: 8 },
      { item: "v", user: "u", at: "2026-12-30T09:59:00Z", seconds: 3 },
      { item: "v", user: "other", at: "2026-12-30T09:59:00Z", seconds: 1 },
    ];
    const got = feedbackCounts(notes, comments);
    expect(got.get("1")).toEqual({ count: 1, seconds: 30 });
    expect(got.get("2")).toEqual({ count: 2, seconds: 3 });
  });
  it("still counts one when the comments are gone", () => {
    expect(feedbackCounts([{ id: "1", item: "v", actor: "u", at: "2026-12-29T10:00:00Z" }], []).get("1")).toEqual({ count: 1, seconds: null });
  });
});

describe("wording", () => {
  it("names the quick button per kind", () => {
    const x = { client: "Apollo", person: null, subject: "Titel" };
    expect(hibeNote("client_feedback", x).action).toBe("view");
    expect(hibeNote("client_chat", x).action).toBe("reply");
    expect(hibeNote("edit_unassigned", x).action).toBe("assign");
    expect(hibeNote("edit_unassigned", x).scope).toBe("work");
    expect(chatNote("dm", "Sam", "hoi").say(3)).toBe("Sam stuurde je 3 berichten");
  });
  it("gives a client only the kinds meant for clients", () => {
    const x = { subject: "Titel", person: null, milestone: null };
    expect(clientNote("video_ready", x)?.say(1)).toBe("Titel staat klaar om te beoordelen");
    expect(clientNote("hibe_chat", x)?.say(2)).toBe("HIBE stuurde 2 berichten");
    for (const kind of ["internal_review", "edit_assigned", "client_feedback", "edit_unassigned", "team_chat"]) expect(clientNote(kind, x)).toBeNull();
  });
});
