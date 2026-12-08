/** Lighter copy of a large video, made in the browser, so the AI-check can watch it. Same length, so timestamps still match. */

/** Largest original the AI-check takes as is; above this a lighter copy is made first. */
export const AI_DIRECT_MAX_BYTES = 32 * 1024 * 1024;
const TARGET_BYTES = 26 * 1024 * 1024;
const AUDIO_BITRATE = 64_000;
const MIN_VIDEO = 250_000, MAX_VIDEO = 3_000_000;
/** Long side of the copy: 720p, so small subtitles stay sharp enough for the AI to read letter by letter. */
const LONG_SIDE = 1280;

export const needsLightCopy = (sizeBytes: number | null | undefined) => (sizeBytes ?? 0) > AI_DIRECT_MAX_BYTES;

/** Size and bitrate for the copy. `ok` is false when even the lowest quality would stay too large (very long videos). */
export function lightPlan(durationSec: number, width: number, height: number) {
  const d = Math.max(1, durationSec);
  const videoBitrate = Math.round(Math.min(MAX_VIDEO, Math.max(MIN_VIDEO, (TARGET_BYTES * 8) / d - AUDIO_BITRATE)));
  const estimate = ((videoBitrate + AUDIO_BITRATE) * d) / 8;
  const scale = Math.min(1, LONG_SIDE / Math.max(width, height, 1));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { videoBitrate, audioBitrate: AUDIO_BITRATE, width: even(width), height: even(height), ok: estimate <= AI_DIRECT_MAX_BYTES * 0.9 };
}

/** Makes the lighter copy. Tries to read the original in pieces; if the storage refuses that, downloads it whole first. */
export async function makeLightCopy(url: string, onProgress: (fraction: number) => void): Promise<Blob> {
  const mb = await import("mediabunny");
  const convert = async (source: InstanceType<typeof mb.UrlSource> | InstanceType<typeof mb.BlobSource>) => {
    const input = new mb.Input({ source, formats: mb.ALL_FORMATS });
    try {
      const track = await input.getPrimaryVideoTrack();
      if (!track) throw new Error("In dit bestand is geen videobeeld gevonden.");
      const plan = lightPlan(await input.computeDuration(), track.displayWidth, track.displayHeight);
      if (!plan.ok) throw new Error("Deze video is te lang voor de AI-check.");
      const output = new mb.Output({ format: new mb.Mp4OutputFormat(), target: new mb.BufferTarget() });
      const conversion = await mb.Conversion.init({
        input, output,
        video: { width: plan.width, height: plan.height, fit: "contain", bitrate: plan.videoBitrate, frameRate: 30 },
        audio: { bitrate: plan.audioBitrate, numberOfChannels: 1 },
      });
      if (!conversion.isValid) throw new Error("Deze browser kan de video niet verkleinen. Probeer het in Chrome of Edge.");
      conversion.onProgress = (p) => onProgress(p);
      await conversion.execute();
      const buffer = output.target.buffer;
      if (!buffer) throw new Error("Verkleinen is mislukt.");
      return new Blob([buffer]);
    } finally { input.dispose(); }
  };
  if (typeof VideoEncoder === "undefined") throw new Error("Deze browser kan de video niet verkleinen. Probeer het in Chrome of Edge.");
  try { return await convert(new mb.UrlSource(url)); }
  catch (e) {
    // Only a blocked/failed read falls back to a full download; real conversion errors are shown as they are.
    if (!(e instanceof TypeError)) throw e;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Video kon niet worden opgehaald.");
    onProgress(0);
    return convert(new mb.BlobSource(await res.blob()));
  }
}
