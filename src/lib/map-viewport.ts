/**
 * Pure pan & zoom math for the interactive adventure map.
 *
 * The map content has exactly the frame's size at zoom 1 (the frame uses the image's
 * own aspect ratio). A view is applied as `translate(x, y) scale(scale)` with the
 * transform origin at the content's top-left corner, so a content point (cx, cy)
 * appears on screen at (x + cx * scale, y + cy * scale).
 */
export interface View {
  scale: number;
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
/** Zoom factor of one "+"/"−" press, double-tap or keyboard step. */
export const ZOOM_STEP = 1.6;
/** Zoom used when flying to a tapped pin. */
export const FOCUS_ZOOM = 2;
/** From this zoom on, place names are shown next to the pins. */
export const LABEL_ZOOM = 1.6;
/** A press that moves further than this (in CSS pixels) is a drag, not a tap. */
export const TAP_THRESHOLD = 8;

export const IDENTITY: View = { scale: 1, x: 0, y: 0 };

const clampNumber = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function clampScale(scale: number, min = MIN_ZOOM, max = MAX_ZOOM): number {
  return clampNumber(scale, min, max);
}

/** Keeps the zoom in range and the frame always covered by the map (it can never be dragged away). */
export function clampView(view: View, frame: Size, min = MIN_ZOOM, max = MAX_ZOOM): View {
  const scale = clampScale(view.scale, min, max);
  return {
    scale,
    x: clampNumber(view.x, frame.width - frame.width * scale, 0),
    y: clampNumber(view.y, frame.height - frame.height * scale, 0),
  };
}

/** Zooms to `scale` while the content point under the screen point (px, py) stays under it. */
export function zoomAt(view: View, scale: number, px: number, py: number, frame: Size): View {
  const next = clampScale(scale);
  const cx = (px - view.x) / view.scale;
  const cy = (py - view.y) / view.scale;
  return clampView({ scale: next, x: px - cx * next, y: py - cy * next }, frame);
}

export function panBy(view: View, dx: number, dy: number, frame: Size): View {
  return clampView({ ...view, x: view.x + dx, y: view.y + dy }, frame);
}

/**
 * Two-finger pinch: the content point that was between the fingers at the start
 * follows the current midpoint, and the zoom follows the finger distance.
 */
export function pinchView(
  start: View,
  startMid: { x: number; y: number },
  startDistance: number,
  mid: { x: number; y: number },
  distance: number,
  frame: Size,
): View {
  const scale = clampScale(start.scale * (distance / Math.max(1, startDistance)));
  const cx = (startMid.x - start.x) / start.scale;
  const cy = (startMid.y - start.y) / start.scale;
  return clampView({ scale, x: mid.x - cx * scale, y: mid.y - cy * scale }, frame);
}

/** View that centres the map point (xPercent, yPercent) in the frame at `scale` (clamped at the edges). */
export function centerOn(xPercent: number, yPercent: number, scale: number, frame: Size): View {
  const s = clampScale(scale);
  return clampView(
    {
      scale: s,
      x: frame.width / 2 - (xPercent / 100) * frame.width * s,
      y: frame.height / 2 - (yPercent / 100) * frame.height * s,
    },
    frame,
  );
}

/** Where a pin at (xPercent, yPercent) of the image appears in the frame. */
export function pinOnScreen(view: View, xPercent: number, yPercent: number, frame: Size) {
  return {
    x: view.x + (xPercent / 100) * frame.width * view.scale,
    y: view.y + (yPercent / 100) * frame.height * view.scale,
  };
}

/** Pins and labels are counter-scaled so they keep the same on-screen size at every zoom. */
export const counterScale = (view: View) => 1 / view.scale;

export function isTap(dx: number, dy: number, threshold = TAP_THRESHOLD): boolean {
  return Math.hypot(dx, dy) <= threshold;
}

export const labelsVisible = (scale: number) => scale >= LABEL_ZOOM - 1e-6;

/** The visible part of the map, in percent of the image, for the mini-map. */
export function visibleArea(view: View, frame: Size) {
  return {
    left: Math.max(0, -view.x / (frame.width * view.scale)) * 100,
    top: Math.max(0, -view.y / (frame.height * view.scale)) * 100,
    width: 100 / view.scale,
    height: 100 / view.scale,
  };
}

/** Keeps the same part of the map in view when the frame is resized. */
export function resizeView(view: View, from: Size, to: Size): View {
  if (!from.width || !from.height) return clampView(view, to);
  return clampView(
    {
      scale: view.scale,
      x: view.x * (to.width / from.width),
      y: view.y * (to.height / from.height),
    },
    to,
  );
}

/** Interpolates two views for smooth animated moves (t from 0 to 1). */
export function mixViews(a: View, b: View, t: number): View {
  return {
    scale: a.scale + (b.scale - a.scale) * t,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Fling velocity after `ms` milliseconds of friction (px per ms). */
export function decayVelocity(velocity: number, ms: number, friction = 0.94): number {
  return velocity * Math.pow(friction, ms / 16);
}
