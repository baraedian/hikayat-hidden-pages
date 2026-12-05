import { beforeEach, describe, expect, it } from "vitest";
import {
  pageText,
  preferredTextMode,
  rememberTextMode,
  isNarrationFile,
  textModeKey,
} from "@/lib/narration";
import { unitSchema, storySchema, canPublish } from "@/lib/library";
import { editionStory } from "@/lib/editions";
import { editionSchema } from "@/lib/library";
import { initialPosition, savePosition, readPosition } from "@/lib/progress";

const supplied = {
  text: "  خَرَجَ إِيدِيرُ.\n\nمَرْحَبًا!  ",
  text_without_diacritics: "خرج إيدير اليوم.\n\nأهلاً!",
};
beforeEach(() => localStorage.clear());
describe("Manually supplied narration text rules", () => {
  it("preserves every diacritic and whitespace exactly during validation", () => {
    expect(unitSchema.parse({ id: "p1", ...supplied }).text).toBe(supplied.text);
  });
  it("shows the supplied version without diacritics, never strips or generates text", () => {
    expect(pageText(supplied, "without").text).toBe("خرج إيدير اليوم.\n\nأهلاً!");
  });
  it("switches back to the exact manually supplied diacritized text", () => {
    expect(pageText(supplied, "with").text).toBe(supplied.text);
  });
  it("defaults first-time readers to with diacritics", () => {
    expect(preferredTextMode()).toBe("with");
  });
  it("remembers the preference on the device", () => {
    rememberTextMode("without");
    expect(localStorage.getItem(textModeKey)).toBe("without");
    expect(preferredTextMode()).toBe("without");
  });
  it("retains legacy text and marks the unavailable second version disabled", () => {
    expect(pageText({ text: "النص القديم" }, "without")).toEqual({
      text: "النص القديم",
      active: "with",
      hasWith: true,
      hasWithout: false,
    });
  });
  it("falls back to the only supplied second version without filling the empty first one", () => {
    const unit = unitSchema.parse({ id: "p1", text: "", text_without_diacritics: "نص يدوي" });
    expect(pageText(unit, "with")).toEqual({
      text: "نص يدوي",
      active: "without",
      hasWith: false,
      hasWithout: true,
    });
    expect(unit.text).toBe("");
  });
  it("does not change the current page or persisted progress when the preference changes", () => {
    const saved = { ...initialPosition("p2"), paragraph: 2, fraction: 0.5, completed: ["p1"] };
    savePosition("story", saved);
    rememberTextMode("without");
    expect(readPosition("story")).toEqual(saved);
  });
  it("requires either saved page text for publication, not both", () => {
    const story = storySchema.parse({
      id: "00000000-0000-4000-8000-000000000001",
      title: "قصة",
      description: "وصف",
      age_group: "9-11",
      mode: "chapters",
      author: "",
      illustrator: "",
      cover_path: "",
      cover_alt: "",
      published: false,
      is_sample: false,
      units: [{ id: "p1", text_without_diacritics: "نص" }],
    });
    expect(canPublish(story)).toBe(true);
    expect(canPublish({ ...story, units: [unitSchema.parse({ id: "p1" })] })).toBe(false);
  });
  it("projects text only from the chosen edition while retaining artwork and order", () => {
    const story = storySchema.parse({
      id: "00000000-0000-4000-8000-000000000001",
      title: "قصة",
      description: "وصف",
      age_group: "9-11",
      mode: "illustrated",
      author: "",
      illustrator: "",
      cover_path: "",
      cover_alt: "",
      published: false,
      is_sample: false,
      units: [
        { id: "p1", text: "مشترك", text_without_diacritics: "لا يتسرب", image_path: "shared.png" },
      ],
    });
    const edition = editionSchema.parse({
      locale: "ar",
      status: "draft",
      units: [{ id: "p1", ...supplied }],
    });
    expect(editionStory(story, edition).units[0]).toMatchObject({
      id: "p1",
      ...supplied,
      image_path: "shared.png",
    });
    const absent = editionSchema.parse({ locale: "en", status: "absent", units: [{ id: "p1" }] });
    expect(editionStory(story, absent).units[0]?.text_without_diacritics).toBe("");
  });
  it("accepts MP3 narration only, up to 100 MB", () => {
    expect(
      isNarrationFile({ name: "story.mp3", type: "audio/mpeg", size: 100 * 1024 * 1024 }),
    ).toBe(true);
    expect(isNarrationFile({ name: "story.wav", type: "audio/wav", size: 512 })).toBe(false);
    expect(
      isNarrationFile({ name: "story.mp3", type: "audio/mpeg", size: 100 * 1024 * 1024 + 1 }),
    ).toBe(false);
  });
});
