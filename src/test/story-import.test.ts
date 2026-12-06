import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import {
  buildMapLocation,
  buildStoryInput,
  groupStories,
  isAppendixHeading,
  orientationOf,
  parsePictureName,
  parseStoryText,
  planStory,
  preferPicture,
  withRetry,
  type ImportMemory,
  type PictureFile,
} from "@/lib/story-import";
import { planPackage, readBytes, readZip, zipModifiedTimes } from "@/lib/story-package";
import { importStory, picturesToUpload } from "@/lib/story-import-run";

/** Same layout as Idir_Martil_Arabic_With_Tashkeel.txt: title line, "NN | title" pages,
 *  ─── separators and a final "ملحق" appendix, with full diacritics. */
const IDIR_MARTIL = `\uFEFFإِيدِيرُ وَسِرُّ شَاطِئِ مَرْتِيل

────────────────────────────────────────

01 | صَبَاحٌ عَلَى البَحْرِ

اِسْتَيْقَظَ إِيدِيرُ بَاكِرًا، وَفَتَحَ النَّافِذَةَ فَرَأَى البَحْرَ يَلْمَعُ.

قَالَ جَدُّهُ: «اليَوْمَ نَذْهَبُ إِلَى مَرْتِيل!»

────────────────────────────────────────

02 | القَارِبُ الخَشَبِيُّ

عَلَى الرَّمْلِ، وَجَدَ إِيدِيرُ قَارِبًا خَشَبِيًّا قَدِيمًا.
- - -
كَانَ عَلَيْهِ اسْمٌ مَكْتُوبٌ بِخَطٍّ جَمِيلٍ.

────────────────────────────────────────

10 | الرَّسَالَةُ

فِي القَارِبِ، رِسَالَةٌ مَطْوِيَّةٌ.

────────────────────────────────────────

مُلْحَقٌ: كَلِمَاتٌ وَمَعَانٍ

مَرْتِيل: مَدِينَةٌ سَاحِلِيَّةٌ فِي شَمَالِ المَغْرِبِ.
القَارِبُ: مَرْكَبٌ صَغِيرٌ.
`;

describe("page markers (real file format)", () => {
  const story = parseStoryText(IDIR_MARTIL);
  it("takes the first line as the title when there is no header", () => {
    expect(story.title).toBe("إِيدِيرُ وَسِرُّ شَاطِئِ مَرْتِيل");
    expect(story.header).toEqual({});
  });
  it("splits pages on 'NN | title' lines and keeps the diacritics exactly", () => {
    expect(story.pages.map((p) => [p.key, p.number, p.title])).toEqual([
      ["p1", 1, "صَبَاحٌ عَلَى البَحْرِ"],
      ["p2", 2, "القَارِبُ الخَشَبِيُّ"],
      ["p10", 10, "الرَّسَالَةُ"],
      ["appendix", 11, "مُلْحَقٌ: كَلِمَاتٌ وَمَعَانٍ"],
    ]);
    expect(story.pages[0]!.text).toBe(
      "اِسْتَيْقَظَ إِيدِيرُ بَاكِرًا، وَفَتَحَ النَّافِذَةَ فَرَأَى البَحْرَ يَلْمَعُ.\n\nقَالَ جَدُّهُ: «اليَوْمَ نَذْهَبُ إِلَى مَرْتِيل!»",
    );
  });
  it("drops ─── and - - - separator lines", () => {
    expect(story.pages[1]!.text).toBe(
      "عَلَى الرَّمْلِ، وَجَدَ إِيدِيرُ قَارِبًا خَشَبِيًّا قَدِيمًا.\nكَانَ عَلَيْهِ اسْمٌ مَكْتُوبٌ بِخَطٍّ جَمِيلٍ.",
    );
    expect(story.pages.every((p) => !/[─]/.test(p.text))).toBe(true);
  });
  it("makes the final ملحق section an extra last page", () => {
    const appendix = story.pages.at(-1)!;
    expect(appendix.appendix).toBe(true);
    expect(appendix.text).toBe(
      "مَرْتِيل: مَدِينَةٌ سَاحِلِيَّةٌ فِي شَمَالِ المَغْرِبِ.\nالقَارِبُ: مَرْكَبٌ صَغِيرٌ.",
    );
    expect(isAppendixHeading("Annexe : mots nouveaux")).toBe(true);
    expect(isAppendixHeading("APPENDIX")).toBe(true);
    expect(isAppendixHeading("الملحق")).toBe(true);
    expect(isAppendixHeading("ملحقات المدرسة كانت كثيرة في ذلك اليوم البعيد")).toBe(false);
  });
  it("accepts Windows line endings and Arabic-Indic page numbers", () => {
    const crlf = parseStoryText("Title\r\n\r\n٠٣ | ثالثة\r\nنص\r\n");
    expect(crlf.pages).toEqual([
      { key: "p3", number: 3, title: "ثالثة", text: "نص", appendix: false },
    ]);
  });
  it("reports a page number used twice", () => {
    expect(parseStoryText("T\n01 | a\nx\n01 | b\ny").duplicatePages).toEqual([1]);
  });
});

