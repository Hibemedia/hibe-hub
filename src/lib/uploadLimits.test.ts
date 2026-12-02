// @ts-ignore project tests run with Bun
import { describe, expect, test } from "bun:test";
import { videoType, AI_COPY_MAX } from "../../supabase/functions/r2-video/limits";

describe("video upload limits", () => {
  test("accepts video files and stores a server-chosen type", () => {
    expect(videoType("Reel final.MP4", "video/mp4")).toBe("video/mp4");
    expect(videoType("clip.mov", "")).toBe("video/quicktime");
    expect(videoType("clip.mkv", "application/octet-stream")).toBe("video/x-matroska");
  });
  test("refuses anything that is not a video", () => {
    expect(videoType("page.html", "text/html")).toBeNull();
    expect(videoType("page.mp4", "text/html")).toBeNull();
    expect(videoType("archive.zip", "video/mp4")).toBeNull();
    expect(videoType("noextension", "video/mp4")).toBeNull();
  });
  test("AI copy is capped at what the AI-check can read", () => {
    expect(AI_COPY_MAX).toBe(52 * 1024 * 1024);
  });
});
