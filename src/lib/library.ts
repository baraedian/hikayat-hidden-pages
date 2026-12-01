import { z } from "zod";

export const BRAND = "مغامرات إيدير";
export const BRAND_LOGO_ALT = "مغامرات إيدير — إيدير وإيتري وتيفا";
export const unitSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  text: z.string().default(""),
  image_path: z.string().default(""),
  image_alt: z.string().default(""),
});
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
});
export type StoryInput = z.infer<typeof storySchema>;
export type Unit = z.infer<typeof unitSchema> & { image_url?: string };
export type Story = Omit<StoryInput, "units"> & { units: Unit[]; cover_url?: string };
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
      .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .trim();
  return (
    normalize(story.title).includes(normalize(search)) &&
    (age === "all" || story.age_group === age) &&
    (mode === "all" || story.mode === mode)
  );
}
export function canPublish(story: StoryInput) {
  return (
    !story.is_sample &&
    Boolean(
      story.title.trim() &&
      story.description.trim() &&
      story.units.length &&
      story.units.every((u) => u.text.trim()),
    ) &&
    (!story.cover_path || Boolean(story.cover_alt.trim())) &&
    (story.mode !== "illustrated" ||
      story.units.every((u) => !u.image_path || Boolean(u.image_alt.trim())))
  );
}
export function metadata(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | ${BRAND}` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | ${BRAND}` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
