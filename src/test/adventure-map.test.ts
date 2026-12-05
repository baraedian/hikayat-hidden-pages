import { beforeEach, describe, expect, it } from "vitest";
import {
  discoverHotspot,
  emptyLocation,
  explorerRank,
  foundInScene,
  localized,
  readMapProgress,
  readPassport,
  stampCity,
} from "@/lib/adventure-map";

describe("adventure map", () => {
  beforeEach(() => localStorage.clear());
  it("ranks explorers by stamps", () => {
    expect([0, 1, 2, 3, 4, 5].map(explorerRank)).toEqual([
      "junior",
      "junior",
      "keeper",
      "keeper",
      "master",
      "master",
    ]);
  });
  it("persists stamps once and survives reload", () => {
    const date = new Date("2026-12-04T10:00:00Z");
    let passport = stampCity({}, "rif", date);
    passport = stampCity(passport, "rif", new Date("2027-01-01"));
    expect(readPassport()).toEqual({ rif: date.toISOString() });
  });
  it("falls back to Arabic only when a translation is empty", () => {
    expect(localized({ title_ar: "مكتبة", title_fr: "", title_en: "Library" }, "title", "fr")).toBe(
      "مكتبة",
    );
    expect(localized({ title_ar: "مكتبة", title_fr: "", title_en: "Library" }, "title", "en")).toBe(
      "Library",
    );
  });
  it("awards one persistent bonus star only after every current hotspot is found", () => {
    let result = discoverHotspot({}, "library", "one", ["one", "two"]);
    expect(result.completed).toBe(false);
    expect(result.progress["library"]?.bonus).toBe(false);
    result = discoverHotspot(result.progress, "library", "two", ["one", "two"]);
    expect(result.completed).toBe(true);
    expect(result.progress["library"]?.bonus).toBe(true);
    const again = discoverHotspot(result.progress, "library", "two", ["one", "two"]);
    expect(again.completed).toBe(false);
    expect(readMapProgress()["library"]?.bonus).toBe(true);
  });
  it("does not credit an unknown or deleted hotspot", () => {
    const original = discoverHotspot({}, "rif", "unknown", ["known"]);
    expect(original.progress).toEqual({});
    const location = emptyLocation("rif");
    location.hotspots = [];
    const progress = { rif: { found: ["deleted"], bonus: false } };
    expect(foundInScene(progress, location)).toBe(0);
  });
});
