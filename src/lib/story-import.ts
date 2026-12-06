/**
 * Story import packages: one folder per story with story-ar.txt (required), story-fr.txt /
 * story-en.txt (optional), page pictures and covers. Everything here is pure so it can be
 * tested; reading zips, measuring pictures and uploading live in the importer UI.
 */
import { editionSchema, type Edition, type StoryInput, type Unit } from "./library";
import { emptyLocation, type MapLocation } from "./adventure-map";

export type ImportLocale = "ar" | "fr" | "en";
export const IMPORT_LOCALES: ImportLocale[] = ["ar", "fr", "en"];

/* ───────────── Text files ───────────── */

export interface StoryHeader {
  title?: string;
  description?: string;
  age?: string;
  hero?: string;
  place?: string;
  year?: string;
  author?: string;
  illustrator?: string;
}
type HeaderKey = keyof StoryHeader;

const HEADER_KEYS: Record<string, HeaderKey> = {
  title: "title",
  titre: "title",
  العنوان: "title",
  description: "description",
  summary: "description",
  résumé: "description",
  الوصف: "description",
  age: "age",
  âge: "age",
  العمر: "age",
  السن: "age",
  hero: "hero",
  héros: "hero",
  heros: "hero",
  البطل: "hero",
  place: "place",
  lieu: "place",
  المكان: "place",
  year: "year",
  année: "year",
  annee: "year",
  السنة: "year",
  author: "author",
  auteur: "author",
  المؤلف: "author",
  الكاتب: "author",
  illustrator: "illustrator",
  illustrateur: "illustrator",
  الرسام: "illustrator",
};

export interface ParsedPage {
  /** "p7" for page 7, "appendix" for the final appendix section. */
  key: string;
  number: number;
  title: string;
  text: string;
  appendix: boolean;
}
export interface ParsedStoryText {
  header: StoryHeader;
  title: string;
  pages: ParsedPage[];
  /** Page numbers that appear twice in the same file (only the first is kept). */
  duplicatePages: number[];
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const westernDigits = (value: string) =>
  value.replace(/[٠-٩۰-۹]/g, (d) =>
    String(ARABIC_DIGITS.includes(d) ? ARABIC_DIGITS.indexOf(d) : PERSIAN_DIGITS.indexOf(d)),
  );

/** "01 | Page title" on its own line (Western or Arabic digits, | or ｜). */
const PAGE_MARKER = /^\s*([0-9٠-٩۰-۹]{1,3})\s*[|｜]\s*(.*?)\s*$/;
/** Decorative separator lines made only of ─ / - style characters. */
const SEPARATOR = /^\s*(?:[─━═—–\-_]\s*){3,}$/;
/** Diacritics and tatweel are ignored when recognising the appendix heading. */
const bare = (line: string) =>
  line
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .trim();
const APPENDIX = /^(?:ال)?ملحق(?=$|[\s:：.\-–—|])|^(?:annexe|appendix)(?=$|[\s:：.\-–—|])/iu;

export function isSeparatorLine(line: string) {
  return SEPARATOR.test(line);
}
export function isAppendixHeading(line: string) {
  const text = bare(line);
  return text.length > 0 && text.length <= 80 && APPENDIX.test(text);
}

/** Reads a txt as UTF-8 (or UTF-16 when it starts with a byte-order mark). */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  return new TextDecoder("utf-8").decode(bytes);
}

function cleanText(lines: string[]) {
  const kept = lines
    .filter((line) => !isSeparatorLine(line))
    .map((line) => line.replace(/\s+$/, ""));
  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");
}

export function parseHeaderLine(line: string): [HeaderKey, string] | null {
  const match = /^\s*([\p{L}][\p{L}\p{M} _-]{0,24}?)\s*[:：]\s*(.*)$/u.exec(line);
  if (!match) return null;
  const key =
    HEADER_KEYS[bare(match[1] ?? "").toLocaleLowerCase()] ??
    HEADER_KEYS[(match[1] ?? "").trim().toLocaleLowerCase()];
  return key ? [key, (match[2] ?? "").trim()] : null;
}

/**
 * Parses one story-xx.txt. Optional "key: value" header lines come before the first page
 * marker; without a title key, the first other non-empty line there is the title. Text is
 * kept exactly (diacritics included); separator lines are dropped; a final "ملحق / Annexe /
 * Appendix" section becomes an extra last page.
 */
