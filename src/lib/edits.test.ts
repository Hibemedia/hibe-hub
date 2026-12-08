// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, test } from "bun:test";
import { parseTitles, statusAfterAssign, filterEdits, progressLabel, shootDays, shootDayOptions, type Edit } from "./edits";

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

describe("draaidagen", () => {
  const all = [
    e({ id: "a", shoot_date: "2026-11-03", status: "delivered" }),
    e({ id: "b", shoot_date: "2026-11-03", status: "assign" }),
    e({ id: "c", shoot_date: "2026-11-24", status: "delivered", moment_id: "m1" }),
  ];
  const day = (list: Edit[], date: string, closedDates = new Set<string>(), rows = list) => shootDays(rows, list, { closedDates, keepOpen: true }).find((d) => d.date === date);
  test("een draaidag kan niet gesloten worden zolang niet alle edits zijn ingeleverd", () => {
    const d = day(all, "2026-11-03")!;
    expect(d.ready).toBe(false);
    expect([d.delivered, d.total]).toEqual([1, 2]);
  });
  test("als alles is ingeleverd kan de draaidag gesloten worden, maar sluit hij niet vanzelf", () => {
    const d = day(all, "2026-11-24")!;
    expect([d.ready, d.closed, d.momentId]).toEqual([true, false, "m1"]);
  });
  test("een draaidag waar alles is ingeleverd blijft in de lijst tot hij gesloten is", () => {
    const shown = all.filter((x) => x.status !== "delivered");
    expect(day(all, "2026-11-24", new Set(), shown)!.rows.length).toBe(0);
    expect(day(all, "2026-11-24", new Set(["2026-11-24"]), shown)).toBeUndefined();
  });
  test("een gesloten draaidag is gesloten", () => {
    expect(day(all, "2026-11-24", new Set(["2026-11-24"]))!.closed).toBe(true);
  });
  test("een gesloten draaidag gaat weer open als er een edit bij komt", () => {
    const more = [...all, e({ id: "d", shoot_date: "2026-11-24", status: "assign" })];
    const d = day(more, "2026-11-24", new Set(["2026-11-24"]))!;
    expect([d.ready, d.closed]).toEqual([false, false]);
  });
  test("een eerdere draaidag zonder agendamoment is kiesbaar voor een nieuwe edit", () => {
    const opts = shootDayOptions([{ id: "m1", title: "Avond shoot", date: "2026-11-24" }], all);
    expect(opts.map((o) => o.value)).toEqual(["m:m1", "d:2026-11-03"]);
  });
});
