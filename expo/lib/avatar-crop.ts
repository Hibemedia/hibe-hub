/** The largest zoom of the round crop. */
export const CROP_MAX_ZOOM = 4;
/** The stored profile photo's size in pixels, as on the website. */
export const AVATAR_SIZE = 256;

/** How far the photo may be moved (from centre) on one axis while it still covers the frame. */
export function cropLimit(side: number, shortSide: number, frame: number, scale: number): number {
  "worklet";
  return Math.max(0, ((side / shortSide) * frame * scale - frame) / 2);
}

/** The square of the photo, in its own pixels, that sits inside the frame at this zoom and position. */
export function cropRect(width: number, height: number, frame: number, scale: number, x: number, y: number) {
  const short = Math.min(width, height);
  const zoom = Math.min(CROP_MAX_ZOOM, Math.max(1, scale));
  const perPixel = (frame / short) * zoom;
  const size = Math.min(short, Math.round(frame / perPixel));
  const at = (side: number, offset: number) => {
    const limit = cropLimit(side, short, frame, zoom);
    const moved = Math.min(limit, Math.max(-limit, offset));
    return Math.min(side - size, Math.max(0, Math.round(side / 2 - moved / perPixel - size / 2)));
  };
  return { originX: at(width, x), originY: at(height, y), width: size, height: size };
}

/** Up to two initials from a name or e-mail address, as on the website. */
export function initials(name: string): string {
  return (
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s.charAt(0).toLocaleUpperCase("nl-NL"))
      .join("") || "?"
  );
}
