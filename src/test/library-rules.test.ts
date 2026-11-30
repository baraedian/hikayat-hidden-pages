import { describe, expect, it } from "vitest";
import { canPublish, matchesStory, type StoryInput } from "@/lib/library";
import { initialPosition, readPosition, readingProgress, savePosition } from "@/lib/progress";
const story: StoryInput = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "الساعة السحرية",
  description: "وصف",
  mode: "chapters",
  age_group: "9-11",
  author: "",
  illustrator: "",
  cover_path: "",
  cover_alt: "",
  is_sample: false,
  published: false,
  units: [
    { id: "a", title: "أ", text: "1234567890", image_path: "", image_alt: "" },
    { id: "b", title: "ب", text: "12345678901234567890", image_path: "", image_alt: "" },
  ],
};
describe("Story rules", () => {
  it("does not allow unfinished sample stories to publish", () => {
    expect(canPublish({ ...story, is_sample: true })).toBe(false);
    expect(canPublish(story)).toBe(true);
  });
  it("does not allow empty chapter text to publish", () => {
    expect(
      canPublish({
        ...story,
        units: [{ id: "empty", text: "", title: "", image_path: "", image_alt: "" }],
      }),
    ).toBe(false);
  });
  it("requires alternative text for uploaded covers before publication", () => {
    expect(canPublish({ ...story, cover_path: "cover.png", cover_alt: "" })).toBe(false);
    expect(canPublish({ ...story, cover_path: "cover.png", cover_alt: "غلاف هندسي" })).toBe(true);
  });
  it("requires alternative text for illustrated page images", () => {
    expect(
      canPublish({
        ...story,
        mode: "illustrated",
        units: [{ id: "p", title: "", text: "نص", image_path: "page.png", image_alt: "" }],
      }),
    ).toBe(false);
    expect(
      canPublish({
        ...story,
        mode: "illustrated",
        units: [
          { id: "p", title: "", text: "نص", image_path: "page.png", image_alt: "كتاب مفتوح" },
        ],
      }),
    ).toBe(true);
  });
  it("filters stories for ages 9–11 and rejects other ages", () => {
    expect(matchesStory(story, "", "9-11", "all")).toBe(true);
    expect(matchesStory(story, "", "6-8", "all")).toBe(false);
  });
  it("searches by Arabic story title", () => {
    expect(matchesStory(story, "السحرية", "all", "all")).toBe(true);
    expect(matchesStory(story, "جرو", "all", "all")).toBe(false);
  });
  it("filters reading modes independently", () => {
    expect(matchesStory(story, "", "all", "illustrated")).toBe(false);
    expect(matchesStory(story, "", "all", "chapters")).toBe(true);
  });
});
describe("Reading position", () => {
  it("counts completed illustrated pages rather than the page on display", () => {
    const illustrated = { ...story, mode: "illustrated" as const };
    expect(readingProgress(illustrated, { ...initialPosition("b"), completed: ["a"] })).toBe(50);
    expect(readingProgress(illustrated, initialPosition("a"))).toBe(0);
  });
  it("weights chapter progress by text length and position within the chapter", () => {
    expect(readingProgress(story, { ...initialPosition("b"), fraction: 0.5 })).toBe(67);
  });
  it("uses a stable paragraph-relative reading anchor", () => {
    const s = {
      ...story,
      units: [
        {
          ...story.units[0],
          id: "a",
          title: "أ",
          text: "12345\n\n123456789012345",
          image_path: "",
          image_alt: "",
        },
      ],
    };
    expect(readingProgress(s, { ...initialPosition("a"), paragraph: 1, fraction: 0.5 })).toBe(63);
  });
  it("saves and restores guest progress separately for each story", () => {
    localStorage.clear();
    const p = { ...initialPosition("b"), paragraph: 3, fraction: 0.4 };
    savePosition("first", p);
    savePosition("second", initialPosition("a"));
    expect(readPosition("first")).toEqual(p);
    expect(readPosition("second")?.unitId).toBe("a");
  });
  it("rejects malformed local progress and tolerates removed units", () => {
    localStorage.setItem("idir:reading:v1:bad", "{");
    expect(readPosition("bad")).toBeNull();
    expect(readingProgress(story, initialPosition("deleted"))).toBe(0);
  });
});
