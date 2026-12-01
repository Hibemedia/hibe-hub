// @ts-ignore project tests run with Bun
import { describe, expect, it } from "bun:test";
import { inviteLinkActive, inviteUrl } from "./inviteLink";

const now = new Date("2026-12-01T12:00:00Z");
const base = { expires_at: "2026-12-15T12:00:00Z", revoked_at: null, max_uses: 10, used_count: 0 };

describe("inviteLinkActive", () => {
  it("works within 14 days for several people", () => {
    expect(inviteLinkActive({ ...base, used_count: 3 }, now)).toBe(true);
  });
  it("stops after the expiry date", () => {
    expect(inviteLinkActive(base, new Date("2026-12-15T12:00:01Z"))).toBe(false);
  });
  it("stops once revoked", () => {
    expect(inviteLinkActive({ ...base, revoked_at: "2026-12-02T00:00:00Z" }, now)).toBe(false);
  });
  it("stops when all places are used", () => {
    expect(inviteLinkActive({ ...base, used_count: 10 }, now)).toBe(false);
  });
  it("points to the live portal", () => {
    expect(inviteUrl("abc")).toBe("https://hibespace.com/uitnodiging/abc");
  });
});
