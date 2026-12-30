import { describe, expect, it } from "vitest";

import { likePattern } from "./team-work";

describe("zoeken", () => {
  it("neemt jokertekens letterlijk", () => {
    expect(likePattern(" 100%_a,b ")).toBe("%100\\%\\_a b%");
  });
});
