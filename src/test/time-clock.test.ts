import { beforeEach, describe, expect, it } from "vitest";
import {
  emptyHotspot,
  emptyLocation,
  explorerRank,
  readMapProgress,
  readPassport,
  stampCity,
  type MapLocation,
} from "@/lib/adventure-map";
import {
  angleDistance,
  clockStops,
  continuousRotation,
  dialogueLines,
  findSecret,
  foundSecrets,
  heroCards,
  missionUnlocked,
  nearestStop,
  parseYear,
  pointerAngle,
  stepStop,
} from "@/lib/time-clock";

function stop(id: string, subtitle: string, order = 0, status: MapLocation["status"] = "active") {
  const location = emptyLocation(id, order);
  location.subtitle_ar = subtitle;
  location.title_ar = id;
  location.status = status;
  return location;
}
function withHotspots(location: MapLocation, facts: number, characters = 0) {
  const fact = Array.from({ length: facts }, () => emptyHotspot(location.id, 10, 10));
  const chars = Array.from({ length: characters }, () => ({
    ...emptyHotspot(location.id, 20, 20),
    kind: "character" as const,
  }));
  location.hotspots = [...fact, ...chars];
  return location;
}

describe("year parsing", () => {
  it("takes the first 4-digit number of the subtitle", () => {
    expect(parseYear("المغرب · 1921")).toBe(1921);
    expect(parseYear("Fès, 1912 – 1956")).toBe(1912);
    expect(parseYear("القرن 9 · سنة 859")).toBeNull();
    expect(parseYear("رقم 123456")).toBeNull();
  });
  it("treats a subtitle without a year as the present", () => {
    expect(parseYear("الحاضر")).toBeNull();
    expect(parseYear("")).toBeNull();
  });
});

describe("clock order", () => {
  it("puts the present at 12 o'clock, then years from oldest to newest clockwise", () => {
    const stops = clockStops([
      stop("rif", "الريف · 1921", 1),
      stop("today", "الحاضر", 2),
      stop("fes", "فاس · 1912", 3),
      stop("qarawiyyin", "فاس · 0859 ؟", 4),
    ]);
    expect(stops.map((s) => s.location.id)).toEqual(["today", "qarawiyyin", "fes", "rif"]);
    expect(stops.map((s) => s.angle)).toEqual([0, 90, 180, 270]);
    expect(stops[0]?.year).toBeNull();
  });
  it("breaks year ties by the editor's order and reads the year from any language", () => {
    const a = stop("a", "", 2);
    a.subtitle_fr = "1950";
    const stops = clockStops([stop("b", "1950", 5), a, stop("c", "1900", 9)]);
    expect(stops.map((s) => s.location.id)).toEqual(["c", "a", "b"]);
  });
  it("starts at 12 o'clock with the oldest year when there is no present stop", () => {
    const stops = clockStops([stop("x", "2000"), stop("y", "1900")]);
    expect(stops.map((s) => [s.location.id, s.angle])).toEqual([
      ["y", 0],
      ["x", 180],
    ]);
  });
});

describe("clock hand", () => {
  const stops = clockStops([
    stop("now", "الحاضر"),
    stop("a", "1900"),
    stop("b", "1950"),
    stop("c", "2000", 0, "coming_soon"),
  ]);
  it("measures pointer angles clockwise from 12 o'clock", () => {
    expect(pointerAngle(0, -10)).toBeCloseTo(0);
    expect(pointerAngle(10, 0)).toBeCloseTo(90);
    expect(pointerAngle(0, 10)).toBeCloseTo(180);
    expect(pointerAngle(-10, 0)).toBeCloseTo(270);
  });
  it("snaps to the nearest stop, wrapping around 12 o'clock", () => {
    expect(nearestStop(stops, 80)).toBe(1);
    expect(nearestStop(stops, 140)).toBe(2);
    expect(nearestStop(stops, 350)).toBe(0);
    expect(nearestStop(stops, 300)).toBe(3);
    expect(nearestStop([], 10)).toBe(-1);
  });
  it("steps with the keyboard and wraps around the dial", () => {
    expect(stepStop(0, 1, 4)).toBe(1);
    expect(stepStop(3, 1, 4)).toBe(0);
    expect(stepStop(0, -1, 4)).toBe(3);
    expect(stepStop(0, 1, 0)).toBe(-1);
  });
  it("always turns the hand the short way round", () => {
    expect(continuousRotation(330, 10)).toBe(370);
    expect(continuousRotation(10, 330)).toBe(-30);
    expect(continuousRotation(720, 90)).toBe(810);
    expect(angleDistance(350, 10)).toBe(20);
  });
});

