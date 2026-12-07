import { afterEach, describe, expect, it } from "vitest";
import { emptyLocation, collectionSchema, settingsSchema, type MapLocation } from "@/lib/adventure-map";
import { clockStops, heroCards } from "@/lib/time-clock";
import { fitView } from "@/lib/big-map";
import {
  HERO_KEY,
  groupByHero,
  heroSearch,
  mergeStories,
  pickHero,
  placesForHero,
  readHero,
  writeHero,
  settingsForHero,
  type HeroStory,
} from "@/lib/map-heroes";

const IDIR = "00000000-0000-4000-8000-000000000001";
const TIFA = "00000000-0000-4000-8000-000000000002";
const DRAFT = "00000000-0000-4000-8000-000000000009";

function place(id: string, order: number, extra: Partial<MapLocation> = {}): MapLocation {
  return { ...emptyLocation(id), id, order_index: order, title_ar: id, ...extra };
}

const library = place("library", 1, { subtitle_ar: "الحاضر" });
const rif = place("rif", 2, {
  subtitle_ar: "الريف · 1921",
  story_id: IDIR,
  stamp_image_display: "rif.png",
});
const qara = place("qara", 5, { subtitle_ar: "فاس · 0859", story_id: IDIR });
const martil = place("martil", 6, { status: "coming_soon", subtitle_ar: "1958", story_id: IDIR });
const fes = place("fes", 3, { subtitle_ar: "فاس · 1912", story_id: TIFA });
const moon = place("moon", 7, { status: "coming_soon", subtitle_ar: "2069" });
const draftPlace = place("draft", 8, {
  status: "coming_soon",
  subtitle_ar: "1830",
  story_id: DRAFT,
});
const all = [moon, fes, martil, qara, rif, library, draftPlace];

// Most recent first, as the public list returns them.
const stories: HeroStory[] = [
  { id: TIFA, title: "تيفا في فاس", cover_url: "tifa-cover.jpg" },
  { id: IDIR, title: "إيدير في الريف", cover_url: "" },
];

describe("grouping places by hero", () => {
  const groups = groupByHero(all, stories);

  it("makes one hero per published story with linked places, most recent first", () => {
    expect(groups.heroes.map((h) => h.id)).toEqual([TIFA, IDIR]);
    expect(groups.heroes[1]!.locations.map((l) => l.id)).toEqual(["rif", "qara", "martil"]);
    expect(groups.heroes[0]!.locations.map((l) => l.id)).toEqual(["fes"]);
  });

  it("uses the story cover, else the first place's stamp picture", () => {
    expect(groups.heroes[0]!.picture).toBe("tifa-cover.jpg");
    expect(groups.heroes[1]!.picture).toBe("rif.png");
  });

  it("skips stories with no place", () => {
    const lonely = groupByHero(all, [...stories, { id: "x", title: "no places" }]);
    expect(lonely.heroes.map((h) => h.id)).toEqual([TIFA, IDIR]);
  });

  it("lists coming-soon places without a published story as locked chips", () => {
    // The draft story is not public, so its place is still "coming soon".
    expect(groups.soon.map((l) => l.id)).toEqual(["moon", "draft"]);
  });

  it("keeps the present-day library for every hero, at 12 o'clock", () => {
    expect(groups.library.map((l) => l.id)).toEqual(["library"]);
    for (const hero of groups.heroes) {
      const places = placesForHero(all, groups, hero.id);
      expect(places[0]!.id).toBe("library");
      const stops = clockStops(places);
      expect(stops[0]!.location.id).toBe("library");
      expect(stops[0]!.angle).toBe(0);
    }
  });

  it("shows only the chosen hero's places, sorted by year on the clock", () => {
    const places = placesForHero(all, groups, IDIR);
    expect(places.map((l) => l.id)).toEqual(["library", "rif", "qara", "martil"]);
    expect(clockStops(places).map((s) => s.year)).toEqual([null, 859, 1921, 1958]);
    expect(placesForHero(all, groups, TIFA).map((l) => l.id)).toEqual(["library", "fes"]);
  });

  it("counts only the chosen hero's cards and keeps the old progress keys", () => {
    const passport = { rif: "2026-01-01T00:00:00.000Z", fes: "2026-01-02T00:00:00.000Z" };
    const idir = heroCards(groups.heroes[1]!.locations, passport, {});
    expect(idir.map((c) => c.location.id)).toEqual(["qara", "rif"]);
    expect(idir.filter((c) => c.earnedAt)).toHaveLength(1);
    const tifa = heroCards(groups.heroes[0]!.locations, passport, {});
    expect(tifa.filter((c) => c.earnedAt)).toHaveLength(1);
  });

  it("falls back to every place when no place is linked to a published story", () => {
    const none = groupByHero(all, []);
    expect(none.heroes).toEqual([]);
    expect(placesForHero(all, none, null)).toBe(all);
  });
});

