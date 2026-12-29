import { describe, expect, it } from "vitest";

import { toChatMessage, unreadFromHibe } from "./client-chat";

describe("client chat", () => {
  it("counts only HIBE messages after the client's read mark", () => {
    const rows = [
      { from_hibe: true, created_at: "2026-12-01T10:00:00Z" },
      { from_hibe: false, created_at: "2026-12-01T11:00:00Z" },
      { from_hibe: true, created_at: "2026-12-01T12:00:00Z" },
    ];
    expect(unreadFromHibe(rows, "2026-12-01T10:30:00Z")).toBe(1);
    expect(unreadFromHibe(rows, null)).toBe(2);
    expect(unreadFromHibe(rows, "2026-12-02T00:00:00Z")).toBe(0);
  });

  it("shows a first name and marks the caller's own messages", () => {
    const names = new Map([["a", "Bram Dieperink"]]);
    const m = toChatMessage({ id: "00000000-0000-4000-8000-000000000001", from_hibe: true, sender_id: "a", body: "Hoi", created_at: "2026-12-01T10:00:00+00:00" }, "b", names);
    expect(m).toMatchObject({ senderName: "Bram", mine: false, fromHibe: true, text: "Hoi" });
    expect(toChatMessage({ id: m.id, from_hibe: false, sender_id: "b", body: "x", created_at: "2026-12-01T10:00:00Z" }, "b", names)).toMatchObject({ mine: true, senderName: "" });
  });
});
