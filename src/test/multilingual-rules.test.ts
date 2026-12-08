import { describe, it, expect } from "vitest";
import {
  editionCanPublish,
  editionsFor,
  editionStory,
  progressKey,
  switchPosition,
} from "@/lib/editions";
import { storySchema, editionSchema, matchesStory } from "@/lib/library";
import { direction, rememberLanguage, translate } from "@/lib/i18n";
import { initialPosition, savePosition, readPosition } from "@/lib/progress";
import { swipeStep, pageProgress, arrowKeyStep } from "@/lib/reader-presentation";
const story = storySchema.parse({
  id: "00000000-0000-4000-8000-000000000001",
  title: "العربية",
  description: "وصف",
  age_group: "9-11",
  mode: "illustrated",
  author: "",
  illustrator: "",
  cover_path: "",
  cover_alt: "",
  published: true,
  is_sample: false,
  units: [
    { id: "stable-a", text: "النص", image_path: "shared.png", image_alt: "رسم" },
    { id: "stable-b", text: "النص الثاني" },
  ],
});
const fr = editionSchema.parse({
  locale: "fr",
  status: "draft",
  title: "Histoire",
  description: "Description",
  units: [
    { id: "stable-b", text: "Deuxième page" },
    { id: "stable-a", text: "Première page", image_alt: "Illustration" },
  ],
});
describe("Multilingual business rules", () => {
  it("searches French accents and case without changing stored text", () => {
    expect(matchesStory({ ...story, title: "L’École d’Idir" }, "ecole", "all", "all")).toBe(true);
    expect(matchesStory({ ...story, title: "Idir’s Adventures" }, "ADVENTURES", "all", "all")).toBe(
      true,
    );
  });
  it("keeps one story ID and stable shared page order in a translated edition", () => {
    const translated = editionStory(story, fr);
    expect(translated.id).toBe(story.id);
    expect(translated.units.map((u) => u.id)).toEqual(["stable-a", "stable-b"]);
    expect(translated.units.map((u) => u.text)).toEqual(["Première page", "Deuxième page"]);
  });
  it("preserves existing Arabic publication and leaves missing editions untranslated", () => {
    const editions = editionsFor(story);
    expect(editions.find((e) => e.locale === "ar")?.status).toBe("published");
    expect(editions.find((e) => e.locale === "en")?.status).toBe("absent");
    expect(editions.find((e) => e.locale === "en")?.units[0]?.text).toBe("");
  });
  it("publishes a complete French edition without requiring English content", () => {
    expect(editionCanPublish(story, fr)).toBe(true);
    expect(editionCanPublish(story, editionSchema.parse({ locale: "en", status: "absent" }))).toBe(
      false,
    );
  });
  it("allows one translated page without requiring every page or image description", () => {
    expect(
      editionCanPublish(story, {
        ...fr,
        description: "",
        units: fr.units.filter((u) => u.id === "stable-b"),
      }),
    ).toBe(true);
    expect(
      editionCanPublish(story, { ...fr, units: fr.units.map((u) => ({ ...u, image_alt: "" })) }),
    ).toBe(true);
  });
  it("shares artwork unless the language supplies its own override", () => {
    expect(editionStory(story, fr).units[0]?.image_path).toBe("shared.png");
    expect(
      editionStory(story, {
        ...fr,
        units: fr.units.map((u) => (u.id === "stable-a" ? { ...u, image_path: "french.png" } : u)),
      }).units[0]?.image_path,
    ).toBe("french.png");
  });
  it("uses the matching stable page during an explicit switch and explains missing pages", () => {
    expect(switchPosition(story.units, "stable-b")).toEqual({
      unitId: "stable-b",
      fallback: false,
    });
    expect(switchPosition(story.units, "removed")).toEqual({ unitId: "stable-a", fallback: true });
  });
  it("keeps Arabic legacy history and saves French and English separately", () => {
    localStorage.clear();
    savePosition(progressKey(story.id, "ar"), initialPosition("stable-a"));
    savePosition(progressKey(story.id, "fr"), initialPosition("stable-b"));
    expect(progressKey(story.id, "ar")).toBe(story.id);
    expect(readPosition(progressKey(story.id, "ar"))?.unitId).toBe("stable-a");
    expect(readPosition(progressKey(story.id, "fr"))?.unitId).toBe("stable-b");
    expect(readPosition(progressKey(story.id, "en"))).toBeNull();
  });
  it("remembers public language separately from administration language", () => {
    rememberLanguage("fr");
    rememberLanguage("en", true);
    expect(localStorage.getItem("idir:language")).toBe("fr");
    expect(localStorage.getItem("idir:admin-language")).toBe("en");
  });
  it("translates Grandpa Azwaw's library title for each locale", () => {
    expect(translate("مكتبة الجد أزواو", "ar")).toBe("مكتبة الجد أزواو");
    expect(translate("مكتبة الجد أزواو", "fr")).toBe("La bibliothèque du grand-père Azwaw");
    expect(translate("مكتبة الجد أزواو", "en")).toBe("Grandfather Azwaw's Library");
  });
  it("translates both hero carousel slides for every locale", () => {
    expect(translate("كل مغامرة تفتح باباً جديداً", "ar")).toBe("كل مغامرة تفتح باباً جديداً");
    expect(translate("كل مغامرة تفتح باباً جديداً", "fr")).toBe(
      "Chaque aventure ouvre une nouvelle porte",
    );
    expect(translate("كل مغامرة تفتح باباً جديداً", "en")).toBe("Every adventure opens a new door");
    expect(
      translate(
        "انضم إلى إيدير وإيتري وتيفا في مكتبة الجد أزواو، حيث تفتح ساعة سحرية أبواباً لا تُنسى من تاريخ المغرب.",
        "en",
      ),
    ).toBe(
      "Join Idir, Itri, and Tifa in Grandfather Azwaw’s library, where a magical clock unlocks unforgettable chapters of Morocco’s history.",
    );
    expect(
      translate(
        "رافق إيدير وإيتري وتيفا من مدينة إلى أخرى، واجمع الأختام التاريخية، وأكمل المهام التفاعلية في كل محطة.",
        "fr",
      ),
    ).toBe(
      "Suivez Idir, Itri et Tifa de ville en ville, débloquez des tampons historiques et accomplissez des missions interactives.",
    );
  });
  it("keeps Arabic RTL and French and English LTR with direction-aware swipes", () => {
    expect(direction("ar")).toBe("rtl");
    expect(direction("fr")).toBe("ltr");
    expect(direction("en")).toBe("ltr");
    expect(swipeStep(-90, 0, "rtl")).toBe(1);
    expect(swipeStep(90, 0, "ltr")).toBe(1);
    expect(swipeStep(-90, 0, "ltr")).toBe(-1);
  });
  it("shares one optional portrait across editions without replacing landscape artwork", () => {
    const withPortrait = storySchema.parse({
      ...story,
      units: [{ ...story.units[0], image_portrait_path: "portrait.webp" }, story.units[1]],
    });
    const translated = editionStory(withPortrait, fr);
    expect(translated.units[0]).toMatchObject({
      image_path: "shared.png",
      image_portrait_path: "portrait.webp",
    });
  });
  it("turns Arabic pages left for next and French or English pages right for next", () => {
    expect(arrowKeyStep("ArrowLeft", "rtl")).toBe(1);
    expect(arrowKeyStep("ArrowRight", "rtl")).toBe(-1);
    expect(arrowKeyStep("ArrowRight", "ltr")).toBe(1);
    expect(arrowKeyStep("ArrowLeft", "ltr")).toBe(-1);
    expect(arrowKeyStep("ArrowDown", "ltr")).toBe(0);
  });
  it("increases and decreases page progress in any language", () => {
    expect([0, 1, 2, 1, 0].map((i) => pageProgress(i, 3))).toEqual([0, 50, 100, 50, 0]);
  });
});
