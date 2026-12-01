// @ts-ignore project tests run with Bun
import { describe, expect, it } from "bun:test";
import { clampFab, defaultFab, panelPlacement } from "./hibbyPosition";

const phone = { width: 390, height: 844, floor: 780 }; // bottom menu starts at 780
const desktop = { width: 1280, height: 800, floor: 800 };

describe("Hibby button position", () => {
  it("floats bottom right above the phone's bottom menu by default", () => {
    expect(defaultFab(phone)).toEqual({ x: 322, y: 712 });
  });
  it("sits in the bottom right corner on a computer", () => {
    expect(defaultFab(desktop)).toEqual({ x: 1212, y: 732 });
  });
  it("can never be dragged over the bottom menu or off screen", () => {
    expect(clampFab({ x: 100, y: 830 }, phone)).toEqual({ x: 100, y: 712 });
    expect(clampFab({ x: -50, y: -50 }, phone)).toEqual({ x: 12, y: 12 });
    expect(clampFab({ x: 999, y: 300 }, phone)).toEqual({ x: 322, y: 300 });
  });
  it("opens the panel above the button, or below when there is no room", () => {
    const panel = { width: 352, height: 480 };
    expect(panelPlacement({ x: 322, y: 712 }, panel, phone)).toEqual({ x: 26, y: 224 });
    expect(panelPlacement({ x: 12, y: 12 }, panel, phone)).toEqual({ x: 8, y: 76 });
  });
});
