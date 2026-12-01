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
  it("explains videos, reviewing and sending changes to every client", () => {
    for (const videoOnly of [true, false]) {
      const keys = tourSteps(videoOnly).map((s) => s.key);
      expect(keys.indexOf("videos")).toBeLessThan(keys.indexOf("review"));
      expect(keys.indexOf("review")).toBeLessThan(keys.indexOf("feedback"));
    }
  });
  it("presents locked pages as extra options to video-only clients", () => {
    expect(tourSteps(true).some((s) => s.key === "socials")).toBe(false);
    expect(tourSteps(true).some((s) => s.key === "more")).toBe(true);
    expect(tourSteps(false).some((s) => s.key === "more")).toBe(false);
  });
});
