import { describe, expect, test } from "bun:test";

import { cropLimit, cropRect, initials } from "./avatar-crop";

describe("cropRect", () => {
  test("untouched: the centred square of a landscape photo", () => {
    expect(cropRect(1600, 1200, 300, 1, 0, 0)).toEqual({ originX: 200, originY: 0, width: 1200, height: 1200 });
  });
  test("zoomed in twice: half the size, still centred", () => {
    expect(cropRect(1200, 1200, 300, 2, 0, 0)).toEqual({ originX: 300, originY: 300, width: 600, height: 600 });
  });
  test("moving the photo right shows more of its left side", () => {
    expect(cropRect(1600, 1200, 300, 1, 50, 0).originX).toBe(0);
    expect(cropRect(1600, 1200, 300, 1, -50, 0).originX).toBe(400);
  });
  test("never leaves the photo, whatever is passed in", () => {
    const r = cropRect(1000, 2000, 300, 9, 9999, -9999);
    expect(r.width).toBe(250);
    expect(r.originX).toBe(0);
    expect(r.originY + r.height).toBe(2000);
  });
});

test("cropLimit: nothing to move on the short side until zoomed", () => {
  expect(cropLimit(1200, 1200, 300, 1)).toBe(0);
  expect(cropLimit(1600, 1200, 300, 1)).toBe(50);
  expect(cropLimit(1200, 1200, 300, 2)).toBe(150);
});

test("initials", () => {
  expect(initials("Lisa de Vries")).toBe("LD");
  expect(initials("sam@hibe.nl")).toBe("SH");
  expect(initials("")).toBe("?");
});
