/** Where the floating Hibby button may sit: inside the screen, never over the phone's bottom menu. */
export interface Point { x: number; y: number }
export interface Bounds { width: number; height: number; /** Top edge of the bottom menu, or the viewport height when there is none. */ floor: number }

export const FAB_SIZE = 56;
export const FAB_MARGIN = 12;
export const HOLD_MS = 350;
const KEY = "hibby-fab-position";

export function clampFab(p: Point, b: Bounds, size = FAB_SIZE, margin = FAB_MARGIN): Point {
  const maxX = Math.max(margin, b.width - size - margin);
  const maxY = Math.max(margin, Math.min(b.height, b.floor) - size - margin);
  return { x: Math.min(Math.max(p.x, margin), maxX), y: Math.min(Math.max(p.y, margin), maxY) };
}

/** Default spot: bottom right, floating just above the bottom menu. */
export function defaultFab(b: Bounds): Point {
  return clampFab({ x: b.width, y: b.height }, b);
}

/** Panel next to the button: above it when there is room, otherwise below, always inside the screen. */
export function panelPlacement(fab: Point, panel: { width: number; height: number }, b: Bounds, gap = 8, margin = 8): Point {
  const floor = Math.min(b.height, b.floor);
  const x = Math.min(Math.max(fab.x + FAB_SIZE - panel.width, margin), Math.max(margin, b.width - panel.width - margin));
  const above = fab.y - gap - panel.height;
  const below = fab.y + FAB_SIZE + gap;
  const y = above >= margin ? above : below + panel.height <= floor - margin ? below : Math.max(margin, floor - margin - panel.height);
  return { x, y };
}

export function loadFab(): Point | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
  } catch { return null; }
}
export function saveFab(p: Point) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: position just isn't remembered */ }
}