describe("secrets and mission", () => {
  beforeEach(() => localStorage.clear());
  it("unlocks the mission only when every hidden secret is found", () => {
    const place = withHotspots(stop("rif", "1921"), 2, 1);
    const [one, two, hero] = place.hotspots;
    let progress = {};
    expect(missionUnlocked(progress, place)).toBe(false);
    progress = findSecret(progress, place, one!.id).progress;
    expect(foundSecrets(progress, place)).toHaveLength(1);
    expect(missionUnlocked(progress, place)).toBe(false);
    // Talking heroes never count as secrets.
    progress = findSecret(progress, place, hero!.id).progress;
    expect(foundSecrets(progress, place)).toHaveLength(1);
    const result = findSecret(progress, place, two!.id);
    expect(result.completed).toBe(true);
    expect(missionUnlocked(result.progress, place)).toBe(true);
  });
  it("opens the mission at once when a scene has no secrets", () => {
    expect(missionUnlocked({}, withHotspots(stop("x", "2000"), 0, 2))).toBe(true);
  });
  it("splits dialogue into lines for the speech bubble", () => {
    expect(dialogueLines("مرحباً!\n\n  أنا إيدير.  \r\nهيا بنا")).toEqual([
      "مرحباً!",
      "أنا إيدير.",
      "هيا بنا",
    ]);
  });
});

describe("progress compatibility", () => {
  beforeEach(() => localStorage.clear());
  it("reads existing passport stamps as earned hero cards", () => {
    localStorage.setItem("idir:passport:v1", JSON.stringify({ rif: "2026-11-01T10:00:00.000Z" }));
    const rif = withHotspots(stop("rif", "1921"), 2);
    localStorage.setItem(
      "idir:map-progress:v1",
      JSON.stringify({ rif: { found: [rif.hotspots[0]!.id, "deleted"], bonus: false } }),
    );
    const cards = heroCards(
      [rif, stop("fes", "1912"), stop("soon", "2030", 0, "coming_soon")],
      readPassport(),
      readMapProgress(),
    );
    expect(cards.map((c) => c.location.id)).toEqual(["fes", "rif"]);
    const card = cards.find((c) => c.location.id === "rif")!;
    expect(card.earnedAt).toBe("2026-11-01T10:00:00.000Z");
    expect(card.facts.map((f) => f.id)).toEqual([rif.hotspots[0]!.id]);
    expect(cards.find((c) => c.location.id === "fes")?.earnedAt).toBeNull();
  });
  it("stores new cards and secrets under the existing keys and keeps the rank", () => {
    const place = withHotspots(stop("rif", "1921"), 1);
    findSecret({}, place, place.hotspots[0]!.id);
    stampCity({}, "rif", new Date("2026-12-05T09:00:00Z"));
    expect(JSON.parse(localStorage.getItem("idir:map-progress:v1")!)).toEqual({
      rif: { found: [place.hotspots[0]!.id], bonus: true },
    });
    expect(readPassport()).toEqual({ rif: "2026-12-05T09:00:00.000Z" });
    expect(explorerRank(Object.keys(readPassport()).length)).toBe("junior");
  });
  it("uses the scene picture when a stop has no stamp art", () => {
    const place = stop("rif", "1921");
    place.scene_image_display = "https://example.test/scene.webp";
    expect(heroCards([place], {}, {})[0]?.art).toBe("https://example.test/scene.webp");
    place.stamp_image_display = "https://example.test/stamp.png";
    expect(heroCards([place], {}, {})[0]?.art).toBe("https://example.test/stamp.png");
  });
});
