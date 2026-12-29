import { requireOptionalNativeModule } from "expo";
import { Image, type ImageProps } from "expo-image";
import { Platform } from "react-native";

// A still from a video that has no cover of its own. The phone reads one small frame from the video; the web
// preview lets the browser show the first frame. Nothing is stored anywhere but this phone's memory.
export type Still = { kind: "image"; source: NonNullable<ImageProps["source"]> } | { kind: "video"; url: string };

// The video module is native code: an installed app from before it was added has none.
const video =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoVideo") ? (require("expo-video") as typeof import("expo-video")) : null;

const KEPT = 60;
const WEB_LINK_MS = 4 * 60_000;
const stills = new Map<string, Promise<Still | null>>();

// Two at a time, so a long list never opens a dozen videos at once.
let running = 0;
const waiting: (() => void)[] = [];
async function inTurn<T>(job: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function frameOf(url: string): Promise<Still | null> {
  if (!video) return null;
  const player = video.createVideoPlayer(url);
  try {
    player.muted = true;
    if (player.status !== "readyToPlay") {
      await new Promise<void>((ready, failed) => {
        const done = (act: () => void) => {
          clearTimeout(timer);
          sub.remove();
          act();
        };
        const sub = player.addListener("statusChange", ({ status }) => {
          if (status === "readyToPlay") done(ready);
          else if (status === "error") done(() => failed(new Error("video not readable")));
        });
        const timer = setTimeout(() => done(() => failed(new Error("video took too long"))), 15_000);
      });
    }
    const [frame] = await player.generateThumbnailsAsync(0.5, { maxWidth: 270 });
    return frame ? { kind: "image", source: frame } : null;
  } finally {
    player.release();
  }
}

/** One still per key, read once; a failed read is tried again the next time the row appears. */
export function stillFor(key: string, link: () => Promise<string | null>): Promise<Still | null> {
  const known = stills.get(key);
  if (known) {
    // Most recently used last, so the oldest falls off first.
    stills.delete(key);
    stills.set(key, known);
    return known;
  }
  const read = inTurn(async (): Promise<Still | null> => {
    const url = await link();
    if (!url || !/^https?:\/\//i.test(url)) return null;
    return Platform.OS === "web" ? { kind: "video", url } : frameOf(url);
  }).catch(() => null);
  stills.set(key, read);
  if (stills.size > KEPT) {
    const oldest = stills.keys().next().value;
    if (oldest !== undefined) stills.delete(oldest);
  }
  void read.then((still) => {
    if (stills.get(key) !== read) return;
    if (!still) stills.delete(key);
    // A watch link is short-lived; the web preview asks for a new one after a few minutes.
    else if (still.kind === "video") setTimeout(() => stills.get(key) === read && stills.delete(key), WEB_LINK_MS);
  });
  return read;
}

/** On sign-out: the next person on this phone must not find the previous one's images. */
export function forgetStills(): void {
  stills.clear();
  if (Platform.OS === "web") return;
  void Image.clearMemoryCache().catch(() => undefined);
  void Image.clearDiskCache().catch(() => undefined);
}
