/** `saved`: in the phone's photos. `started`: handed to the browser, which downloads it. `denied`: no access to photos. */
export type SaveResult = "saved" | "started" | "denied";

/** Quick view: the browser downloads the file itself; the link already says it is a download. */
export async function saveVideo(
  url: string,
  fileName: string,
  _options: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<SaveResult> {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return "started";
}

/** The line shown after a download. */
export function saveMessage(result: SaveResult): string {
  if (result === "saved") return "Video opgeslagen in Foto's";
  if (result === "denied") return "Geef HIBE Hub bij Instellingen toegang tot Foto's om video's te bewaren.";
  return "Download gestart";
}
