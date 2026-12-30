/** `shared`: the share sheet opened. `saved`: downloaded by the browser. */
export type ShareResult = "shared" | "saved" | "denied" | "unavailable";

/** Quick view: the browser shares the file where it can, and downloads it otherwise. */
export async function shareImage(bytes: Uint8Array, fileName: string): Promise<ShareResult> {
  const blob = new Blob([bytes as BlobPart], { type: "image/png" });
  const file = new File([blob], fileName, { type: "image/png" });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "saved";
}

export function shareMessage(result: ShareResult): string | null {
  return result === "saved" ? "Kaart gedownload" : null;
}
