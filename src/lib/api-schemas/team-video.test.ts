import { describe, expect, it } from "vitest";

import { approveAction } from "./team-video";

describe("approving a video as HIBE on the phone", () => {
  it("sends a montage to CapCut and a CapCut edit to the client", () => {
    expect(approveAction("internal_review", "edit", "A")?.to).toBe("approved_internal");
    expect(approveAction("internal_review", "capcut", "A")?.to).toBe("client_review");
    expect(approveAction("approved_internal", "edit", "A")?.to).toBe("client_review");
  });
  it("asks before approving on behalf of the client", () => {
    const a = approveAction("client_review", "capcut", "Winteractie");
    expect(a?.to).toBe("approved_client");
    expect(a?.confirm).toContain("Winteractie");
  });
  it("never approves a video that waits for a new upload, and leaves planning to the website", () => {
    expect(approveAction("feedback", "edit", "A")).toBeNull();
    expect(approveAction("approved_client", "edit", "A")).toBeNull();
    expect(approveAction("archived", "edit", "A")).toBeNull();
  });
});
