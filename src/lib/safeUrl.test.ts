import { describe, expect, it } from "vitest";
import { safeUrl } from "./safeUrl";

describe("safeUrl", () => {
  it("laat gewone weblinks door", () => {
    expect(safeUrl(" https://drive.google.com/x ")).toBe("https://drive.google.com/x");
    expect(safeUrl("http://example.com")).toBe("http://example.com/");
  });
  it("weigert links die code uitvoeren of geen weblink zijn", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl(" JaVaScript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(safeUrl("drive.google.com/x")).toBeNull();
    expect(safeUrl("")).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});
