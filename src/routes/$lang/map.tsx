import { createFileRoute } from "@tanstack/react-router";
import { metadata } from "@/lib/library";
import { isLocale } from "@/lib/i18n";
import { AdventureMapPage } from "@/components/map/adventure-map-page";
import { adventureMapQuery } from "@/lib/map-queries";
import { localizedLibraryQuery } from "@/lib/story-queries";
import { heroSearch } from "@/lib/map-heroes";
const titles = {
  ar: "ساعة الجد السحرية · خريطة المغامرات",
  fr: "L’horloge magique de grand-père · Carte d’aventure",
  en: "Grandpa’s Magic Clock · Adventure Map",
};
const descs = {
  ar: "أدِر عقرب ساعة الجد، وسافر عبر الضباب السحري إلى أزمنة حكايات إيدير، واجمع بطاقات الأبطال.",
  fr: "Tourne l’aiguille de l’horloge de grand-père, voyage dans la brume magique vers les époques des histoires d’Idir et collectionne les cartes de héros.",
  en: "Turn the hand of Grandpa’s clock, travel through the magic fog to the times of Idir’s stories and collect hero cards.",
};
export const Route = createFileRoute("/$lang/map")({
  head: ({ params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    return {
      ...metadata(titles[l], descs[l], l),
      links: [{ rel: "canonical", href: `https://idir.world/${l}/map` }],
    };
  },
  // ?hero=<storyId> opens the map on that story's adventure.
  validateSearch: heroSearch,
  loader: ({ context, params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    // Heroes come from published stories: the current language plus Arabic (not every
    // story is translated yet).
    return Promise.all([
      context.queryClient.ensureQueryData(adventureMapQuery),
      context.queryClient.ensureQueryData(localizedLibraryQuery(l)),
      l === "ar" ? null : context.queryClient.ensureQueryData(localizedLibraryQuery("ar")),
    ]);
  },
  component: AdventureMapPage,
});
