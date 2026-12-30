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

import { chatPreview } from "@/lib/clientChat";

import { isInlineImage, ownChatPath, safeFileName } from "./client-chat";

describe("chat attachments", () => {
  const client = "11111111-1111-4111-8111-111111111111";

  it("only accepts a file directly in the client's own chat folder", () => {
    expect(ownChatPath(`${client}/abc/foto.jpg`, client)).toBe(true);
    expect(ownChatPath(`22222222-2222-4222-8222-222222222222/abc/foto.jpg`, client)).toBe(false);
    expect(ownChatPath(`${client}/../foto.jpg`, client)).toBe(false);
    expect(ownChatPath(`${client}/abc/x/foto.jpg`, client)).toBe(false);
    expect(ownChatPath(`${client}/abc/fo%2Fto.jpg`, client)).toBe(false);
  });

  it("keeps a file name readable and safe as a path part", () => {
    expect(safeFileName("Offerte maart (1).pdf")).toBe("Offerte-maart-1.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("etcpasswd");
    expect(safeFileName("///")).toBe("bestand");
  });

  it("shows plain pictures in the conversation and hands everything else over as a file", () => {
    expect(isInlineImage("image/jpeg")).toBe(true);
    expect(isInlineImage("image/svg+xml")).toBe(false);
    expect(isInlineImage("text/html")).toBe(false);
    expect(isInlineImage(null)).toBe(false);
  });

  it("previews a message without text by the name of its file", () => {
    expect(chatPreview({ body: "", attachment_path: "x/y/z.pdf", attachment_name: "Offerte.pdf" })).toBe("Bijlage: Offerte.pdf");
    expect(chatPreview({ body: "Hoi", attachment_path: "x/y/z.pdf", attachment_name: "Offerte.pdf" })).toBe("Hoi");
  });
});

describe("wie van HIBE reageert", () => {
  const row = { id: "00000000-0000-4000-8000-000000000009", sender_id: "a", body: "Hoi", created_at: "2026-12-01T10:00:00+00:00" };
  it("gives a HIBE reply the colleague's first name and photo", () => {
    const m = toChatMessage({ ...row, from_hibe: true }, "b", new Map([["a", "Bram Dieperink"]]), new Map([["a", "storage:avatars/a/foto.png"]]));
    expect(m.senderName).toBe("Bram");
    expect(m.senderAvatar).toBe("/api/public/client-thumb?b=avatar&p=a%2Ffoto.png");
  });
  it("never adds a photo to the client's own message", () => {
    expect(toChatMessage({ ...row, from_hibe: false }, "a", new Map(), new Map([["a", "storage:avatars/a/foto.png"]])).senderAvatar).toBeNull();
  });
});
