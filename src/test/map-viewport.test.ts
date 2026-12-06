import { describe, expect, it } from "vitest";
import {
  IDENTITY,
  MAX_ZOOM,
  centerOn,
  clampView,
  counterScale,
  decayVelocity,
  isTap,
  labelsVisible,
  panBy,
  pinOnScreen,
  pinchView,
  resizeView,
  visibleArea,
  zoomAt,
} from "@/lib/map-viewport";

const frame = { width: 1600, height: 900 };

describe("clamping", () => {
  it("keeps the zoom between 1× and 4×", () => {
    expect(clampView({ scale: 0.4, x: 0, y: 0 }, frame).scale).toBe(1);
    expect(clampView({ scale: 9, x: 0, y: 0 }, frame).scale).toBe(MAX_ZOOM);
  });
  it("never lets the map be dragged out of the frame", () => {
    expect(clampView({ scale: 1, x: 120, y: -80 }, frame)).toEqual(IDENTITY);
    expect(clampView({ scale: 2, x: 50, y: 40 }, frame)).toEqual({ scale: 2, x: 0, y: 0 });
    expect(clampView({ scale: 2, x: -5000, y: -5000 }, frame)).toEqual({
      scale: 2,
      x: -1600,
      y: -900,
    });
    expect(panBy({ scale: 2, x: -100, y: -100 }, 60, -30, frame)).toEqual({
      scale: 2,
      x: -40,
      y: -130,
    });
  });
});

describe("zoom toward a point", () => {
  it("keeps the map point under the cursor in place", () => {
    const start = { scale: 1.5, x: -200, y: -100 };
    const cursor = { x: 700, y: 400 };
    const before = { x: (cursor.x - start.x) / start.scale, y: (cursor.y - start.y) / start.scale };
    const next = zoomAt(start, 3, cursor.x, cursor.y, frame);
    expect(next.scale).toBe(3);
    expect(next.x + before.x * next.scale).toBeCloseTo(cursor.x);
    expect(next.y + before.y * next.scale).toBeCloseTo(cursor.y);
  });
  it("clamps at the edges and back to the whole map at 1×", () => {
    expect(zoomAt(IDENTITY, 2, 0, 0, frame)).toEqual({ scale: 2, x: 0, y: 0 });
    expect(zoomAt({ scale: 3, x: -900, y: -700 }, 1, 100, 100, frame)).toEqual(IDENTITY);
  });
  it("pinches around the point between the fingers", () => {
    const next = pinchView(IDENTITY, { x: 800, y: 450 }, 100, { x: 800, y: 450 }, 200, frame);
    expect(next).toEqual({ scale: 2, x: -800, y: -450 });
    // Moving both fingers pans at the same time.
    const moved = pinchView(IDENTITY, { x: 800, y: 450 }, 100, { x: 900, y: 450 }, 200, frame);
    expect(moved.x).toBe(-700);
  });
});

describe("pins", () => {
  it("stay on their image position at every zoom level", () => {
    for (const scale of [1, 1.6, 2, 3.3, 4]) {
      const view = centerOn(25, 60, scale, frame);
      const pin = pinOnScreen(view, 25, 60, frame);
      // The same image point, computed from the transform directly.
      expect(pin.x).toBeCloseTo(view.x + 0.25 * frame.width * view.scale);
      expect(pin.y).toBeCloseTo(view.y + 0.6 * frame.height * view.scale);
      expect(counterScale(view) * view.scale).toBeCloseTo(1);
    }
    expect(pinOnScreen(IDENTITY, 50, 50, frame)).toEqual({ x: 800, y: 450 });
  });
  it("are centred when flown to, unless the map edge is in the way", () => {
    const view = centerOn(40, 50, 2, frame);
    expect(pinOnScreen(view, 40, 50, frame)).toEqual({ x: 800, y: 450 });
    const corner = centerOn(2, 3, 2, frame);
    expect(corner).toEqual({ scale: 2, x: 0, y: 0 });
  });
  it("show names only when zoomed in", () => {
    expect(labelsVisible(1)).toBe(false);
    expect(labelsVisible(1.59)).toBe(false);
    expect(labelsVisible(1.6)).toBe(true);
    expect(labelsVisible(4)).toBe(true);
  });
});

describe("tap or drag", () => {
  it("treats moves up to 8px as a tap", () => {
    expect(isTap(0, 0)).toBe(true);
    expect(isTap(5, 6)).toBe(true);
    expect(isTap(6, 6)).toBe(false);
    expect(isTap(0, -9)).toBe(false);
  });
});

describe("mini-map and resizing", () => {
  it("reports the visible part of the map", () => {
    expect(visibleArea(IDENTITY, frame)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
    const area = visibleArea({ scale: 2, x: -800, y: -450 }, frame);
    expect(area).toEqual({ left: 25, top: 25, width: 50, height: 50 });
  });
  it("keeps the same part in view when the frame changes size", () => {
    const view = resizeView({ scale: 2, x: -800, y: -450 }, frame, { width: 800, height: 450 });
    expect(view).toEqual({ scale: 2, x: -400, y: -225 });
  });
  it("slows a fling down over time", () => {
    expect(decayVelocity(1, 0)).toBe(1);
    expect(decayVelocity(1, 160)).toBeLessThan(0.6);
  });
});