describe("story titles per language", () => {
  it("uses the administrator's collection picture and includes a saved collection without stops", () => {
    const collection = collectionSchema.parse({ story_id: IDIR, picture_display: "custom-choice.png" });
    const groups = groupByHero([], stories, [collection]);
    expect(groups.heroes.map((h) => h.id)).toEqual([IDIR]);
    expect(groups.heroes[0]?.picture).toBe("custom-choice.png");
  });

  it("keeps separate map pictures and travel path settings for each story", () => {
    const base = settingsSchema.parse({ map_image_url: "shared.png" });
    const collections = [
      collectionSchema.parse({ story_id: IDIR, map_image_url: "idir.png", show_travel_path: false }),
      collectionSchema.parse({ story_id: TIFA, map_image_url: "tifa.png" }),
    ];
    expect(settingsForHero(base, collections, IDIR).map_image_url).toBe("idir.png");
    expect(settingsForHero(base, collections, IDIR).show_travel_path).toBe(false);
    expect(settingsForHero(base, collections, TIFA).map_image_url).toBe("tifa.png");
    expect(settingsForHero(base, collections, null).map_image_url).toBe("shared.png");
  });

  it("uses administrator clock years without changing another story's times", () => {
    const groups = groupByHero([library, { ...rif, clock_year: 1947 }, fes], stories);
    expect(clockStops(placesForHero(all, groups, IDIR)).map((s) => s.year)).toEqual([null, 1947]);
    expect(clockStops(placesForHero(all, groups, TIFA)).map((s) => s.year)).toEqual([null, 1912]);
  });

  it("prefers the current language and completes it with Arabic", () => {
    const merged = mergeStories(
      [{ id: IDIR, title: "Idir in the Rif", cover_url: "en.jpg" }],
      [
        { id: TIFA, title: "تيفا في فاس", cover_url: "ar-tifa.jpg" },
        { id: IDIR, title: "إيدير في الريف", cover_url: "ar.jpg" },
      ],
    );
    expect(merged).toEqual([
      { id: TIFA, title: "تيفا في فاس", cover_url: "ar-tifa.jpg" },
      { id: IDIR, title: "Idir in the Rif", cover_url: "en.jpg" },
    ]);
  });
});

describe("default hero", () => {
  const { heroes } = groupByHero(all, stories);
  afterEach(() => window.localStorage.clear());

  it("uses ?hero= first, then the last chosen hero, then the most recent story", () => {
    expect(pickHero(heroes, IDIR, TIFA)).toBe(IDIR);
    expect(pickHero(heroes, undefined, IDIR)).toBe(IDIR);
    expect(pickHero(heroes, null, null)).toBe(TIFA);
  });

  it("reads a story id from ?hero= and drops anything else", () => {
    expect(heroSearch({ hero: IDIR })).toEqual({ hero: IDIR });
    expect(heroSearch({ hero: "<script>" })).toEqual({});
    expect(heroSearch({ hero: 42 })).toEqual({});
    expect(heroSearch({})).toEqual({});
  });

  it("ignores unknown or unpublished heroes", () => {
    expect(pickHero(heroes, "nope", IDIR)).toBe(IDIR);
    expect(pickHero(heroes, DRAFT, "gone")).toBe(TIFA);
    expect(pickHero([], IDIR, IDIR)).toBeNull();
  });

  it("remembers the choice in localStorage and survives blocked storage", () => {
    writeHero(IDIR);
    expect(window.localStorage.getItem(HERO_KEY)).toBe(IDIR);
    expect(readHero()).toBe(IDIR);
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
    try {
      expect(readHero()).toBeNull();
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});

describe("fitting the map to a hero's places", () => {
  const size = { width: 1600, height: 900 };
  const frame = { width: 800, height: 450 };
  const min = Math.log2(0.5);

  it("frames a group between the whole map and two steps in", () => {
    const near = fitView(
      [
        { x: 40, y: 40 },
        { x: 45, y: 45 },
      ],
      frame,
      size,
    );
    expect(near.zoom).toBeGreaterThan(min);
    expect(near.zoom).toBeLessThanOrEqual(min + 2);
    const far = fitView(
      [
        { x: 2, y: 2 },
        { x: 98, y: 98 },
      ],
      frame,
      size,
    );
    expect(far.zoom).toBe(min);
    expect(far.center).toEqual({ lat: -450, lng: 800 });
  });

  it("gives a single place the usual close-up, kept inside the picture", () => {
    const one = fitView([{ x: 0, y: 0 }], frame, size);
    expect(one.zoom).toBeCloseTo(min + 1);
    expect(one.center.lng).toBeGreaterThan(0);
    expect(one.center.lat).toBeLessThan(0);
  });
});
