// @ts-ignore project tests run with Bun
import { describe, expect, it } from "bun:test";
import { FADE_SECONDS, SLIDE_SECONDS, frameAt } from "./wrappedVideo";

describe("frameAt", () => {
  it("shows every slide for the same time, in order", () => {
    expect(frameAt(0, 3).index).toBe(0);
    expect(frameAt(SLIDE_SECONDS - 0.01, 3).index).toBe(0);
    expect(frameAt(SLIDE_SECONDS, 3).index).toBe(1);
    expect(frameAt(SLIDE_SECONDS * 2.5, 3)).toMatchObject({ index: 2, progress: 0.5 });
  });
  it("stays on the last slide and never fades the first one in", () => {
    expect(frameAt(SLIDE_SECONDS * 9, 3)).toMatchObject({ index: 2, progress: 1, fade: 1 });
    expect(frameAt(0, 3).fade).toBe(1);
  });
  it("fades a next slide in over the fade time", () => {
    expect(frameAt(SLIDE_SECONDS + FADE_SECONDS / 2, 3).fade).toBeCloseTo(0.5);
    expect(frameAt(SLIDE_SECONDS + FADE_SECONDS, 3).fade).toBe(1);
  });
});
