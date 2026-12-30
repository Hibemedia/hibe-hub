import {
  AlphaType,
  ClipOp,
  ColorType,
  ImageFormat,
  Skia,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkTypeface,
} from "@shopify/react-native-skia";
import { Asset } from "expo-asset";

import { apiFetch } from "@/lib/lovable-api";

/** What one shareable card says: a top video or a milestone, with the client's own logo and a small "made by HIBE". */
export type ShareCard = {
  /** "Mijlpaal gehaald" or "Best bekeken video" */
  kicker: string;
  /** "100.000" */
  number: string;
  /** "weergaven" */
  unit: string;
  title: string;
  channel: string;
  clientName: string | null;
  /** Paths on our own API (asked for with this phone's sign-in) or https links; a missing image is left out. */
  logo: string | null;
  thumb: string | null;
};

// Instagram Stories size; LinkedIn takes it as a portrait image.
const W = 1080;
const H = 1920;
const INK = "#0d0d0d";
const WHITE = "#ffffff";
const MUTED = "#a0a0a0";
const LIME = "#C8F135";

let faces: Promise<{ bold: SkTypeface; medium: SkTypeface }> | null = null;
async function face(module: number): Promise<SkTypeface> {
  const asset = Asset.fromModule(module);
  await asset.downloadAsync();
  const made = Skia.Typeface.MakeFreeTypeFaceFromData(
    await Skia.Data.fromURI(asset.localUri ?? asset.uri),
  );
  if (!made) throw new Error("font");
  return made;
}
function typefaces() {
  faces ??= Promise.all([
    face(
      require("@expo-google-fonts/urbanist/800ExtraBold/Urbanist_800ExtraBold.ttf") as number,
    ),
    face(
      require("@expo-google-fonts/urbanist/500Medium/Urbanist_500Medium.ttf") as number,
    ),
  ]).then(([bold, medium]) => ({ bold, medium }));
  faces.catch(() => {
    faces = null;
  });
  return faces;
}

