import {
  AlphaType,
  ClipOp,
  ColorType,
  ImageFormat,
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkTypeface,
} from "@shopify/react-native-skia";
import { Asset } from "expo-asset";

import { apiFetch } from "@/lib/lovable-api";
import type { ResultsCard } from "@/lib/share-card-data";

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
const LINE = "#2a2a2a";
// Instagram lays its own buttons over the top and bottom of a story: no text or logo there.
const SAFE = 250;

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
  if (logo) cover(canvas, logo, 80, SAFE + 12, 96, 96, 48);
  if (name) {
    const room = W - 160 - (logo ? 124 : 0);
    const [line] = wrap(name, 1, (l) => widthOf(nameFont, l) <= room);
    if (line) canvas.drawText(line, logo ? 204 : 80, SAFE + 76, ink(WHITE), nameFont);
  }

  // Middle: the video itself, when there is a cover.
  if (thumb) cover(canvas, thumb, (W - 338) / 2, 420, 338, 600, 36);
  const top = thumb ? 1100 : 760;

  centered(plain(card.kicker), Skia.Font(bold, 40), top, LIME);
  let size = 190;
  let numberFont = Skia.Font(bold, size);
  while (widthOf(numberFont, card.number) > W - 160 && size > 80)
    numberFont = Skia.Font(bold, (size -= 10));
  centered(card.number, numberFont, top + 170, WHITE);
  centered(plain(card.unit), Skia.Font(medium, 48), top + 232, MUTED);

  const titleFont = Skia.Font(bold, 46);
  let y = top + 322;
  for (const line of wrap(
    plain(card.title),
    2,
    (l) => widthOf(titleFont, l) <= W - 200,
  )) {
    centered(line, titleFont, y, WHITE);
    y += 58;
  }
  centered(plain(card.channel), Skia.Font(medium, 36), y + 4, MUTED);

  credit(canvas, medium, mark, null);
  return cardPng(snapshot(surface));
}

type Faces = { bold: SkTypeface; medium: SkTypeface };

function ink(color: string) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  return p;
}

/** "made by HIBE", small, on the last line above Instagram's own buttons; centred, or from `left`. */
function credit(canvas: SkCanvas, medium: SkTypeface, mark: SkImage | null, left: number | null) {
  const text = "made by";
  const font = Skia.Font(medium, 28);
  const textWidth = font.measureText(text).width;
  const markWidth = mark ? 96 : 0;
  const markHeight = mark ? (markWidth * mark.height()) / mark.width() : 0;
  const whole = textWidth + (mark ? 14 + markWidth : font.measureText(" HIBE").width);
  const start = left ?? (W - whole) / 2;
  const baseline = H - SAFE - 20;
  canvas.drawText(mark ? text : `${text} HIBE`, start, baseline, ink(MUTED), font);
  if (!mark) return;
  const p = Skia.Paint();
  p.setAntiAlias(true);
  canvas.drawImageRect(
    mark,
    Skia.XYWHRect(0, 0, mark.width(), mark.height()),
    Skia.XYWHRect(start + textWidth + 14, baseline - markHeight * 0.72, markWidth, markHeight),
    p,
  );
}

function surfaceFor() {
  const surface = Skia.Surface.MakeOffscreen(W, H) ?? Skia.Surface.Make(W, H);
  if (!surface) throw new Error("surface");
  return surface;
}

function snapshot(surface: ReturnType<typeof surfaceFor>): SkImage {
  surface.flush();
  const shot = surface.makeImageSnapshot();
  return shot.makeNonTextureImage() ?? shot;
}

/** The finished card as a PNG. */
export function cardPng(image: SkImage): Uint8Array {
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

/** A plain black phone seen from the front, tilted, with the picture filling its screen. Drawn here: no maker's mark. */
function phone(canvas: SkCanvas, picture: SkImage, cx: number, cy: number, w: number, h: number, degrees: number) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const round = (rx: number, ry: number, rw: number, rh: number, r: number) => Skia.RRectXY(Skia.XYWHRect(rx, ry, rw, rh), r, r);
  canvas.save();
  canvas.rotate(degrees, cx, cy);
  // Side buttons, behind the body.
  const button = ink("#1c1c1c");
  canvas.drawRRect(round(x - 5, y + 150, 10, 46, 4), button);
  canvas.drawRRect(round(x - 5, y + 216, 10, 78, 4), button);
  canvas.drawRRect(round(x + w - 5, y + 196, 10, 112, 4), button);
  canvas.drawRRect(round(x, y, w, h, 60), ink("#000000"));
  // One fine edge, so the black body stands off the dark card.
  const edge = ink("#3a3a3a");
  edge.setStyle(PaintStyle.Stroke);
  edge.setStrokeWidth(3);
  canvas.drawRRect(round(x + 1.5, y + 1.5, w - 3, h - 3, 58.5), edge);
  cover(canvas, picture, x + 13, y + 13, w - 26, h - 26, 47);
  canvas.drawRRect(round(cx - 46, y + 30, 92, 27, 13.5), ink("#000000"));
  canvas.restore();
}

