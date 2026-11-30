import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { adminStoryQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { Header, Footer, LoadingState, Unavailable } from "@/components/library/shell";
import { Reader } from "@/components/library/reader";
import { StoryDetail } from "@/components/library/story-detail";
export const Route = createFileRoute("/_authenticated/admin/preview/$id")({
  validateSearch: z.object({
    view: z.enum(["details", "read"]).optional(),
    unit: z.string().optional(),
  }),
  loader: ({ params, context }) => context.queryClient.ensureQueryData(adminStoryQuery(params.id)),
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
  const { view, unit } = Route.useSearch();
  const { data } = useSuspenseQuery(adminStoryQuery(id));
  if (!data) return <Unavailable />;
  return view === "read" ? (
    <Reader story={data} requestedUnit={unit} preview />
  ) : (
    <>
      <Header />
      <StoryDetail story={data} preview />
      <Footer />
    </>
  );
}
