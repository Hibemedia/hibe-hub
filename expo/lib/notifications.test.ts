import { describe, expect, test } from "bun:test";

import { ago, boldParts, groupNotes } from "./notifications";

const now = new Date(2026, 11, 30, 15, 0, 0);
const at = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

test("ago: short Dutch steps", () => {
  expect(ago(at(0), now)).toBe("nu");
  expect(ago(at(0.5), now)).toBe("30 min");
  expect(ago(at(2), now)).toBe("2 u");
  expect(ago(at(50), now)).toBe("2 d");
  expect(ago(at(24 * 15), now)).toBe("2 w");
});

describe("groupNotes", () => {
  test("unread is Nieuw whatever its age; read goes by day", () => {
    const groups = groupNotes(
      [
        { id: "a", at: at(24 * 20), read: false },
        { id: "b", at: at(1), read: true },
        { id: "c", at: at(16), read: true },
        { id: "d", at: at(24 * 9), read: true },
      ],
      now,
    );
    expect(groups.map((g) => [g.title, g.data.map((n) => n.id)])).toEqual([
      ["Nieuw", ["a"]],
      ["Vandaag", ["b"]],
      ["Deze week", ["c"]],
      ["Eerder", ["d"]],
    ]);
  });
  test("no empty groups", () => {
    expect(groupNotes([{ at: at(1), read: true }], now).map((g) => g.title)).toEqual(["Vandaag"]);
  });
});

test("boldParts: the name wherever it stands", () => {
  expect(boldParts("Nancy Faas plaatste 4 opmerkingen", "Nancy Faas")).toEqual({ before: "", bold: "Nancy Faas", after: " plaatste 4 opmerkingen" });
  expect(boldParts("Nieuwe edit voor jou bij Apollo", "Apollo")).toEqual({ before: "Nieuwe edit voor jou bij ", bold: "Apollo", after: "" });
  expect(boldParts("Er staat een nieuwe post online", null).before).toBe("Er staat een nieuwe post online");
});
