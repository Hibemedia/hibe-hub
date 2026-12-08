// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { uploadTarget, editorAfterUpload } from "../../supabase/functions/r2-video/target";

describe("uploadTarget", () => {
  it("returns processed feedback to the client once the video has been with the client, CapCut or not", () => {
    expect(uploadTarget({ status: "feedback", beenAtClient: true, hasCapcutVersion: false, version: 2 })).toBe("client_review");
    expect(uploadTarget({ status: "feedback", beenAtClient: true, hasCapcutVersion: true, version: 3 })).toBe("client_review");
  });
  it("keeps the internal route for videos the client never had", () => {
    expect(uploadTarget({ status: "feedback", beenAtClient: false, hasCapcutVersion: false, version: 2 })).toBe("approved_internal");
    expect(uploadTarget({ status: "feedback", beenAtClient: false, hasCapcutVersion: true, version: 3 })).toBe("internal_review");
  });
  it("sends a CapCut upload to the internal check and a first upload to its step", () => {
    expect(uploadTarget({ status: "approved_internal", beenAtClient: false, hasCapcutVersion: false, version: 2 })).toBe("internal_review");
    expect(uploadTarget({ status: "internal_review", beenAtClient: false, hasCapcutVersion: false, version: 1, requested: "client_review" })).toBe("client_review");
  });
});

describe("editorAfterUpload", () => {
  it("makes the uploader of an edit its editor when none is set", () => {
    expect(editorAfterUpload({ editor: null, uploader: "nancy", capcut: false })).toBe("nancy");
  });
  it("keeps an editor that was already chosen, also when a colleague uploads", () => {
    expect(editorAfterUpload({ editor: "tom", uploader: "nancy", capcut: false })).toBe("tom");
  });
  it("never assigns the editor from a CapCut upload", () => {
    expect(editorAfterUpload({ editor: null, uploader: "nancy", capcut: true })).toBeNull();
    expect(editorAfterUpload({ editor: "tom", uploader: "nancy", capcut: true })).toBe("tom");
  });
});
