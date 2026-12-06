/**
 * Pure helpers for the big illustrated adventure map (Leaflet, CRS.Simple).
 *
 * Map coordinates are image pixels: the image pixel (px, py) is the Leaflet point
 * lat = -py, lng = px, so the image spans [[-height, 0], [0, width]]. At zoom z one
 * image pixel is 2^z screen pixels. Places are stored as x/y percent of the image, so
 * the public map and the admin board (which use the same conversion) always agree.
 */
export interface ImageSize {
  width: number;
  height: number;
}
export interface MapPoint {
  lat: number;
  lng: number;
}
export interface PercentPoint {
  x: number;
  y: number;
}
export type PixelBounds = [[number, number], [number, number]];

/** Virtual map size used before (or without) a map picture. */
export const DEFAULT_IMAGE_SIZE: ImageSize = { width: 1600, height: 900 };
/** How many zoom steps (each ×2) the child can zoom in beyond "whole map". */
export const ZOOM_STEPS = 3;
/** Place names show from this many steps in (or for the selected place). */
export const LABEL_STEPS = 1;
/** Flying to a place zooms at least this many steps in. */
export const FOCUS_STEPS = 1;
/** A scene picture covers this share of the map width. */
export const SCENE_WIDTH = 0.18;
export const SCENE_ASPECT = 16 / 9;
/** Scenes start to appear / are fully shown at these steps beyond "whole map". */
export const SCENE_FADE_START = 1.2;
export const SCENE_FADE_END = 2.2;
/** A press that moves further than this (CSS px) is a drag, not a tap. */
export const TAP_THRESHOLD = 8;
/** Pictures wider or taller than this may be slow on phones. */
export const LARGE_MAP_PX = 6000;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

export function percentToPoint(x: number, y: number, size: ImageSize): MapPoint {
  return {
    lat: -(clamp(y, 0, 100) / 100) * size.height,
    lng: (clamp(x, 0, 100) / 100) * size.width,
  };
}

/** Back to stored percentages (clamped to the picture, rounded to 0.01 %). */
export function pointToPercent(point: MapPoint, size: ImageSize): PercentPoint {
  return {
    x: round2(clamp((point.lng / size.width) * 100, 0, 100)),
    y: round2(clamp((-point.lat / size.height) * 100, 0, 100)),
  };
}

export function imageBounds(size: ImageSize): PixelBounds {
  return [
    [-size.height, 0],
    [0, size.width],
  ];
}

export function clampToImage(point: MapPoint, size: ImageSize): MapPoint {
  return { lat: clamp(point.lat, -size.height, 0), lng: clamp(point.lng, 0, size.width) };
}

/** The zoom at which the whole picture just fits in the frame. */
export function fitZoom(frame: ImageSize, size: ImageSize): number {
  if (!frame.width || !frame.height) return 0;
  return Math.log2(Math.min(frame.width / size.width, frame.height / size.height));
}

export function zoomRange(frame: ImageSize, size: ImageSize) {
  const min = fitZoom(frame, size);
  return { min, max: min + ZOOM_STEPS };
}

/**
 * Centre to use for a view at `zoom` so the frame never shows anything outside the
 * picture; along an axis where the picture is smaller than the frame it is centred.
 */
export function clampCenter(
  center: MapPoint,
  zoom: number,
  frame: ImageSize,
  size: ImageSize,
): MapPoint {
  const scale = 2 ** zoom;
  const halfW = frame.width / 2 / scale;
  const halfH = frame.height / 2 / scale;
  const lng =
    halfW * 2 >= size.width ? size.width / 2 : clamp(center.lng, halfW, size.width - halfW);
  const lat =
    halfH * 2 >= size.height ? -size.height / 2 : clamp(center.lat, -size.height + halfH, -halfH);
  return { lat, lng };
}

/** How many zoom steps (beyond "whole map") a fit to a group of places may use at most. */
export const FIT_MAX_STEPS = 2;

/**
 * The view (centre and zoom) that shows a group of places with some room around them:
 * never closer than FIT_MAX_STEPS steps in, never further out than the whole map; a single
 * place gets the usual FOCUS_STEPS close-up.
 */
export function fitView(
  points: PercentPoint[],
  frame: ImageSize,
  size: ImageSize,
): { center: MapPoint; zoom: number } {
  const min = fitZoom(frame, size);
  if (!points.length) return { center: { lat: -size.height / 2, lng: size.width / 2 }, zoom: min };
  const pixels = points.map((p) => percentToPoint(p.x, p.y, size));
  const lats = pixels.map((p) => p.lat);
  const lngs = pixels.map((p) => p.lng);
  const mid = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };
  let zoom: number;
  if (points.length === 1) zoom = min + FOCUS_STEPS;
  else {
    // Room around the places: a fifth of the group's size, at least 8 % of the picture.
    const padW = Math.max((Math.max(...lngs) - Math.min(...lngs)) * 0.2, size.width * 0.08);
    const padH = Math.max((Math.max(...lats) - Math.min(...lats)) * 0.2, size.height * 0.08);
    const w = Math.max(...lngs) - Math.min(...lngs) + padW * 2;
    const h = Math.max(...lats) - Math.min(...lats) + padH * 2;
    zoom = Math.log2(Math.min(frame.width / w, frame.height / h));
  }
  zoom = clamp(zoom, min, min + FIT_MAX_STEPS);
  return { center: clampCenter(mid, zoom, frame, size), zoom };
}

/** Where a place's scene picture goes: centred on the pin, kept inside the map. */
export function sceneBounds(x: number, y: number, size: ImageSize): PixelBounds {
  const width = Math.min(size.width, size.width * SCENE_WIDTH);
  const height = Math.min(size.height, width / SCENE_ASPECT);
  const centre = percentToPoint(x, y, size);
  const left = clamp(centre.lng - width / 2, 0, size.width - width);
  const top = clamp(centre.lat + height / 2, -size.height + height, 0);
  return [
    [top - height, left],
    [top, left + width],
  ];
}

/** Scene opacity: hidden when zoomed out, fading in smoothly as the child zooms close. */
export function sceneOpacity(zoom: number, minZoom: number): number {
  const t = clamp((zoom - minZoom - SCENE_FADE_START) / (SCENE_FADE_END - SCENE_FADE_START), 0, 1);
  return round2(t * t * (3 - 2 * t));
}

export const labelsVisible = (zoom: number, minZoom: number) =>
  zoom - minZoom >= LABEL_STEPS - 1e-6;

export function isTap(dx: number, dy: number, threshold = TAP_THRESHOLD): boolean {
  return Math.hypot(dx, dy) <= threshold;
}

export interface LabelBox {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Keeps labels in priority order and drops any that would overlap one already kept. */
export function pickLabels(boxes: LabelBox[], gap = 4): Set<string> {
  const kept: LabelBox[] = [];
  for (const box of boxes) {
    const hit = kept.some(
      (k) =>
        box.left < k.right + gap &&
        box.right > k.left - gap &&
        box.top < k.bottom + gap &&
        box.bottom > k.top - gap,
    );
    if (!hit) kept.push(box);
  }
  return new Set(kept.map((k) => k.id));
}

/** The visible part of the map in percent of the picture, for the mini-map. */
export function visiblePercent(
  view: { north: number; south: number; west: number; east: number },
  size: ImageSize,
) {
  const a = pointToPercent({ lat: view.north, lng: view.west }, size);
  const b = pointToPercent({ lat: view.south, lng: view.east }, size);
  return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
}

export const isLargeMap = (size: ImageSize) =>
  size.width > LARGE_MAP_PX || size.height > LARGE_MAP_PX;
