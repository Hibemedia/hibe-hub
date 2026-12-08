// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { AI_DIRECT_MAX_BYTES, lightPlan, needsLightCopy } from "./lightVideo";

describe("light copy for the AI-check", () => {
  it("is only made for videos above 32 MB", () => {
    expect(needsLightCopy(32 * 1024 * 1024)).toBe(false);
    expect(needsLightCopy(32 * 1024 * 1024 + 1)).toBe(true);
    expect(needsLightCopy(null)).toBe(false);
  });
  it("keeps a short vertical video sharp enough to read subtitles and well under the limit", () => {
    const p = lightPlan(60, 1080, 1920);
    expect([p.width, p.height]).toEqual([720, 1280]);
    expect(p.videoBitrate).toBe(3_000_000);
    expect(p.ok).toBe(true);
  });
  it("lowers quality for longer videos so the copy still fits", () => {
    const p = lightPlan(600, 3840, 2160);
    expect([p.width, p.height]).toEqual([1280, 720]);
    expect(((p.videoBitrate + p.audioBitrate) * 600) / 8).toBeLessThan(AI_DIRECT_MAX_BYTES);
    expect(p.ok).toBe(true);
  });
  it("never enlarges a small video and refuses one that is far too long", () => {
    expect(lightPlan(30, 360, 640).height).toBe(640);
    expect(lightPlan(3 * 3600, 1080, 1920).ok).toBe(false);
  });
});
