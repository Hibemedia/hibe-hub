import { describe, expect, it } from "vitest";

import { clientState, clientVersionNo } from "./client-video";

const row = (status: string, current_version = 2, client_feedback_version: number | null = null) => ({ status, current_version, client_feedback_version });

describe("what a client sees of a video in the phone app", () => {
  it("shows a video only from 'Ter controle bij klant' onward", () => {
    expect(clientState(row("internal_review"))).toBeNull();
    expect(clientState(row("approved_internal"))).toBeNull();
    expect(clientState(row("client_review"))).toBe("review");
    expect(clientState(row("approved_client"))).toBe("approved");
    expect(clientState(row("scheduled"))).toBe("approved");
  });
  it("keeps a video visible as waiting while HIBE processes the client's feedback", () => {
    expect(clientState(row("feedback", 3, 2))).toBe("waiting");
    expect(clientState(row("feedback", 3, null))).toBeNull();
  });
  it("never offers a version HIBE has not sent back yet", () => {
    expect(clientVersionNo(row("feedback", 3, 2))).toBe(2);
    expect(clientVersionNo(row("client_review", 3, 2))).toBe(3);
  });
});
