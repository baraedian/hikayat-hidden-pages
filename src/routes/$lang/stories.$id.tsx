import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { storyQuery, languagesQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { isLocale, translate, useLanguage } from "@/lib/i18n";
import { Header, Footer, LoadingState, Unavailable } from "@/components/library/shell";
import { StoryDetail } from "@/components/library/story-detail";
export const Route = createFileRoute("/$lang/stories/$id")({
  loader: async ({ params, context }) => {
    await context.queryClient.ensureQueryData(languagesQuery(params.id));
    return context.queryClient.ensureQueryData(
      storyQuery(params.id, isLocale(params.lang) ? params.lang : "ar"),
    );
  },
  head: ({ loaderData, params }) => {
    const l = isLocale(params.lang) ? params.lang : "ar";
    return {
      ...metadata(
        loaderData?.seo_title || loaderData?.title || translate("هذه الحكاية غير متاحة", l),
        loaderData?.seo_description ||
          loaderData?.description ||
          translate("هذه الترجمة غير متاحة بعد.", l),
        l,
      ),
      links: [{ rel: "canonical", href: `https://idir.world/${l}/stories/${params.id}` }],
    };
  },
  pendingComponent: LoadingState,
  component: StoryPage,
});
function StoryPage() {
  const { id } = Route.useParams();
  const { locale } = useLanguage();
  const { data } = useSuspenseQuery(storyQuery(id, locale));
  const { data: available } = useSuspenseQuery(languagesQuery(id));
  return (
    <>
      <Header />
      {data ? <StoryDetail story={data} /> : <Unavailable id={id} available={available} />}
      <Footer />
    </>
  );
}
