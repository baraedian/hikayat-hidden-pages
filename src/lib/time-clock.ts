/**
 * Pure logic for "Grandpa's Magic Clock", the time-travel view of the adventure map.
 * Everything is derived from the existing map data; progress reuses the existing
 * localStorage keys (passport = earned hero cards, map progress = found secrets).
 */
import {
  discoverHotspot,
  type MapHotspot,
  type MapLocation,
  type MapProgress,
  type Passport,
} from "./adventure-map";

/** First 4-digit number in a subtitle ("المغرب · 1921" → 1921); null means the present. */
export function parseYear(subtitle: string): number | null {
  const match = /(?<!\d)(\d{4})(?!\d)/.exec(subtitle);
  return match ? Number(match[1]) : null;
}

export interface ClockStop {
  location: MapLocation;
  year: number | null;
  /** Degrees clockwise from 12 o'clock, 0 ≤ angle < 360. */
  angle: number;
  index: number;
}

/**
 * Stops around the dial: the present sits at 12 o'clock, then the dated stops follow
 * clockwise from the oldest to the most recent. Years come from the Arabic subtitle
 * (the required translation) so every language shows the same clock.
 */
export function clockStops(locations: MapLocation[]): ClockStop[] {
  const withYear = locations.map((location) => ({
    location,
    year:
      location.clock_year ?? parseYear(location.subtitle_ar) ??
      parseYear(location.subtitle_fr) ??
      parseYear(location.subtitle_en),
  }));
  const present = withYear
    .filter((s) => s.year === null)
    .sort((a, b) => a.location.order_index - b.location.order_index);
  const dated = withYear
    .filter((s) => s.year !== null)
    .sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || a.location.order_index - b.location.order_index);
  const ordered = [...present, ...dated];
  const step = ordered.length ? 360 / ordered.length : 0;
  return ordered.map((s, index) => ({ ...s, angle: index * step, index }));
}

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** Shortest circular distance between two angles in degrees. */
export function angleDistance(a: number, b: number): number {
  const d = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(d, 360 - d);
}

/** Angle of a point around a centre: 0 at 12 o'clock, growing clockwise (screen coordinates). */
export function pointerAngle(dx: number, dy: number): number {
  return normalizeAngle((Math.atan2(dx, -dy) * 180) / Math.PI);
}

/** Index of the stop whose marker is nearest to the given hand angle (-1 when no stops). */
export function nearestStop(stops: ClockStop[], angle: number): number {
  let best = -1;
  let bestDistance = Infinity;
  for (const stop of stops) {
    const d = angleDistance(stop.angle, angle);
    if (d < bestDistance) {
      best = stop.index;
      bestDistance = d;
    }
  }
  return best;
}

/** Keyboard stepping: wraps around the dial. */
export function stepStop(current: number, step: number, count: number): number {
  if (count <= 0) return -1;
  return (((current + step) % count) + count) % count;
}

/**
 * The hand's rotation keeps accumulating so it always turns the short way
 * (e.g. from 330° to 10° it moves +40°, never −320°).
 */
export function continuousRotation(previous: number, target: number): number {
  const delta = normalizeAngle(target - previous);
  return previous + (delta > 180 ? delta - 360 : delta);
}

export const secretHotspots = (location: MapLocation): MapHotspot[] =>
  location.hotspots.filter((h) => h.kind === "fact");
export const heroHotspots = (location: MapLocation): MapHotspot[] =>
  location.hotspots.filter((h) => h.kind === "character");

/** Secrets (fact hotspots) the child has found in this scene, in scene order. */
export function foundSecrets(progress: MapProgress, location: MapLocation): MapHotspot[] {
  const found = new Set(progress[location.id]?.found ?? []);
  return secretHotspots(location).filter((h) => found.has(h.id));
}

/** The mission (quiz) opens once every hidden secret is found; scenes without secrets open at once. */
export function missionUnlocked(progress: MapProgress, location: MapLocation): boolean {
  return foundSecrets(progress, location).length === secretHotspots(location).length;
}

/** Records a found secret in the existing progress store; only secrets count. */
export function findSecret(progress: MapProgress, location: MapLocation, hotspotId: string) {
  return discoverHotspot(
    progress,
    location.id,
    hotspotId,
    secretHotspots(location).map((h) => h.id),
  );
}

/** A character's dialogue revealed one line at a time. */
export function dialogueLines(dialogue: string): string[] {
  return dialogue
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface HeroCardData {
  location: MapLocation;
  year: number | null;
  earnedAt: string | null;
  art: string;
  facts: MapHotspot[];
}

/** Hero cards for every active stop, in clock order; earned cards come from the passport. */
export function heroCards(
  locations: MapLocation[],
  passport: Passport,
  progress: MapProgress,
): HeroCardData[] {
  return clockStops(locations.filter((l) => l.status === "active")).map(({ location, year }) => ({
    location,
    year,
    earnedAt: passport[location.id] ?? null,
    art: location.stamp_image_display || location.scene_image_display,
    facts: foundSecrets(progress, location),
  }));
}