async function picture(ref: string | null): Promise<SkImage | null> {
  if (!ref) return null;
  try {
    const own = ref.startsWith("/");
    if (!own && !/^https:\/\//i.test(ref)) return null;
    const res = own ? await apiFetch(ref) : await fetch(ref);
    if (!res.ok) return null;
    return Skia.Image.MakeImageFromEncoded(
      Skia.Data.fromBytes(new Uint8Array(await res.arrayBuffer())),
    );
  } catch {
    // The card is still worth sharing without this image.
    return null;
  }
}

async function wordmark(): Promise<SkImage | null> {
  try {
    const asset = Asset.fromModule(require("../assets/wordmark.png") as number);
    await asset.downloadAsync();
    return Skia.Image.MakeImageFromEncoded(
      await Skia.Data.fromURI(asset.localUri ?? asset.uri),
    );
  } catch {
    return null;
  }
}

/** The brand font has no emoji or other scripts: those would draw as empty boxes. */
export function plain(text: string): string {
  return text
    .replace(/[^\u0020-\u024F\u2010-\u2027\u2030-\u203A\u20AC]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Breaks text into at most `max` lines that fit `width`; the last line ends in … when words are left over. */
export function wrap(
  text: string,
  max: number,
  fits: (line: string) => boolean,
): string[] {
  const words = text.split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : (words[i] ?? "");
    if (fits(next) || !line) {
      line = next;
      continue;
    }
    if (lines.length === max - 1) {
      while (line && !fits(`${line}…`)) line = line.slice(0, -1).trimEnd();
      lines.push(`${line}…`);
      return lines;
    }
    lines.push(line);
    line = words[i] ?? "";
  }
  if (line) {
    // One word wider than the card.
    if (!fits(line)) {
      while (line && !fits(`${line}…`)) line = line.slice(0, -1);
      line = `${line}…`;
    }
    lines.push(line);
  }
  return lines;
}

function cover(
  canvas: SkCanvas,
  image: SkImage,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  const scale = Math.max(w / image.width(), h / image.height());
  const sw = w / scale;
  const sh = h / scale;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  canvas.save();
  canvas.clipRRect(
    Skia.RRectXY(Skia.XYWHRect(x, y, w, h), radius, radius),
    ClipOp.Intersect,
    true,
  );
  canvas.drawImageRect(
    image,
    Skia.XYWHRect((image.width() - sw) / 2, (image.height() - sh) / 2, sw, sh),
    Skia.XYWHRect(x, y, w, h),
    paint,
  );
  canvas.restore();
}

/** Draws the card and returns it as a PNG. */
export async function drawShareCard(card: ShareCard): Promise<Uint8Array> {
  const [{ bold, medium }, logo, thumb, mark] = await Promise.all([
    typefaces(),
    picture(card.logo),
    picture(card.thumb),
    wordmark(),
  ]);
  const surface = Skia.Surface.MakeOffscreen(W, H) ?? Skia.Surface.Make(W, H);
  if (!surface) throw new Error("surface");
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color(INK));

  const ink = (color: string) => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(color));
    return p;
  };
  const widthOf = (font: SkFont, text: string) => font.measureText(text).width;
  const centered = (
    text: string,
    font: SkFont,
    baseline: number,
    color: string,
  ) =>
    canvas.drawText(
      text,
      (W - widthOf(font, text)) / 2,
      baseline,
      ink(color),
      font,
    );

  // Top: whose result this is.
  const name = plain(card.clientName ?? "");
  const nameFont = Skia.Font(bold, 44);
  if (logo) cover(canvas, logo, 80, 96, 120, 120, 28);
  if (name) {
    const room = W - 160 - (logo ? 152 : 0);
    const [line] = wrap(name, 1, (l) => widthOf(nameFont, l) <= room);
    if (line) canvas.drawText(line, logo ? 232 : 80, 172, ink(WHITE), nameFont);
  }

  // Middle: the video itself, when there is a cover.
  if (thumb) cover(canvas, thumb, (W - 461) / 2, 280, 461, 820, 40);
  const top = thumb ? 1180 : 760;

  centered(plain(card.kicker), Skia.Font(bold, 40), top, LIME);
  let size = 190;
  let numberFont = Skia.Font(bold, size);
  while (widthOf(numberFont, card.number) > W - 160 && size > 80)
    numberFont = Skia.Font(bold, (size -= 10));
  centered(card.number, numberFont, top + 180, WHITE);
  centered(plain(card.unit), Skia.Font(medium, 52), top + 250, MUTED);

  const titleFont = Skia.Font(bold, 46);
  let y = top + 345;
  for (const line of wrap(
    plain(card.title),
    2,
    (l) => widthOf(titleFont, l) <= W - 200,
  )) {
    centered(line, titleFont, y, WHITE);
    y += 58;
  }
  centered(plain(card.channel), Skia.Font(medium, 38), y + 8, MUTED);

  // Bottom: small credit.
  const credit = "made by";
  const creditFont = Skia.Font(medium, 34);
  const creditWidth = widthOf(creditFont, credit);
  const markWidth = mark ? 120 : 0;
  const markHeight = mark ? (markWidth * mark.height()) / mark.width() : 0;
  const start =
    (W - creditWidth - (mark ? 18 + markWidth : widthOf(creditFont, " HIBE"))) /
    2;
  canvas.drawText(
    mark ? credit : `${credit} HIBE`,
    start,
    1826,
    ink(MUTED),
    creditFont,
  );
  if (mark) {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    canvas.drawImageRect(
      mark,
      Skia.XYWHRect(0, 0, mark.width(), mark.height()),
      Skia.XYWHRect(
        start + creditWidth + 18,
        1826 - markHeight * 0.72,
        markWidth,
        markHeight,
      ),
      p,
    );
  }

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  const image = snapshot.makeNonTextureImage() ?? snapshot;
  const bytes = image.encodeToBytes(ImageFormat.PNG, 100);
  if (!bytes?.length) {
    // Some surfaces only give their pixels back raw.
    const raw = image.readPixels(0, 0, {
      width: W,
      height: H,
      colorType: ColorType.RGBA_8888,
      alphaType: AlphaType.Unpremul,
    });
    throw new Error(raw ? "encode" : "pixels");
  }
  return bytes;
}