export function parseStoryText(raw: string): ParsedStoryText {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const header: StoryHeader = {};
  let titleLine = "";
  const pages: ParsedPage[] = [];
  const duplicatePages: number[] = [];
  let current: { number: number; title: string; lines: string[]; appendix: boolean } | null = null;
  const flush = () => {
    if (!current) return;
    const page = current;
    current = null;
    if (!page.appendix && pages.some((p) => !p.appendix && p.number === page.number)) {
      duplicatePages.push(page.number);
      return;
    }
    pages.push({
      key: page.appendix ? "appendix" : `p${page.number}`,
      number: page.number,
      title: page.title,
      text: cleanText(page.lines),
      appendix: page.appendix,
    });
  };
  let inAppendix = false;
  for (const line of lines) {
    const marker = inAppendix ? null : PAGE_MARKER.exec(line);
    if (marker) {
      flush();
      current = {
        number: Number(westernDigits(marker[1] ?? "0")),
        title: (marker[2] ?? "").trim(),
        lines: [],
        appendix: false,
      };
      continue;
    }
    if (current === null && pages.length === 0) {
      // Header area: before the first page marker.
      if (!line.trim() || isSeparatorLine(line)) continue;
      const entry = parseHeaderLine(line);
      if (entry) {
        if (entry[1]) header[entry[0]] = entry[1];
      } else if (!titleLine) titleLine = line.trim();
      continue;
    }
    if (!inAppendix && isAppendixHeading(line)) {
      flush();
      inAppendix = true;
      const last = pages.reduce((n, p) => Math.max(n, p.number), 0);
      current = { number: last + 1, title: line.trim(), lines: [], appendix: true };
      continue;
    }
    current?.lines.push(line);
  }
  flush();
  return { header, title: header.title || titleLine, pages, duplicatePages };
}

/* ───────────── Pictures ───────────── */

export type Orientation = "landscape" | "portrait";
export const IMAGE_FILE = /\.(jpe?g|png|webp)$/i;
const COVER = /^cover(?:[\s_-]*(ar|fr|en))?\.(jpe?g|png|webp)$/i;
const PAGE_NUMBER = /^(?:p|pg|page|ص|صفحة)?[\s_-]*0*(\d{1,3})(?!\d)/i;

export type PictureName =
  { kind: "cover"; locale: ImportLocale | "shared" } | { kind: "page"; page: number } | null;

/** "P07 3x4.jpg", "P07_16x9_ab12_2K.jpg", "07.png" → page 7; cover-ar.jpg → Arabic cover. */
export function parsePictureName(fileName: string): PictureName {
  const name = fileName.split("/").pop() ?? fileName;
  if (!IMAGE_FILE.test(name)) return null;
  const cover = COVER.exec(name);
  if (cover)
    return { kind: "cover", locale: (cover[1]?.toLowerCase() as ImportLocale) ?? "shared" };
  const page = PAGE_NUMBER.exec(name.replace(IMAGE_FILE, ""));
  const number = page ? Number(page[1]) : 0;
  return number > 0 ? { kind: "page", page: number } : null;
}

/** Orientation from the real pixel size; the name ("3x4", "16x9") only when the size is unknown. */
export function orientationOf(width: number, height: number, fileName = ""): Orientation | null {
  if (width > 0 && height > 0) return height > width ? "portrait" : "landscape";
  if (/(?:^|[^\d])(3x4|2x3|9x16|4x5)(?!\d)/i.test(fileName)) return "portrait";
  if (/(?:^|[^\d])(16x9|4x3|3x2|21x9)(?!\d)/i.test(fileName)) return "landscape";
  return null;
}

export interface PictureFile {
  path: string;
  name: string;
  size: number;
  lastModified: number;
  width: number;
  height: number;
}

/** Among files for the same page and orientation: one whose name contains "fog" wins, else the newest. */
export function preferPicture<T extends Pick<PictureFile, "name" | "lastModified">>(
  candidates: T[],
): T[] {
  return [...candidates].sort((a, b) => {
    const fogA = /fog/i.test(a.name) ? 1 : 0;
    const fogB = /fog/i.test(b.name) ? 1 : 0;
    if (fogA !== fogB) return fogB - fogA;
    if (a.lastModified !== b.lastModified) return b.lastModified - a.lastModified;
    return a.name.localeCompare(b.name);
  });
}

/* ───────────── Packages ───────────── */

export interface PackageFile {
  /** Path inside the package, "/"-separated, e.g. "idir-martil/P07 3x4.jpg". */
  path: string;
  size: number;
  lastModified: number;
}

const JUNK = /(^|\/)(__MACOSX|\.[^/]*|Thumbs\.db|desktop\.ini)(\/|$)/i;
const STORY_TEXT = /^story[\s_-]*(ar|fr|en)\.txt$/i;

