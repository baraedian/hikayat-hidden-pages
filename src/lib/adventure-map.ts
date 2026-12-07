import { z } from "zod";
import type { Locale } from "./i18n";

export type Tr = Record<Locale, string>;
export type Rank = "junior" | "keeper" | "master";
export type HotspotKind = "fact" | "character";

export const quizOptionSchema = z.object({
  id: z.string(),
  text_ar: z.string().default(""),
  text_fr: z.string().default(""),
  text_en: z.string().default(""),
  is_correct: z.boolean().default(false),
});
export type QuizOption = z.infer<typeof quizOptionSchema>;

export const hotspotSchema = z.object({
  id: z.string().uuid(),
  location_id: z.string(),
  x_percent: z.coerce.number().min(0).max(100),
  y_percent: z.coerce.number().min(0).max(100),
  kind: z.enum(["fact", "character"]).default("fact"),
  title_ar: z.string().default(""),
  title_fr: z.string().default(""),
  title_en: z.string().default(""),
  fact_ar: z.string().default(""),
  fact_fr: z.string().default(""),
  fact_en: z.string().default(""),
  speaker_name_ar: z.string().default(""),
  speaker_name_fr: z.string().default(""),
  speaker_name_en: z.string().default(""),
  dialogue_ar: z.string().default(""),
  dialogue_fr: z.string().default(""),
  dialogue_en: z.string().default(""),
});
export type MapHotspot = z.infer<typeof hotspotSchema>;

export const locationSchema = z.object({
  id: z.string().min(1),
  order_index: z.coerce.number().int(),
  status: z.enum(["active", "coming_soon"]),
  x_percent: z.coerce.number().min(0).max(100),
  y_percent: z.coerce.number().min(0).max(100),
  title_ar: z.string().default(""),
  title_fr: z.string().default(""),
  title_en: z.string().default(""),
  subtitle_ar: z.string().default(""),
  subtitle_fr: z.string().default(""),
  subtitle_en: z.string().default(""),
  stamp_name_ar: z.string().default(""),
  stamp_name_fr: z.string().default(""),
  stamp_name_en: z.string().default(""),
  stamp_image_url: z.string().default(""),
  stamp_image_display: z.string().default(""),
  scene_image_url: z.string().default(""),
  scene_image_display: z.string().default(""),
  story_id: z.string().uuid().nullable(),
  clock_year: z.number().int().min(1).max(9999).nullable().default(null),
  quiz_question_ar: z.string().default(""),
  quiz_question_fr: z.string().default(""),
  quiz_question_en: z.string().default(""),
  quiz_options: z.array(quizOptionSchema).default([]),
  hotspots: z.array(hotspotSchema).default([]),
});
export type MapLocation = z.infer<typeof locationSchema>;

export const settingsSchema = z.object({
  map_image_url: z.string().default(""),
  map_image_display: z.string().default(""),
  show_travel_path: z.boolean().default(true),
});
export type MapSettings = z.infer<typeof settingsSchema>;

export const collectionSchema = z.object({
  story_id: z.string().uuid(),
  picture_url: z.string().default(""),
  picture_display: z.string().default(""),
  map_image_url: z.string().default(""),
  map_image_display: z.string().default(""),
  show_travel_path: z.boolean().default(true),
});
export type MapCollection = z.infer<typeof collectionSchema>;

export interface AdventureMapData {
  settings: MapSettings;
  locations: MapLocation[];
  collections: MapCollection[];
}

export type LocalizedField =
  "title" | "subtitle" | "stamp_name" | "quiz_question" | "fact" | "speaker_name" | "dialogue";

/** Empty translations deliberately fall back to the required Arabic wording. */
export function localized<T extends LocalizedField>(
  row: Record<`${T}_${Locale}`, string>,
  field: T,
  locale: Locale,
): string {
  return row[`${field}_${locale}`] || row[`${field}_ar`];
}

export function explorerRank(stamps: number): Rank {
  if (stamps >= 4) return "master";
  if (stamps >= 2) return "keeper";
  return "junior";
}
export const rankNames: Record<Rank, Tr> = {
  junior: { ar: "مستكشف مبتدئ", fr: "Jeune explorateur", en: "Junior Explorer" },
  keeper: { ar: "حارس الذاكرة", fr: "Gardien de la mémoire", en: "Memory Keeper" },
  master: { ar: "مؤرخ مغامر", fr: "Maître historien du temps", en: "Master Time Historian" },
};

export type Passport = Record<string, string>;
export interface SceneProgress {
  found: string[];
  bonus: boolean;
}
export type MapProgress = Record<string, SceneProgress>;
const PASSPORT_KEY = "idir:passport:v1";
const PROGRESS_KEY = "idir:map-progress:v1";

export function readPassport(): Passport {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PASSPORT_KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}
export function stampCity(passport: Passport, id: string, now = new Date()): Passport {
  if (passport[id]) return passport;
  const next = { ...passport, [id]: now.toISOString() };
  try {
    localStorage.setItem(PASSPORT_KEY, JSON.stringify(next));
  } catch {
    /* blocked storage */
  }
  return next;
}
export function readMapProgress(): MapProgress {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const result: MapProgress = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const item = value as Record<string, unknown>;
      result[id] = {
        found: Array.isArray(item["found"])
          ? item["found"].filter((x): x is string => typeof x === "string")
          : [],
        bonus: item["bonus"] === true,
      };
    }
    return result;
  } catch {
    return {};
  }
}
export function discoverHotspot(
  progress: MapProgress,
  locationId: string,
  hotspotId: string,
  allHotspotIds: string[],
): { progress: MapProgress; completed: boolean } {
  const previous = progress[locationId] ?? { found: [], bonus: false };
  if (!allHotspotIds.includes(hotspotId)) return { progress, completed: false };
  const found = previous.found.includes(hotspotId)
    ? previous.found
    : [...previous.found, hotspotId];
  const completed =
    !previous.bonus && allHotspotIds.length > 0 && allHotspotIds.every((id) => found.includes(id));
  const next = { ...progress, [locationId]: { found, bonus: previous.bonus || completed } };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* blocked storage */
  }
  return { progress: next, completed };
}
export function foundInScene(progress: MapProgress, location: MapLocation): number {
  const valid = new Set(location.hotspots.map((h) => h.id));
  return (progress[location.id]?.found ?? []).filter((id) => valid.has(id)).length;
}

export function emptyLocation(id: string = crypto.randomUUID(), order = 0): MapLocation {
  return locationSchema.parse({
    id,
    order_index: order,
    status: "active",
    x_percent: 50,
    y_percent: 50,
    story_id: null,
    quiz_options: [
      { id: "a", is_correct: true },
      { id: "b", is_correct: false },
      { id: "c", is_correct: false },
    ],
    hotspots: [],
  });
}
export function emptyHotspot(locationId: string, x: number, y: number): MapHotspot {
  return hotspotSchema.parse({
    id: crypto.randomUUID(),
    location_id: locationId,
    x_percent: x,
    y_percent: y,
    kind: "fact",
  });
}
