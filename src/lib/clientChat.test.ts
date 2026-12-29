import { describe, expect, it } from "vitest";

import { chatThreads, type ChatLine } from "./clientChat";

const line = (client_id: string, at: string, from_hibe: boolean): ChatLine => ({ id: at + client_id, client_id, sender_id: "u", from_hibe, body: at, created_at: at });

describe("chatThreads", () => {
  it("puts the client that wrote last on top and counts only unopened client messages", () => {
    const threads = chatThreads(
      [line("a", "2026-12-01T10:00:00Z", false), line("a", "2026-12-01T12:00:00Z", false), line("a", "2026-12-01T13:00:00Z", true), line("b", "2026-12-02T09:00:00Z", false)],
      { a: "2026-12-01T11:00:00Z" },
    );
    expect(threads.map((t) => [t.clientId, t.unread, t.last.body])).toEqual([["b", 1, "2026-12-02T09:00:00Z"], ["a", 1, "2026-12-01T13:00:00Z"]]);
  });
});