export function normalizePath(path: string) {
  return path
    .replace(/\\/g, "/")
    .replace(/^\.?\/+/, "")
    .replace(/\/{2,}/g, "/");
}
export const isJunkPath = (path: string) => JUNK.test(normalizePath(path));
export function storyTextLocale(path: string): ImportLocale | null {
  const match = STORY_TEXT.exec(path.split("/").pop() ?? "");
  return match ? (match[1]!.toLowerCase() as ImportLocale) : null;
}
const dirname = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/**
 * Splits a package into story folders: a folder is a story when it directly holds a
 * story-xx.txt; every other file belongs to the nearest story folder above it.
 */
export function groupStories<F extends PackageFile>(
  files: F[],
): { stories: { folder: string; files: F[] }[]; stray: F[] } {
  const usable = files.filter((f) => !isJunkPath(f.path) && f.size > 0);
  const folders = [
    ...new Set(usable.filter((f) => storyTextLocale(f.path)).map((f) => dirname(f.path))),
  ]
    // Deepest first, so a file goes to its nearest story folder.
    .sort((a, b) => b.length - a.length);
  const stories = new Map<string, F[]>(folders.map((f) => [f, []]));
  const stray: F[] = [];
  for (const file of usable) {
    const folder = folders.find((f) => f === "" || file.path.startsWith(`${f}/`));
    if (folder === undefined) stray.push(file);
    else stories.get(folder)!.push(file);
  }
  return {
    stories: [...stories.entries()]
      .map(([folder, list]) => ({ folder, files: list }))
      .sort((a, b) => a.folder.localeCompare(b.folder)),
    stray,
  };
}

export type ImportWarning =
  | { code: "no-arabic" }
  | { code: "no-pages"; locale: ImportLocale }
  | { code: "missing-text"; page: string }
  | { code: "missing-picture"; page: string; orientation: Orientation }
  | { code: "language-gap"; page: string; locale: ImportLocale }
  | { code: "duplicate-file"; file: string; kept: string }
  | { code: "duplicate-page"; page: number; locale: ImportLocale }
  | { code: "unmatched-file"; file: string }
  | { code: "large-file"; file: string }
  | { code: "unknown-size"; file: string };

export interface PlannedPage {
  key: string;
  /** Page label, e.g. "7" or the appendix heading. */
  label: string;
  titles: Partial<Record<ImportLocale, string>>;
  texts: Partial<Record<ImportLocale, string>>;
  /** Package paths of the chosen pictures. */
  landscape: string | null;
  portrait: string | null;
}
export interface PlannedStory {
  key: string;
  folder: string;
  languages: ImportLocale[];
  headers: Partial<Record<ImportLocale, StoryHeader>>;
  titles: Partial<Record<ImportLocale, string>>;
  pages: PlannedPage[];
  covers: Partial<Record<ImportLocale | "shared", string>>;
  /** Every picture of the story (for re-assigning). */
  pictures: (PictureFile & { orientation: Orientation | null })[];
  warnings: ImportWarning[];
  /** A story without story-ar.txt cannot be imported. */
  blocked: boolean;
}

/** Pictures larger than this may be refused by the media bucket (same limit as the editor). */
export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

