// Upload limits for the video store, kept apart from index.ts so they can be tested.
const TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/x-m4v", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo" };

/** Stored content type for an upload, or null when the file is not an allowed video. */
export function videoType(fileName: string, mime?: string | null): string | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const byName = TYPES[ext];
  if (!byName) return null;
  if (mime && mime !== "application/octet-stream" && !mime.toLowerCase().startsWith("video/")) return null;
  return byName;
}

// The lighter AI copy is always an mp4 the AI-check can hold in memory.
export const AI_COPY_MAX = 52 * 1024 * 1024;
export const AI_COPY_TYPE = "video/mp4";