describe("header", () => {
  it("reads key: value lines until the first page marker", () => {
    const story = parseStoryText(`title: إيدير في مرتيل
description: Idir discovers the sea
age: 9-11
hero: إيدير
place: مرتيل
year: 1950
author: A. Writer
illustrator: B. Painter
unknown: ignored

01 | First
Text`);
    expect(story.header).toEqual({
      title: "إيدير في مرتيل",
      description: "Idir discovers the sea",
      age: "9-11",
      hero: "إيدير",
      place: "مرتيل",
      year: "1950",
      author: "A. Writer",
      illustrator: "B. Painter",
    });
    expect(story.title).toBe("إيدير في مرتيل");
    expect(story.pages).toHaveLength(1);
  });
  it("uses the first plain line as title when the header has no title", () => {
    const story = parseStoryText("Idir à Martil\nlieu: Martil\nannée: 1950\n\n01 | Arrivée\nTexte");
    expect(story.title).toBe("Idir à Martil");
    expect(story.header).toEqual({ place: "Martil", year: "1950" });
  });
  it("keeps a title that itself contains a colon", () => {
    expect(parseStoryText("Idir: the sea secret\n01 | A\nB").title).toBe("Idir: the sea secret");
  });
});

describe("pictures", () => {
  it("reads the page number from the file name", () => {
    expect(parsePictureName("P07 3x4.jpg")).toEqual({ kind: "page", page: 7 });
    expect(parsePictureName("P07_16x9_ab12_2K.jpg")).toEqual({ kind: "page", page: 7 });
    expect(parsePictureName("07.png")).toEqual({ kind: "page", page: 7 });
    expect(parsePictureName("page-12.webp")).toEqual({ kind: "page", page: 12 });
    expect(parsePictureName("cover-fr.webp")).toEqual({ kind: "cover", locale: "fr" });
    expect(parsePictureName("cover.jpg")).toEqual({ kind: "cover", locale: "shared" });
    expect(parsePictureName("sketch.jpg")).toBeNull();
    expect(parsePictureName("notes.pdf")).toBeNull();
  });
  it("decides orientation from the real pixel size, not the name", () => {
    expect(orientationOf(1440, 1920, "P07 16x9.jpg")).toBe("portrait");
    expect(orientationOf(2048, 1152, "P07 3x4.jpg")).toBe("landscape");
    expect(orientationOf(1000, 1000)).toBe("landscape");
    expect(orientationOf(0, 0, "P07 3x4.jpg")).toBe("portrait");
    expect(orientationOf(0, 0, "P07.jpg")).toBeNull();
  });
  it("prefers a 'fog' file, else the newest", () => {
    const files = [
      { name: "P07 old.jpg", lastModified: 100 },
      { name: "P07 new.jpg", lastModified: 300 },
      { name: "P07 fog.jpg", lastModified: 50 },
    ];
    expect(preferPicture(files).map((f) => f.name)).toEqual([
      "P07 fog.jpg",
      "P07 new.jpg",
      "P07 old.jpg",
    ]);
    expect(preferPicture(files.slice(0, 2))[0]!.name).toBe("P07 new.jpg");
  });
});

