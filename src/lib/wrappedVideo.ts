/** Wrapped as one video: every slide image shown in turn, with a story progress bar on top. Made in the browser. */
export const SLIDE_SECONDS = 4;
export const FADE_SECONDS = 0.4;
export const FPS = 30;
const W = 1080, H = 1920;

export type VideoSlide = { image: Blob; tone?: "lime" | undefined };

/** What is on screen at time t: the slide, how far it is (0..1) and how far the fade-in from the slide before is (1 = done). */
export function frameAt(t: number, count: number) {
  const index = Math.min(count - 1, Math.max(0, Math.floor(t / SLIDE_SECONDS)));
  const local = Math.max(0, t - index * SLIDE_SECONDS);
  return { index, progress: Math.min(1, local / SLIDE_SECONDS), fade: index === 0 ? 1 : Math.min(1, local / FADE_SECONDS) };
}

function bars(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, count: number, index: number, progress: number, color: string) {
  const pad = 36, gap = 9, h = 9, y = 36, w = (W - pad * 2 - gap * (count - 1)) / count;
  for (let n = 0; n < count; n++) {
    const x = pad + n * (w + gap);
    ctx.globalAlpha = 0.25; ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    const fill = n < index ? 1 : n === index ? progress : 0;
    if (fill > 0) { ctx.globalAlpha = 1; ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * fill), h, h / 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

/** Returns null when this browser cannot make an mp4 itself. */
export async function buildWrappedVideo(slides: VideoSlide[], onProgress: (fraction: number) => void, cancelled: () => boolean = () => false): Promise<Blob | null> {
  if (typeof VideoEncoder === "undefined") return null;
  const mb = await import("mediabunny");
  const format = new mb.Mp4OutputFormat({ fastStart: "in-memory" });
  // H.264 first: that is what WhatsApp and every phone plays.
  const codec = (await mb.canEncodeVideo("avc", { width: W, height: H })) ? "avc" : await mb.getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), { width: W, height: H });
  if (!codec) return null;
  const bitmaps = await Promise.all(slides.map((s) => createImageBitmap(s.image)));
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const output = new mb.Output({ format, target: new mb.BufferTarget() });
  const source = new mb.CanvasSource(canvas, { codec, bitrate: 2_500_000, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();
  try {
    const total = Math.round(slides.length * SLIDE_SECONDS * FPS);
    for (let f = 0; f < total; f++) {
      if (cancelled()) { await output.cancel(); return null; }
      const { index, progress, fade } = frameAt(f / FPS, slides.length);
      if (fade < 1) ctx.drawImage(bitmaps[index - 1]!, 0, 0, W, H);
      ctx.globalAlpha = fade * fade * (3 - 2 * fade);
      ctx.drawImage(bitmaps[index]!, 0, 0, W, H);
      ctx.globalAlpha = 1;
      bars(ctx, slides.length, index, progress, slides[index]!.tone === "lime" ? "#111111" : "#ffffff");
      await source.add(f / FPS, 1 / FPS);
      if (f % 15 === 0) onProgress(f / total);
    }
    await output.finalize();
  } finally {
    bitmaps.forEach((b) => b.close());
  }
  const buffer = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
  return buffer ? new Blob([buffer], { type: "video/mp4" }) : null;
}