/** Draws the results card: client and period, the total views, the best video in a phone, one row of figures. */
export async function drawResultsCard(card: ResultsCard): Promise<SkImage> {
  const [{ bold, medium }, logo, coverImage, mark]: [Faces, SkImage | null, SkImage | null, SkImage | null] = await Promise.all([
    typefaces(),
    picture(card.logo),
    picture(card.best?.cover ?? null),
    wordmark(),
  ]);
  const surface = surfaceFor();
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color(INK));
  const LEFT = 80;
  const widthOf = (font: SkFont, text: string) => font.measureText(text).width;
  /** The largest size from `size` down at which the text fits `room`. */
  const fitted = (text: string, size: number, room: number, least: number) => {
    let font = Skia.Font(bold, size);
    while (widthOf(font, text) > room && size > least) font = Skia.Font(bold, (size -= 6));
    return font;
  };

  // Whose results, and of when.
  const name = plain(card.clientName ?? "");
  const period = plain(card.period);
  const textLeft = logo ? LEFT + 96 + 28 : LEFT;
  if (logo) cover(canvas, logo, LEFT, SAFE + 12, 96, 96, 48);
  if (name) {
    const nameFont = Skia.Font(bold, 44);
    const [line] = wrap(name, 1, (l) => widthOf(nameFont, l) <= W - LEFT - textLeft);
    if (line) canvas.drawText(line, textLeft, SAFE + 54, ink(WHITE), nameFont);
  }
  if (period) canvas.drawText(period, textLeft, name ? SAFE + 102 : SAFE + 72, ink(MUTED), Skia.Font(medium, 36));

  // The total of all channels.
  const withPhone = !!coverImage;
  if (card.views) {
    const base = withPhone ? 548 : 800;
    canvas.drawText(card.views, LEFT - 6, base, ink(WHITE), fitted(card.views, withPhone ? 180 : 230, W - LEFT * 2, 90));
    canvas.drawText("weergaven", LEFT, base + (withPhone ? 62 : 80), ink(MUTED), Skia.Font(medium, 48));
  }

  // The best video: the phone on the right, its figures beside it.
  if (coverImage) phone(canvas, coverImage, 770, 1030, 366, 760, 6);
  if (card.best) {
    const top = withPhone ? 960 : card.views ? 1090 : 760;
    canvas.drawText("Best bekeken", LEFT, top, ink(LIME), Skia.Font(bold, 42));
    canvas.drawText(card.best.views, LEFT - 3, top + 116, ink(WHITE), fitted(card.best.views, 110, withPhone ? 440 : W - LEFT * 2, 60));
    canvas.drawText("weergaven", LEFT, top + 168, ink(MUTED), Skia.Font(medium, 36));
    const channelFont = Skia.Font(medium, 36);
    const [channel] = wrap(plain(card.best.channel), 1, (l) => widthOf(channelFont, l) <= (withPhone ? 440 : W - LEFT * 2));
    if (channel) canvas.drawText(channel, LEFT, top + 220, ink(WHITE), channelFont);
  }

  // One row of figures under a fine line.
  if (card.stats.length > 0) {
    const line = ink(LINE);
    line.setStrokeWidth(2);
    canvas.drawLine(LEFT, 1446, W - LEFT, 1446, line);
    const column = (W - LEFT * 2) / card.stats.length;
    card.stats.forEach((stat, i) => {
      const x = LEFT + i * column;
      canvas.drawText(stat.value, x, 1522, ink(WHITE), fitted(stat.value, 60, column - 24, 36));
      canvas.drawText(plain(stat.label), x, 1566, ink(MUTED), Skia.Font(medium, 32));
    });
  }

  credit(canvas, medium, mark, LEFT);
  return snapshot(surface);
}
