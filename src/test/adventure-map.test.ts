import { beforeEach, describe, expect, it } from "vitest";
import { cities, explorerRank, readPassport, stampCity } from "@/lib/adventure-map";
describe("adventure map", () => {
  beforeEach(() => localStorage.clear());
  it("ranks explorers by stamps", () => {
    expect([0, 1, 2, 3, 4, 5].map(explorerRank)).toEqual(["junior", "junior", "keeper", "keeper", "master", "master"]);
  });
  it("each city has exactly one correct answer", () => {
    for (const c of cities) expect(c.options.filter((o) => o.correct).length).toBe(1);
  });
  it("persists stamps once and survives reload", () => {
    const d = new Date("2026-12-04T10:00:00Z");
    let p = stampCity({}, "rif", d);
    p = stampCity(p, "rif", new Date("2027-01-01"));
    expect(readPassport()).toEqual({ rif: d.toISOString() });
    expect(stampCity(p, "unknown")).toBe(p);
  });
});
