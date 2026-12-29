import JSZip from "jszip";
import { invokeVideo } from "@/lib/r2Upload";

export type ZipVideo = {
  id: string;
  title: string;
  file_name: string | null;
  versionId: string | null;
};

export function selectedZipVideos<T extends { id: string }>(videos: T[], selected: Iterable<string>) {
  const ids = new Set(selected);
  return videos.filter((video) => ids.has(video.id));
}

function safeName(value: string) {
  return value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/^\.+/, "").trim();
}

/** Keep every selected video in the ZIP, even when original file names collide. */
export function uniqueVideoZipNames(videos: Pick<ZipVideo, "title" | "file_name">[]) {
  const used = new Set<string>();
  return videos.map((video, index) => {
    const original = safeName(video.file_name || video.title) || `video-${index + 1}.mp4`;
    const dot = original.lastIndexOf(".");
    const stem = dot > 0 ? original.slice(0, dot) : original;
    const extension = dot > 0 ? original.slice(dot) : "";
    let name = original;
    let number = 2;
    while (used.has(name.toLocaleLowerCase())) name = `${stem} (${number++})${extension}`;
    used.add(name.toLocaleLowerCase());
    return name;
  });
}

export async function prepareVideoZip(videos: ZipVideo[], onProgress: (message: string) => void) {
  if (!videos.length) throw new Error("Selecteer minimaal één video");
  const missing = videos.find((video) => !video.versionId);
  if (missing) throw new Error(`Er is nog geen downloadbare versie van “${missing.title}”`);

  const zip = new JSZip();
  const names = uniqueVideoZipNames(videos);
  for (let index = 0; index < videos.length; index++) {
    const video = videos[index]!;
    onProgress(`Video ${index + 1} van ${videos.length}`);
    const { url } = await invokeVideo<{ url: string }>({ action: "play_url", version_id: video.versionId, download: true });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`“${video.title}” kon niet worden opgehaald (${response.status})`);
    zip.file(names[index]!, await response.blob());
  }

  return zip.generateAsync(
    { type: "blob", compression: "STORE" },
    (metadata) => onProgress(`ZIP ${Math.round(metadata.percent)}%`),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: "application/zip" });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}
