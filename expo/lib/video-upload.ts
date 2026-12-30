import { finishTeamUpload, startTeamUpload } from "@/lib/api.gen";
import { openVideo, type PickedVideo } from "@/lib/video-pick";

/** The same limit as uploads on the website. */
export const VIDEO_MAX = 5 * 1024 * 1024 * 1024;

/**
 * Sends a video in parts straight to video storage, like the website does, and returns the new video's id.
 * A failure half way throws the unfinished upload away, so no empty video stays behind.
 */
export async function uploadVideo(video: PickedVideo, target: { clientId: string; title: string }, onProgress: (done: number) => void): Promise<string> {
  const source = await openVideo(video);
  try {
    if (source.size <= 0) throw new Error("empty file");
    const upload = await startTeamUpload({ clientId: target.clientId, title: target.title, fileName: video.name, size: source.size, mime: video.type });
    try {
      const parts: { number: number; etag: string }[] = [];
      for (let i = 0; i < upload.urls.length; i++) {
        const start = i * upload.partSize;
        const end = Math.min(source.size, start + upload.partSize);
        const body = await source.read(start, end);
        // These are one-time links to video storage, not the app's backend.
        const res = await fetch(upload.urls[i]!, { method: "PUT", body: body as unknown as NonNullable<RequestInit["body"]> });
        const etag = res.headers.get("etag");
        if (!res.ok || !etag) throw new Error(`part ${i + 1} failed ${res.status}`);
        parts.push({ number: i + 1, etag });
        onProgress(end / source.size);
      }
      await finishTeamUpload({ versionId: upload.versionId, parts });
      return upload.itemId;
    } catch (error) {
      await finishTeamUpload({ versionId: upload.versionId }).catch(() => undefined);
      throw error;
    }
  } finally {
    source.close();
  }
}
