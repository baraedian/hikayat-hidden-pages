import { createFileRoute } from "@tanstack/react-router";
import { localizedLibraryQuery } from "@/lib/story-queries";
import { settingsQuery } from "@/lib/settings-query";
import { metadata } from "@/lib/library";
import { isLocale, translate } from "@/lib/i18n";
import { LibraryPage } from "@/components/library/library-page";
import { LoadingState } from "@/components/library/shell";
export const Route = createFileRoute("/$lang/")({
  loader: async ({ params, context }) => {
    const locale = isLocale(params.lang) ? params.lang : "ar";
    await context.queryClient.ensureQueryData(settingsQuery);
    return context.queryClient.ensureQueryData(localizedLibraryQuery(locale));
  },
  head: ({ params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    return {
      ...metadata(translate("المكتبة", l), translate("حكايات أصلية من المغرب", l), l),
      links: [{ rel: "canonical", href: `https://idir.world/${l}` }],
    };
  },
  component: LibraryPage,
  pendingComponent: LoadingState,
});
