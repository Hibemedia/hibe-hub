// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, test } from "bun:test";
import { parseTitles, statusAfterAssign, filterEdits, progressLabel, type Edit } from "./edits";

const e = (p: Partial<Edit>): Edit => ({ id: "x", client_id: "c1", title: "t", editor_id: null, status: "assign", deadline: null, notes: null, video_item_id: null, created_at: "", ...p });
const F = { client: "all", editor: "all", status: "all", mine: false, showDelivered: false };

describe("edits", () => {
  test("each pasted line becomes one title, blanks skipped", () => {
    expect(parseTitles("Reel 1\n\n  Reel 2 \r\nReel 3\n")).toEqual(["Reel 1", "Reel 2", "Reel 3"]);
  });
  test("assigning an editor on 'Editor aanwijzen' moves to To-do", () => {
    expect(statusAfterAssign("assign", "u1")).toBe("todo");
    expect(statusAfterAssign("editing", "u1")).toBe("editing");
    expect(statusAfterAssign("assign", null)).toBe("assign");
  });
  test("delivered edits are hidden unless 'Toon ingeleverd' is on", () => {
    const list = [e({ id: "a" }), e({ id: "b", status: "delivered" })];
    expect(filterEdits(list, F, null).map((x) => x.id)).toEqual(["a"]);
    expect(filterEdits(list, { ...F, showDelivered: true }, null).map((x) => x.id)).toEqual(["a", "b"]);
  });
  test("'Alleen mijn edits' keeps only my edits", () => {
    const list = [e({ id: "a", editor_id: "me" }), e({ id: "b", editor_id: "other" })];
    expect(filterEdits(list, { ...F, mine: true }, "me").map((x) => x.id)).toEqual(["a"]);
  });
  test("progress counts delivered of total", () => {
    expect(progressLabel([e({ status: "delivered" }), e({}), e({})])).toBe("1 van 3 ingeleverd");
  });
});

import { upcomingForCapcut } from "./edits";
describe("edits that still have to be CapCut", () => {
  test("a new edit shows up right away, and leaves once its video is in CapCut", () => {
    const edits = [
      e({ id: "new" }),
      e({ id: "busy", status: "editing", editor_id: "u" }),
      e({ id: "check", status: "delivered", video_item_id: "v1" }),
      e({ id: "fb", status: "delivered", video_item_id: "v2" }),
      e({ id: "incapcut", status: "delivered", video_item_id: "v3" }),
      e({ id: "capcutcheck", status: "delivered", video_item_id: "v4" }),
      e({ id: "gone", status: "delivered", video_item_id: "missing" }),
    ];
    const videos = [
      { id: "v1", status: "internal_review" }, { id: "v2", status: "feedback" },
      { id: "v3", status: "approved_internal" }, { id: "v4", status: "internal_review", capcut: true },
    ];
    expect(upcomingForCapcut(edits, videos).map((u) => [u.edit.id, u.stage])).toEqual([
      ["new", "Editor aanwijzen"], ["busy", "Wordt gemonteerd"], ["check", "Interne controle"], ["fb", "Feedback verwerken"],
    ]);
  });
});
