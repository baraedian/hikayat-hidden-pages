import { canPublish, editionSchema, type Edition, type Story } from "./library";
import { languages, type Locale } from "./i18n";
export function editionsFor(story: Story): Edition[] {
  return languages.map(
    (locale) =>
      story.translations?.find((e) => e.locale === locale) ??
      editionSchema.parse({
        locale,
        status: locale === "ar" ? (story.published ? "published" : "draft") : "absent",
        ...(locale === "ar" ? story : {}),
        units: locale === "ar" ? story.units : story.units.map((u) => ({ id: u.id })),
      }),
  );
}
export function editionStory(story: Story, edition: Edition): Story {
  return {
    ...story,
    ...edition,
    locale: edition.locale,
    published: edition.status === "published",
    cover_path: edition.cover_path || story.cover_path,
    ...(edition.cover_path === story.cover_path && story.cover_url
      ? { cover_url: story.cover_url }
      : {}),
    units: story.units.map((u) => {
      const x = edition.units.find((v) => v.id === u.id);
      return {
        ...u,
        title: x?.title ?? "",
        text: x?.text ?? "",
        text_without_diacritics: x?.text_without_diacritics ?? "",
        image_alt: x?.image_alt ?? "",
        image_path: x?.image_path || u.image_path,
      };
    }),
  };
}
export function editionCanPublish(story: Story, edition: Edition) {
  return canPublish(editionStory(story, edition));
}
export function progressKey(id: string, locale: Locale) {
  return locale === "ar" ? id : `${id}:${locale}`;
}
export function switchPosition(units: { id: string }[], requested: string | undefined) {
  return {
    unitId: units.find((u) => u.id === requested)?.id ?? units[0]?.id ?? "",
    fallback: Boolean(requested && !units.some((u) => u.id === requested)),
  };
}
