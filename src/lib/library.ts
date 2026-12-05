import { z } from "zod";

export const BRAND = "مغامرات إيدير";
export const BRAND_LOGO_ALT = "مغامرات إيدير — إيدير وإيتري وتيفا";
export const unitSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  text: z.string().default(""),
  text_without_diacritics: z.string().optional(),
  image_path: z.string().default(""),
  image_portrait_path: z.string().optional(),
  image_alt: z.string().default(""),
});
export const editionSchema = z.object({
  locale: z.enum(["ar", "fr", "en"]),
  status: z.enum(["absent", "draft", "published"]),
  title: z.string().default(""),
  description: z.string().default(""),
  cover_path: z.string().default(""),
  cover_alt: z.string().default(""),
  audio_path: z.string().default(""),
  video_path: z.string().default(""),
  seo_title: z.string().default(""),
  seo_description: z.string().default(""),
  units: z.array(unitSchema).default([]),
});
export type Edition = z.infer<typeof editionSchema>;
export const storySchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string(),
  age_group: z.literal("9-11"),
  mode: z.enum(["chapters", "illustrated"]),
  author: z.string(),
  illustrator: z.string(),
  cover_path: z.string(),
  cover_alt: z.string(),
  units: z.array(unitSchema),
  published: z.boolean(),
  is_sample: z.boolean(),
  category_id: z.string().optional(),
  locale: z.enum(["ar", "fr", "en"]).optional(),
  translations: z.array(editionSchema).optional(),
  available_languages: z.array(z.enum(["ar", "fr", "en"])).optional(),
  audio_path: z.string().optional(),
  video_path: z.string().optional(),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
});
export type StoryInput = z.infer<typeof storySchema>;
export type Unit = z.infer<typeof unitSchema> & {
  image_url?: string;
  image_portrait_url?: string;
};
export type Story = Omit<StoryInput, "units"> & {
  units: Unit[];
  cover_url?: string;
  audio_url?: string;
  video_url?: string;
};
export function paragraphs(text: string) {
  return text.split(/\n\s*\n/).filter((p) => p.trim());
}
export function matchesStory(
  story: Pick<Story, "title" | "age_group" | "mode">,
  search: string,
  age: string,
  mode: string,
) {
  const normalize = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[\p{M}\u0640]/gu, "")
      .replace(/[أإآ]/g, "ا")
      .trim();
  return (
    normalize(story.title).toLocaleLowerCase().includes(normalize(search).toLocaleLowerCase()) &&
    (age === "all" || story.age_group === age) &&
    (mode === "all" || story.mode === mode)
  );
}
export function hasStoryContent(
  story: Pick<StoryInput, "units" | "cover_path" | "audio_path" | "video_path">,
) {
  return Boolean(
    story.cover_path.trim() ||
      story.audio_path?.trim() ||
      story.video_path?.trim() ||
      story.units.some(
        (u) =>
          u.text.trim() ||
          u.text_without_diacritics?.trim() ||
          u.image_path.trim() ||
          u.image_portrait_path?.trim(),
      ),
  );
}
export function canPublish(story: StoryInput) {
  return Boolean(story.title.trim()) && hasStoryContent(story);
}
export function metadata(title: string, description: string, locale: "ar" | "fr" | "en" = "ar") {
  return {
    meta: [
      {
        title: `${title} | ${locale === "fr" ? "Les aventures d’Idir" : locale === "en" ? "Idir’s Adventures" : BRAND}`,
      },
      { name: "description", content: description },
      {
        property: "og:title",
        content: `${title} | ${locale === "fr" ? "Les aventures d’Idir" : locale === "en" ? "Idir’s Adventures" : BRAND}`,
      },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
