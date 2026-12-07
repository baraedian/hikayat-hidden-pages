/**
 * Heroes (adventures) of the adventure map: one per published story that has at least one
 * place linked to it (map_locations.story_id). The child picks one hero; the clock and the
 * map then show only that hero's places plus the library (the present-day starting point).
 * Pure functions only; the chosen hero is remembered in localStorage.
 */
import type { MapLocation, MapCollection, MapSettings } from "./adventure-map";
import { parseYear } from "./time-clock";

export interface HeroStory {
  id: string;
  title: string;
  cover_url?: string | undefined;
}

export interface MapHero {
  /** The story id. */
  id: string;
  title: string;
  picture: string;
  /** This hero's places, in order_index order. */
  locations: MapLocation[];
}

export interface HeroGroups {
  heroes: MapHero[];
  /** Coming-soon places that have no published story yet (locked chips). */
  soon: MapLocation[];
  /** Present-day places without a hero: shown for every hero (12 o'clock on the clock). */
  library: MapLocation[];
}

const yearOf = (l: MapLocation) =>
  l.clock_year ?? parseYear(l.subtitle_ar) ?? parseYear(l.subtitle_fr) ?? parseYear(l.subtitle_en);

/**
 * Published stories in the current language, completed with the Arabic list (a story may
 * not be translated yet). Order follows the Arabic list (most recent first), then the rest.
 */
export function mergeStories(local: HeroStory[], arabic: HeroStory[]): HeroStory[] {
  const byId = new Map(local.map((s) => [s.id, s]));
  const merged: HeroStory[] = [];
  const seen = new Set<string>();
  for (const s of arabic) {
    const own = byId.get(s.id);
    merged.push({
      id: s.id,
      title: own?.title || s.title,
      cover_url: own?.cover_url || s.cover_url,
    });
    seen.add(s.id);
  }
  for (const s of local) if (!seen.has(s.id)) merged.push(s);
  return merged;
}

/** Groups the map's places by hero. `stories` must be in "most recent first" order. */
export function groupByHero(locations: MapLocation[], stories: HeroStory[], collections: MapCollection[] = []): HeroGroups {
  const sorted = [...locations].sort((a, b) => a.order_index - b.order_index);
  const published = new Set(stories.map((s) => s.id));
  const heroes: MapHero[] = [];
  for (const story of stories) {
    const own = sorted.filter((l) => l.story_id === story.id);
    const collection = collections.find((c) => c.story_id === story.id);
    if (!own.length && !collection) continue;
    const first = own.find((l) => l.stamp_image_display) ?? own.find((l) => l.scene_image_display);
    heroes.push({
      id: story.id,
      title: story.title,
      picture: collection?.picture_display || story.cover_url || first?.stamp_image_display || first?.scene_image_display || "",
      locations: own,
    });
  }
  const orphan = sorted.filter((l) => !l.story_id || !published.has(l.story_id));
  return {
    heroes,
    soon: orphan.filter((l) => l.status === "coming_soon"),
    library: orphan.filter((l) => l.status === "active" && yearOf(l) === null),
  };
}

/**
 * Places shown for the chosen hero: the library first, then the hero's own places.
 * With no heroes at all (no place linked to a published story yet) every place is shown,
 * exactly as before heroes existed.
 */
export function placesForHero(
  locations: MapLocation[],
  groups: HeroGroups,
  heroId: string | null,
): MapLocation[] {
  if (!groups.heroes.length) return locations;
  const hero = groups.heroes.find((h) => h.id === heroId);
  return hero ? [...groups.library, ...hero.locations] : groups.library;
}

/** Reads ?hero=<storyId> from the map page URL (anything else is dropped). */
export function heroSearch(search: Record<string, unknown>): { hero?: string } {
  const hero = search["hero"];
  return typeof hero === "string" && /^[0-9a-f-]{36}$/i.test(hero) ? { hero } : {};
}

/** ?hero= in the URL wins, then the last chosen hero, then the most recent story. */
export function pickHero(
  heroes: MapHero[],
  param: string | null | undefined,
  stored: string | null | undefined,
): string | null {
  const ok = (id: string | null | undefined) => !!id && heroes.some((h) => h.id === id);
  if (param && ok(param)) return param;
  if (stored && ok(stored)) return stored;
  return heroes[0]?.id ?? null;
}

export const HERO_KEY = "idir:map-hero:v1";

/** An explicit collection uses its own map, even while artwork is still missing. */
export function settingsForHero(settings: MapSettings, collections: MapCollection[], heroId: string | null): MapSettings {
  const collection = collections.find((c) => c.story_id === heroId);
  return collection ? {
    map_image_url: collection.map_image_url,
    map_image_display: collection.map_image_display,
    show_travel_path: collection.show_travel_path,
  } : settings;
}

export function readHero(): string | null {
  try {
    return window.localStorage.getItem(HERO_KEY);
  } catch {
    return null;
  }
}

export function writeHero(id: string) {
  try {
    window.localStorage.setItem(HERO_KEY, id);
  } catch {
    // Private mode or storage full: the choice simply is not remembered.
  }
}
