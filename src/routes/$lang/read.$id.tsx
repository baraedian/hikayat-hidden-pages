import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { storyQuery, languagesQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { isLocale, translate, useLanguage } from "@/lib/i18n";
import { LoadingState, Unavailable } from "@/components/library/shell";
import { Reader } from "@/components/library/reader";
export const Route = createFileRoute("/$lang/read/$id")({
  validateSearch: z.object({ unit: z.string().optional(), switched: z.boolean().optional() }),
  loader: async ({ params, context }) => {
    await context.queryClient.ensureQueryData(languagesQuery(params.id));
    return context.queryClient.ensureQueryData(
      storyQuery(params.id, isLocale(params.lang) ? params.lang : "ar"),
    );
  },
  head: ({ loaderData, params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    return metadata(
      loaderData?.title || translate("المكتبة", l),
      loaderData?.description || translate("هذه الترجمة غير متاحة بعد.", l),
      l,
    );
  },
  pendingComponent: LoadingState,
  component: ReadPage,
});
function ReadPage() {
  const { id } = Route.useParams();
  const { unit, switched } = Route.useSearch();
  const { locale } = useLanguage();
  const { data } = useSuspenseQuery(storyQuery(id, locale));
  const { data: available } = useSuspenseQuery(languagesQuery(id));
  return data ? (
    <Reader
      key={`${id}-${locale}`}
      story={data}
      requestedUnit={unit}
      switched={switched ?? false}
    />
  ) : (
    <Unavailable id={id} available={available} read unit={unit} />
  );
}