const pic = (path: string, width: number, height: number, lastModified = 1): PictureFile => ({
  path,
  name: path.split("/").pop()!,
  size: 1000,
  lastModified,
  width,
  height,
});

describe("planning a story", () => {
  const plan = planStory({
    folder: "idir-martil",
    texts: {
      ar: IDIR_MARTIL,
      fr: "Idir et le secret de Martil\n01 | Matin\nTexte 1\n02 | Le bateau\nTexte 2\n03 | En trop\nX\nAnnexe : mots\nMartil : ville",
    },
    pictures: [
      pic("idir-martil/P01 16x9.jpg", 2048, 1152),
      pic("idir-martil/P01 3x4.jpg", 1440, 1920),
      pic("idir-martil/P02_16x9_ab12_2K.jpg", 2048, 1152, 10),
      pic("idir-martil/P02_16x9_fog_2K.jpg", 2048, 1152, 5),
      pic("idir-martil/10.png", 1200, 1600),
      pic("idir-martil/cover-ar.jpg", 1200, 1600),
      pic("idir-martil/P44.jpg", 2048, 1152),
      pic("idir-martil/sketch.jpg", 2048, 1152),
    ],
    others: [{ path: "idir-martil/notes.docx", size: 5, lastModified: 0 }],
  });
  it("matches pictures to pages by number and orientation", () => {
    expect(plan.pages.map((p) => [p.key, p.landscape, p.portrait])).toEqual([
      ["p1", "idir-martil/P01 16x9.jpg", "idir-martil/P01 3x4.jpg"],
      ["p2", "idir-martil/P02_16x9_fog_2K.jpg", null],
      ["p3", null, null],
      ["p10", null, "idir-martil/10.png"],
      ["appendix", null, null],
    ]);
    expect(plan.covers).toEqual({ ar: "idir-martil/cover-ar.jpg" });
    expect(plan.titles).toEqual({
      ar: "إِيدِيرُ وَسِرُّ شَاطِئِ مَرْتِيل",
      fr: "Idir et le secret de Martil",
    });
  });
  it("warns about duplicates, unmatched files, gaps between languages and missing pictures", () => {
    const codes = plan.warnings.map((w) => JSON.stringify(w));
    expect(codes).toContain(
      JSON.stringify({
        code: "duplicate-file",
        file: "idir-martil/P02_16x9_ab12_2K.jpg",
        kept: "idir-martil/P02_16x9_fog_2K.jpg",
      }),
    );
    expect(codes).toContain(
      JSON.stringify({ code: "unmatched-file", file: "idir-martil/P44.jpg" }),
    );
    expect(codes).toContain(
      JSON.stringify({ code: "unmatched-file", file: "idir-martil/sketch.jpg" }),
    );
    expect(codes).toContain(
      JSON.stringify({ code: "unmatched-file", file: "idir-martil/notes.docx" }),
    );
    expect(codes).toContain(JSON.stringify({ code: "language-gap", page: "p10", locale: "fr" }));
    expect(codes).toContain(JSON.stringify({ code: "missing-text", page: "p3" }));
    expect(codes).toContain(
      JSON.stringify({ code: "missing-picture", page: "p2", orientation: "portrait" }),
    );
    expect(plan.blocked).toBe(false);
  });
  it("builds a draft story with linked editions; nothing is published", () => {
    const ids = Object.fromEntries(plan.pages.map((p, i) => [p.key, `u${i}`]));
    const input = buildStoryInput(plan, "5f3a0c86-9a39-4d4c-9b52-6a0a1f9b7a10", ids, {
      "idir-martil/P01 16x9.jpg": "s/1.jpg",
      "idir-martil/P01 3x4.jpg": "s/2.jpg",
      "idir-martil/cover-ar.jpg": "s/c.jpg",
    });
    expect(input.published).toBe(false);
    expect(input.mode).toBe("illustrated");
    expect(input.cover_path).toBe("s/c.jpg");
    expect(input.units[0]).toMatchObject({
      id: "u0",
      image_path: "s/1.jpg",
      image_portrait_path: "s/2.jpg",
    });
    expect(input.units.at(-1)!.text).toContain("مَرْتِيل: مَدِينَةٌ");
    expect(input.translations!.map((e) => [e.locale, e.status])).toEqual([
      ["ar", "draft"],
      ["fr", "draft"],
      ["en", "absent"],
    ]);
    expect(input.translations![1]!.units.find((u) => u.id === "u1")!.text).toBe("Texte 2");
  });
  it("cannot import a folder without story-ar.txt", () => {
    const fr = planStory({ folder: "x", texts: { fr: "T\n01 | a\nb" }, pictures: [], others: [] });
    expect(fr.blocked).toBe(true);
    expect(fr.warnings).toContainEqual({ code: "no-arabic" });
  });
});