export function planStory(input: {
  folder: string;
  texts: Partial<Record<ImportLocale, string>>;
  pictures: PictureFile[];
  others: PackageFile[];
}): PlannedStory {
  const warnings: ImportWarning[] = [];
  const parsed: Partial<Record<ImportLocale, ParsedStoryText>> = {};
  for (const locale of IMPORT_LOCALES) {
    const raw = input.texts[locale];
    if (raw === undefined) continue;
    const story = parseStoryText(raw);
    parsed[locale] = story;
    if (!story.pages.length) warnings.push({ code: "no-pages", locale });
    for (const page of story.duplicatePages)
      warnings.push({ code: "duplicate-page", page, locale });
  }
  const languages = IMPORT_LOCALES.filter((l) => parsed[l]);
  const blocked = !parsed.ar;
  if (blocked) warnings.push({ code: "no-arabic" });

  // Pages: the union of every language, by number; the appendix last.
  const keys = new Map<string, { number: number; appendix: boolean }>();
  for (const locale of languages)
    for (const page of parsed[locale]!.pages)
      if (!keys.has(page.key)) keys.set(page.key, { number: page.number, appendix: page.appendix });
  const ordered = [...keys.entries()].sort(
    ([, a], [, b]) => Number(a.appendix) - Number(b.appendix) || a.number - b.number,
  );

  // Pictures: page number from the name, orientation from the pixel size.
  const pictures = input.pictures.map((p) => ({
    ...p,
    orientation: orientationOf(p.width, p.height, p.name),
  }));
  const pageSlots = new Map<string, typeof pictures>();
  const coverSlots = new Map<string, typeof pictures>();
  for (const picture of pictures) {
    if (picture.size > MAX_PICTURE_BYTES) warnings.push({ code: "large-file", file: picture.path });
    const name = parsePictureName(picture.name);
    if (name?.kind === "cover") {
      coverSlots.set(name.locale, [...(coverSlots.get(name.locale) ?? []), picture]);
      continue;
    }
    if (!name || !picture.orientation) {
      warnings.push(
        name
          ? { code: "unknown-size", file: picture.path }
          : { code: "unmatched-file", file: picture.path },
      );
      continue;
    }
    const pageKey = [...keys.entries()].find(([, v]) => v.number === name.page)?.[0];
    if (!pageKey) {
      warnings.push({ code: "unmatched-file", file: picture.path });
      continue;
    }
    const slot = `${pageKey}:${picture.orientation}`;
    pageSlots.set(slot, [...(pageSlots.get(slot) ?? []), picture]);
  }
  const choose = (list: typeof pictures | undefined) => {
    if (!list?.length) return null;
    const [kept, ...rest] = preferPicture(list);
    for (const other of rest)
      warnings.push({ code: "duplicate-file", file: other.path, kept: kept!.path });
    return kept!.path;
  };
  const covers: PlannedStory["covers"] = {};
  for (const [locale, list] of coverSlots) {
    const chosen = choose(list);
    if (chosen) covers[locale as ImportLocale | "shared"] = chosen;
  }
  for (const other of input.others) warnings.push({ code: "unmatched-file", file: other.path });

  const pages: PlannedPage[] = ordered.map(([key, info]) => {
    const titles: PlannedPage["titles"] = {};
    const texts: PlannedPage["texts"] = {};
    for (const locale of languages) {
      const page = parsed[locale]!.pages.find((p) => p.key === key);
      if (page) {
        titles[locale] = page.title;
        texts[locale] = page.text;
      } else warnings.push({ code: "language-gap", page: key, locale });
    }
    return {
      key,
      label: info.appendix ? (titles.ar ?? titles.fr ?? titles.en ?? "") : String(info.number),
      titles,
      texts,
      landscape: choose(pageSlots.get(`${key}:landscape`)),
      portrait: choose(pageSlots.get(`${key}:portrait`)),
    };
  });
  const hasLandscape = pages.some((p) => p.landscape);
  const hasPortrait = pages.some((p) => p.portrait);
  for (const page of pages) {
    if (!page.texts.ar?.trim() && parsed.ar)
      warnings.push({ code: "missing-text", page: page.key });
    if (hasLandscape && !page.landscape)
      warnings.push({ code: "missing-picture", page: page.key, orientation: "landscape" });
    if (hasPortrait && !page.portrait)
      warnings.push({ code: "missing-picture", page: page.key, orientation: "portrait" });
  }

  const headers: PlannedStory["headers"] = {};
  const titles: PlannedStory["titles"] = {};
  for (const locale of languages) {
    headers[locale] = parsed[locale]!.header;
    titles[locale] = parsed[locale]!.title;
  }
  return {
    key: `${input.folder}|${titles.ar ?? ""}`,
    folder: input.folder,
    languages,
    headers,
    titles,
    pages,
    covers,
    pictures,
    warnings,
    blocked,
  };
}

/* ───────────── Saving ───────────── */

/** Uploaded storage paths by package path. */
export type UploadedPaths = Record<string, string>;

/**
 * The story as the existing save transaction expects it. Every edition with text is a DRAFT;
 * the story is never published by the import.
 */
