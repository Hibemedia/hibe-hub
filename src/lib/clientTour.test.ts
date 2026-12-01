// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { shouldShowTour, tourSteps } from "./clientTour";

describe("client tour", () => {
  it("shows only at a client's first sign-in", () => {
    expect(shouldShowTour({ loaded: true, isAdmin: false, seenAt: null })).toBe(true);
    expect(shouldShowTour({ loaded: true, isAdmin: false, seenAt: "2026-12-01T13:00:00Z" })).toBe(false);
    expect(shouldShowTour({ loaded: true, isAdmin: true, seenAt: null })).toBe(false);
    expect(shouldShowTour({ loaded: false, isAdmin: false, seenAt: null })).toBe(false);
  });
  it("explains videos, approving, asking and sending changes in that order", () => {
    for (const videoOnly of [true, false]) {
      const keys = tourSteps(videoOnly).map((s) => s.key);
      expect(keys.filter((k) => ["videos", "approve", "ask", "send"].includes(k))).toEqual(["videos", "approve", "ask", "send"]);
    }
  });
  it("explains Planning, Resultaten and Medailles to video-only clients as not in their package", () => {
    const pick = (videoOnly: boolean) => tourSteps(videoOnly).filter((s) => ["planning", "performance", "medals"].includes(s.key));
    expect(pick(true).map((s) => s.locked)).toEqual([true, true, true]);
    expect(pick(false).map((s) => s.locked)).toEqual([false, false, false]);
    expect(tourSteps(true).filter((s) => s.locked).length).toBe(3);
  });
});
