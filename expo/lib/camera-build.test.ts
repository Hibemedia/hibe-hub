import { expect, test } from "bun:test";

import { cameraBuildSupported } from "./camera-build";

test("older and unknown native builds cannot request camera access", () => {
  for (const version of [null, undefined, "", "1.0.0", "0.9.9", "invalid", "1.0.1-beta"]) {
    expect(cameraBuildSupported(version)).toBe(false);
  }
});

test("the camera-enabled native build and later releases can request access", () => {
  for (const version of ["1.0.1", "1.0.2", "1.0.10", "1.1.0", "2.0.0"]) {
    expect(cameraBuildSupported(version)).toBe(true);
  }
});