export function buildStoryInput(
  plan: PlannedStory,
  storyId: string,
  unitIds: Record<string, string>,
  uploaded: UploadedPaths,
): StoryInput {
  const path = (file: string | null | undefined) => (file ? (uploaded[file] ?? "") : "");
  const header = plan.headers.ar ?? {};
  const title = plan.titles.ar?.trim() || plan.folder.split("/").pop() || "Story";
  const illustrated = plan.pages.some((p) => p.landscape || p.portrait);
  const units: Unit[] = plan.pages.map((page) => ({
    id: unitIds[page.key]!,
    title: page.titles.ar ?? "",
    text: page.texts.ar ?? "",
    image_path: path(page.landscape),
    image_portrait_path: path(page.portrait),
    image_alt: page.titles.ar ?? "",
  }));
  const sharedCover = path(plan.covers.ar) || path(plan.covers.shared);
  const translations: Edition[] = IMPORT_LOCALES.map((locale) => {
    const present = plan.languages.includes(locale);
    const editionTitle = (locale === "ar" ? title : plan.titles[locale]) ?? "";
    return editionSchema.parse({
      locale,
      status: present ? "draft" : "absent",
      title: present ? editionTitle : "",
      description: present ? (plan.headers[locale]?.description ?? "") : "",
      cover_path: locale === "ar" ? "" : present ? path(plan.covers[locale]) : "",
      cover_alt: present ? editionTitle : "",
      units: present
        ? plan.pages.map((page) => ({
            id: unitIds[page.key]!,
            title: page.titles[locale] ?? "",
            text: page.texts[locale] ?? "",
            image_path: "",
            image_alt: page.titles[locale] ?? "",
          }))
        : [],
    });
  });
  return {
    id: storyId,
    title,
    description: header.description ?? "",
    age_group: "9-11",
    mode: illustrated ? "illustrated" : "chapters",
    author: header.author ?? "",
    illustrator: header.illustrator ?? "",
    cover_path: sharedCover,
    cover_alt: title,
    units,
    published: false,
    is_sample: false,
    translations,
  };
}

const sameTitle = (a: string, b: string) =>
  bare(a).toLocaleLowerCase() === bare(b).toLocaleLowerCase();

/**
 * A "coming soon" map place for a story whose header names a hero, place and year, placed in
 * the middle of the map for the admin to drag later. Null when the header lacks them, or when
 * a place with the same title already exists (it is never overwritten).
 */
export function buildMapLocation(
  plan: PlannedStory,
  storyId: string,
  existing: Pick<MapLocation, "title_ar" | "title_fr" | "title_en" | "story_id" | "order_index">[],
  id: string,
): MapLocation | null {
  const ar = plan.headers.ar ?? {};
  if (!ar.hero?.trim() || !ar.place?.trim() || !ar.year?.trim()) return null;
  const place = ar.place.trim();
  if (
    existing.some(
      (l) =>
        l.story_id === storyId ||
        [l.title_ar, l.title_fr, l.title_en].some((t) => t && sameTitle(t, place)),
    )
  )
    return null;
  const field = (locale: ImportLocale, key: "place" | "hero" | "year") =>
    plan.headers[locale]?.[key]?.trim() || "";
  const location = emptyLocation(id, existing.reduce((n, l) => Math.max(n, l.order_index), 0) + 1);
  for (const locale of IMPORT_LOCALES) {
    const name = field(locale, "place") || (locale === "ar" ? place : "");
    const year = field(locale, "year") || ar.year.trim();
    location[`title_${locale}`] = name;
    location[`subtitle_${locale}`] = name ? `${name} · ${year}` : "";
    location[`stamp_name_${locale}`] =
      field(locale, "hero") || (locale === "ar" ? ar.hero.trim() : "");
  }
  return {
    ...location,
    status: "coming_soon",
    x_percent: 50,
    y_percent: 50,
    story_id: storyId,
    quiz_options: [],
    hotspots: [],
  };
}

/* ───────────── Resumable progress ───────────── */

export interface ImportMemory {
  storyId: string;
  unitIds: Record<string, string>;
  /** Uploaded storage paths by `${packagePath}:${size}`. */
  uploads: Record<string, string>;
  saved: boolean;
  location?: "created" | "skipped";
}
const MEMORY_KEY = "idir:story-import:v1";

export const uploadKey = (file: { path: string; size: number }) => `${file.path}:${file.size}`;

export function readImportMemory(): Record<string, ImportMemory> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(MEMORY_KEY) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, ImportMemory>)
      : {};
  } catch {
    return {};
  }
}
export function writeImportMemory(key: string, memory: ImportMemory) {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify({ ...readImportMemory(), [key]: memory }));
  } catch {
    /* storage blocked or full: the import still works, it just cannot be resumed */
  }
}

/** Runs `task` over `items` with at most `limit` running at once. */
export async function mapPool<T>(
  items: T[],
  limit: number,
  task: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      await task(items[index]!, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/** Retries a failing step (network hiccups) with a growing pause. */
export async function withRetry<T>(
  step: () => Promise<T>,
  tries = 4,
  wait = (ms: number) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      return await step();
    } catch (error) {
      lastError = error;
      if (attempt < tries - 1) await wait(600 * 2 ** attempt);
    }
  }
  throw lastError;
}
