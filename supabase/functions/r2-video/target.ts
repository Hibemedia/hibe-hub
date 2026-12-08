/** Where a video goes once a finished upload becomes its current version. */
export function uploadTarget(i: { status?: string | null; beenAtClient: boolean; hasCapcutVersion: boolean; version: number; requested?: string | null }): string {
  if (i.status === "feedback") {
    // Once the client has had the video, processed feedback returns straight to the client — also without a CapCut version.
    if (i.beenAtClient) return "client_review";
    // Processed feedback on a montage goes on to CapCut; the CapCut version then gets the next internal check.
    if (!i.hasCapcutVersion) return "approved_internal";
    // Processed feedback on a CapCut edit goes back to the internal check.
    return "internal_review";
  }
  // A brand-new video uploaded on a specific step page lands in that step.
  if (i.version === 1 && i.requested && i.requested !== "approved_internal") return i.requested;
  return "internal_review";
}

/** Who answers for feedback after an upload: whoever uploads an edit becomes its editor unless one is already set; CapCut uploads never change it. */
export function editorAfterUpload(i: { editor: string | null | undefined; uploader: string | null | undefined; capcut: boolean }): string | null {
  if (i.capcut || i.editor) return i.editor ?? null;
  return i.uploader ?? null;
}
