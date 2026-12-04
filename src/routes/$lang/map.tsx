import { createFileRoute } from "@tanstack/react-router";
import { metadata } from "@/lib/library";
import { isLocale } from "@/lib/i18n";
import { AdventureMapPage } from "@/components/map/adventure-map-page";
import { adventureMapQuery } from "@/lib/map-queries";
const titles = { ar: "خريطة المغامرات", fr: "Carte d’aventure", en: "Adventure Map" };
const descs = {
  ar: "استكشف أماكن حكايات إيدير واجمع أختام جوازك الزمني.",
  fr: "Explore les lieux des histoires d’Idir et collectionne les tampons de ton passeport du temps.",
  en: "Explore the places in Idir’s stories and collect stamps in your time passport.",
};
export const Route = createFileRoute("/$lang/map")({
  head: ({ params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    return {
      ...metadata(titles[l], descs[l], l),
      links: [{ rel: "canonical", href: `https://idir.world/${l}/map` }],
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(adventureMapQuery),
  component: AdventureMapPage,
});