describe("map place from the header", () => {
  const plan = planStory({
    folder: "m",
    texts: {
      ar: "title: إيدير في مرتيل\nhero: إيدير\nplace: مرتيل\nyear: 1950\n01 | a\nb",
      fr: "Idir à Martil\nhero: Idir\nplace: Martil\n01 | a\nb",
    },
    pictures: [],
    others: [],
  });
  it("creates a coming-soon place in the middle of the map, linked to the story", () => {
    const place = buildMapLocation(
      plan,
      "story-1",
      [{ title_ar: "فاس", title_fr: "", title_en: "", story_id: null, order_index: 4 }],
      "loc-1",
    )!;
    expect(place).toMatchObject({
      id: "loc-1",
      status: "coming_soon",
      x_percent: 50,
      y_percent: 50,
      order_index: 5,
      story_id: "story-1",
      title_ar: "مرتيل",
      subtitle_ar: "مرتيل · 1950",
      stamp_name_ar: "إيدير",
      title_fr: "Martil",
      subtitle_fr: "Martil · 1950",
      stamp_name_fr: "Idir",
      title_en: "",
    });
  });
  it("never overwrites a place with the same title (diacritics ignored)", () => {
    const existing = [
      { title_ar: "مَرْتِيل", title_fr: "", title_en: "", story_id: null, order_index: 1 },
    ];
    expect(buildMapLocation(plan, "story-1", existing, "loc-1")).toBeNull();
  });
  it("needs hero, place and year", () => {
    const partial = planStory({
      folder: "n",
      texts: { ar: "place: مرتيل\n01 | a\nb" },
      pictures: [],
      others: [],
    });
    expect(buildMapLocation(partial, "s", [], "l")).toBeNull();
  });
});

