import { describe, expect, it } from "vitest";
import {
  SCENE_WIDTH,
  ZOOM_STEPS,
  clampCenter,
  clampToImage,
  fitZoom,
  imageBounds,
  isLargeMap,
  isTap,
  labelsVisible,
  percentToPoint,
  pickLabels,
  pointToPercent,
  sceneBounds,
  sceneOpacity,
  visiblePercent,
  zoomRange,
} from "@/lib/big-map";

const map4k = { width: 3840, height: 2160 };

describe("percent ↔ image coordinates", () => {
  it("maps stored percentages to image pixels (y grows downwards)", () => {
    expect(percentToPoint(0, 0, map4k)).toEqual({ lat: -0, lng: 0 });
    expect(percentToPoint(50, 50, map4k)).toEqual({ lat: -1080, lng: 1920 });
    expect(percentToPoint(100, 100, map4k)).toEqual({ lat: -2160, lng: 3840 });
    expect(imageBounds(map4k)).toEqual([
      [-2160, 0],
      [0, 3840],
    ]);
  });
  it("round-trips, so the admin board and the site agree", () => {
    for (const [x, y] of [
      [12.5, 87.25],
      [33.33, 66.67],
      [0, 100],
      [99.99, 0.01],
    ] as const) {
      for (const size of [map4k, { width: 8192, height: 4608 }, { width: 1600, height: 900 }]) {
        expect(pointToPercent(percentToPoint(x, y, size), size)).toEqual({ x, y });
      }
    }
  });
  it("clamps clicks outside the picture to its edge", () => {
    expect(pointToPercent({ lat: 50, lng: -20 }, map4k)).toEqual({ x: 0, y: 0 });
    expect(pointToPercent({ lat: -9999, lng: 9999 }, map4k)).toEqual({ x: 100, y: 100 });
    expect(clampToImage({ lat: 10, lng: 5000 }, map4k)).toEqual({ lat: 0, lng: 3840 });
  });
});

describe("zoom range and bounds clamping", () => {
  it("min zoom fits the whole map, max zoom is three steps in", () => {
    expect(fitZoom({ width: 960, height: 540 }, map4k)).toBe(-2);
    const range = zoomRange({ width: 960, height: 540 }, map4k);
    expect(range).toEqual({ min: -2, max: -2 + ZOOM_STEPS });
    // A taller phone frame: the width decides.
    expect(fitZoom({ width: 480, height: 360 }, map4k)).toBe(-3);
  });
  it("never lets the view leave the picture", () => {
    const frame = { width: 960, height: 540 };
    // At zoom -1 the frame shows 1920 × 1080 image pixels.
    expect(clampCenter({ lat: 0, lng: 0 }, -1, frame, map4k)).toEqual({ lat: -540, lng: 960 });
    expect(clampCenter({ lat: -5000, lng: 9000 }, -1, frame, map4k)).toEqual({
      lat: -1620,
      lng: 2880,
    });
    expect(clampCenter({ lat: -700, lng: 1500 }, -1, frame, map4k)).toEqual({
      lat: -700,
      lng: 1500,
    });
    // Whole map in view: always centred.
    expect(clampCenter({ lat: -10, lng: 10 }, -2, frame, map4k)).toEqual({ lat: -1080, lng: 1920 });
  });
  it("reports the visible part for the mini-map", () => {
    expect(visiblePercent({ north: -540, south: -1620, west: 960, east: 2880 }, map4k)).toEqual({
      left: 25,
      top: 25,
      width: 50,
      height: 50,
    });
  });
});

describe("zoom-to-reveal scenes", () => {
  it("are 18% of the map wide, 16:9, centred on the pin and kept inside the map", () => {
    const [[south, west], [north, east]] = sceneBounds(50, 50, map4k);
    expect(east - west).toBeCloseTo(map4k.width * SCENE_WIDTH);
    expect((east - west) / (north - south)).toBeCloseTo(16 / 9);
    expect((west + east) / 2).toBeCloseTo(1920);
    expect((north + south) / 2).toBeCloseTo(-1080);
    const [[cs, cw], [cn]] = sceneBounds(0, 0, map4k);
    expect(cw).toBe(0);
    expect(cn).toBe(0);
    expect(cs).toBeLessThan(0);
  });
  it("are invisible zoomed out and fade in as the child zooms close", () => {
    const min = -2;
    expect(sceneOpacity(min, min)).toBe(0);
    expect(sceneOpacity(min + 1, min)).toBe(0);
    const middle = sceneOpacity(min + 1.7, min);
    expect(middle).toBeGreaterThan(0.3);
    expect(middle).toBeLessThan(0.7);
    expect(sceneOpacity(min + 2.2, min)).toBe(1);
    expect(sceneOpacity(min + ZOOM_STEPS, min)).toBe(1);
    // Monotonic: zooming in never makes a scene fainter.
    let previous = 0;
    for (let z = min; z <= min + ZOOM_STEPS; z += 0.1) {
      const o = sceneOpacity(z, min);
      expect(o).toBeGreaterThanOrEqual(previous);
      previous = o;
    }
  });
});

describe("pins and labels", () => {
  it("treats moves up to 8px as a tap, further as a drag", () => {
    expect(isTap(0, 0)).toBe(true);
    expect(isTap(5, 6)).toBe(true);
    expect(isTap(6, 6)).toBe(false);
    expect(isTap(0, -9)).toBe(false);
  });
  it("shows names only once zoomed in", () => {
    expect(labelsVisible(-2, -2)).toBe(false);
    expect(labelsVisible(-1.1, -2)).toBe(false);
    expect(labelsVisible(-1, -2)).toBe(true);
  });
  it("drops labels that would overlap one with higher priority", () => {
    const keep = pickLabels([
      { id: "selected", left: 0, top: 0, right: 100, bottom: 20 },
      { id: "overlaps", left: 50, top: 10, right: 150, bottom: 30 },
      { id: "free", left: 0, top: 60, right: 100, bottom: 80 },
    ]);
    expect([...keep]).toEqual(["selected", "free"]);
  });
  it("flags very large pictures", () => {
    expect(isLargeMap(map4k)).toBe(false);
    expect(isLargeMap({ width: 8192, height: 4608 })).toBe(true);
  });
});
