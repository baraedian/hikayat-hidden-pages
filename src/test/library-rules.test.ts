import { describe, expect, it } from "vitest";
import { canPublish, matchesStory, type StoryInput } from "@/lib/library";
import { initialPosition, readPosition, readingProgress, savePosition } from "@/lib/progress";
import { edgePalette, pageProgress, swipeStep } from "@/lib/reader-presentation";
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
  it("requires a non-empty selected-language title", () => {
    expect(canPublish({ ...story, title: "" })).toBe(false);
    expect(canPublish({ ...story, title: "الساعة السحرية" })).toBe(true);
  });
  it("requires at least one valid content item", () => {
    expect(canPublish({ ...story, units: [] })).toBe(false);
    expect(canPublish({ ...story, units: [], audio_path: "narration.mp3" })).toBe(true);
  });
  it("accepts image-only and video-only editions without optional descriptions", () => {
    expect(canPublish({ ...story, description: "", units: [], cover_path: "cover.png" })).toBe(
      true,
    );
    expect(canPublish({ ...story, description: "", units: [], video_path: "story.mp4" })).toBe(
      true,
    );
  });
  it("does not require complete pages, image alternative text, or both Arabic versions", () => {
    expect(
      canPublish({
        ...story,
        description: "",
        is_sample: true,
        units: [
          {
            id: "a",
            title: "",
            text: "",
            text_without_diacritics: "نص بلا تشكيل",
            image_path: "",
            image_alt: "",
          },
          { id: "b", title: "", text: "", image_path: "page.png", image_alt: "" },
        ],
      }),
    ).toBe(true);
  });
  it("allows a portrait-only illustrated page to satisfy the content requirement", () => {
    expect(
      canPublish({
        ...story,
        mode: "illustrated",
        units: [
          {
            id: "a",
            title: "",
            text: "",
            image_path: "",
            image_portrait_path: "portrait.webp",
            image_alt: "",
          },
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
  it("shows 0, 50, 100, 50, 0 percent when navigating three pages in both directions", () => {
    expect([0, 1, 2, 1, 0].map((index) => pageProgress(index, 3))).toEqual([0, 50, 100, 50, 0]);
  });
  it("derives displayed progress from a reopened or selected page, not completed history", () => {
    const p = { ...initialPosition("b"), completed: ["a", "b", "c"] };
    const units = [{ id: "a" }, { id: "b" }, { id: "c" }];
    savePosition("display", p);
    const restored = readPosition("display");
    expect(
      pageProgress(
        units.findIndex((u) => u.id === restored?.unitId),
        units.length,
      ),
    ).toBe(50);
    expect(pageProgress(0, units.length)).toBe(0);
    expect(restored?.completed).toEqual(["a", "b", "c"]);
  });
  it("handles empty and single-page stories safely", () => {
    expect(pageProgress(0, 0)).toBe(0);
    expect(pageProgress(0, 1)).toBe(0);
    expect(pageProgress(9, 3)).toBe(100);
    expect(pageProgress(-1, 3)).toBe(0);
  });
  it("samples an illustration color and chooses contrasting ink", () => {
    expect(edgePalette(new Uint8ClampedArray([240, 220, 180, 255]))).toEqual({
      background: "rgb(240 220 180)",
      foreground: "var(--illustration-ink-dark)",
    });
    expect(edgePalette(new Uint8ClampedArray([20, 30, 40, 255]))?.foreground).toBe(
      "var(--illustration-ink-light)",
    );
  });
  it("falls back when the illustration has no opaque sampled color", () => {
    expect(edgePalette(new Uint8ClampedArray([200, 50, 90, 0]))).toBeNull();
    expect(edgePalette(new Uint8ClampedArray())).toBeNull();
  });
  it("matches RTL arrows for horizontal swipes without capturing vertical scrolling", () => {
    expect(swipeStep(-90, 10)).toBe(1);
    expect(swipeStep(90, 10)).toBe(-1);
    expect(swipeStep(20, 100)).toBe(0);
    expect(swipeStep(80, 90)).toBe(0);
    expect(swipeStep(30, 0)).toBe(0);
  });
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
