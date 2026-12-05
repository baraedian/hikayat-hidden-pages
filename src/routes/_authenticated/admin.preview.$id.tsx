import { PreviewLanguage } from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { previewQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { Header, Footer, LoadingState, Unavailable } from "@/components/library/shell";
import { Reader } from "@/components/library/reader";
import { StoryDetail } from "@/components/library/story-detail";
export const Route = createFileRoute("/_authenticated/admin/preview/$id")({
  validateSearch: z.object({
    view: z.enum(["details", "read"]).optional(),
    unit: z.string().optional(),
    locale: z.enum(["ar", "fr", "en"]).default("ar"),
    device: z.enum(["desktop", "mobile"]).default("desktop"),
  }),
  loaderDeps: ({ search }) => ({ locale: search.locale }),
  loader: ({ params, context, deps }) =>
    context.queryClient.ensureQueryData(previewQuery(params.id, deps.locale)),
  head: () => ({
    ...metadata("معاينة خاصة", "معاينة القصة قبل نشرها."),
    meta: [
      ...metadata("معاينة خاصة", "معاينة القصة قبل نشرها.").meta,
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  pendingComponent: LoadingState,
  component: Preview,
});
function Preview() {
  const { id } = Route.useParams();
  const { view, unit, locale, device } = Route.useSearch();
  const { data } = useSuspenseQuery(previewQuery(id, locale));
  if (!data) return <Unavailable />;
  return view === "read" ? (
    <div className={`preview-${device}`} lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <PreviewLanguage locale={locale}>
        <Reader
          key={`${id}-${locale}`}
          story={data}
          requestedUnit={unit}
          forceMobile={device === "mobile"}
          preview
        />
      </PreviewLanguage>
    </div>
  ) : (
    <>
      <Header />
      <PreviewLanguage locale={locale}>
        <StoryDetail story={data} preview />
      </PreviewLanguage>
      <Footer />
    </>
  );
}