describe("multi-story zip", () => {
  const png = (w: number, h: number) => strToU8(`${w}x${h}`);
  const zip = zipSync({
    "stories/README.txt": strToU8("read me"),
    "stories/idir-martil/story-ar.txt": strToU8(IDIR_MARTIL),
    "stories/idir-martil/story-en.txt": strToU8("Idir in Martil\n01 | Morning\nText"),
    "stories/idir-martil/images/P01 16x9.jpg": png(2048, 1152),
    "stories/idir-martil/images/P01 3x4.jpg": png(1440, 1920),
    "stories/fes/story-ar.txt": strToU8("فاس\nhero: تيفا\nplace: فاس\nyear: 1912\n01 | الباب\nنص"),
    "stories/fes/01.png": png(1440, 1920),
    "stories/fes/cover-ar.png": png(600, 800),
    "stories/__MACOSX/._junk": strToU8("x"),
    "loose.jpg": png(10, 10),
  });
  it("finds every story folder and its files", async () => {
    const file = Object.assign(new Blob([zip as BlobPart]), { name: "batch.zip" });
    const entries = await readZip(file);
    expect(entries.some((e) => e.path.includes("__MACOSX"))).toBe(false);
    const grouped = groupStories(entries);
    expect(grouped.stories.map((s) => [s.folder, s.files.length])).toEqual([
      ["batch/stories/fes", 3],
      ["batch/stories/idir-martil", 4],
    ]);
    // Fake measuring: the test "pictures" hold their size as text.
    const measure = async (blob: Blob) => {
      const [w, h] = new TextDecoder()
        .decode(await readBytes(blob))
        .split("x")
        .map(Number);
      return { width: w ?? 0, height: h ?? 0 };
    };
    const plan = await planPackage(entries, measure);
    expect(plan.stray).toEqual(["batch/loose.jpg"]);
    const [fes, idir] = plan.stories;
    expect(fes!.titles.ar).toBe("فاس");
    expect(fes!.pages[0]!.portrait).toBe("batch/stories/fes/01.png");
    expect(fes!.covers.ar).toBe("batch/stories/fes/cover-ar.png");
    expect(idir!.languages).toEqual(["ar", "en"]);
    expect(idir!.pages).toHaveLength(4);
    expect(idir!.pages[0]!.landscape).toBe("batch/stories/idir-martil/images/P01 16x9.jpg");
    expect(idir!.pages[0]!.texts.ar).toContain("اِسْتَيْقَظَ");
  });
  it("reads file dates from the zip (for 'newest wins')", () => {
    const dated = zipSync({
      "a/P01.jpg": [strToU8("x"), { mtime: new Date(2024, 4, 3, 10, 20, 30) }],
    });
    const time = zipModifiedTimes(dated).get("a/P01.jpg")!;
    expect(new Date(time).getFullYear()).toBe(2024);
    expect(new Date(time).getMonth()).toBe(4);
  });
});

describe("import run", () => {
  const plan = planStory({
    folder: "s",
    texts: { ar: "T\nhero: H\nplace: P\nyear: 1\n01 | a\nb\n02 | c\nd" },
    pictures: [
      pic("s/P01 16x9.jpg", 20, 10),
      pic("s/P02 16x9.jpg", 20, 10),
      pic("s/cover.jpg", 10, 20),
    ],
    others: [],
  });
  const files = new Map(
    picturesToUpload(plan).map((path) => [
      path,
      { path, name: path.split("/").pop()!, size: 1, blob: new Blob(["x"]) },
    ]),
  );
  function deps(memory: Record<string, ImportMemory>, failFirst = 0) {
    let id = 0;
    let failures = failFirst;
    const uploads: string[] = [];
    const saved: unknown[] = [];
    const places: unknown[] = [];
    return {
      uploads,
      saved,
      places,
      deps: {
        upload: async (file: { path: string }) => {
          if (failures-- > 0) throw new Error("network");
          uploads.push(file.path);
        },
        save: async (input: unknown) => void saved.push(input),
        locations: async () => [],
        saveLocation: async (l: unknown) => void places.push(l),
        newId: () => `id${++id}`,
        readMemory: (key: string) => memory[key],
        writeMemory: (key: string, m: ImportMemory) => void (memory[key] = structuredClone(m)),
        wait: async () => {},
      },
    };
  }
  it("uploads with retries, saves a draft and adds the map place once", async () => {
    const memory: Record<string, ImportMemory> = {};
    const run = deps(memory, 2);
    const result = await importStory(plan, files, run.deps);
    expect(run.uploads.sort()).toEqual(["s/P01 16x9.jpg", "s/P02 16x9.jpg", "s/cover.jpg"]);
    expect(run.saved).toHaveLength(1);
    expect((run.saved[0] as { published: boolean }).published).toBe(false);
    expect(result.location).toBe("created");
    // Resuming (e.g. after closing the tab) reuses the story, skips finished uploads and the place.
    const again = deps(memory);
    const second = await importStory(plan, files, again.deps);
    expect(second.storyId).toBe(result.storyId);
    expect(again.uploads).toEqual([]);
    expect(again.places).toEqual([]);
  });
  it("gives up after repeated failures", async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          throw new Error("down");
        },
        3,
        async () => {},
      ),
    ).rejects.toThrow("down");
    expect(calls).toBe(3);
  });
});
