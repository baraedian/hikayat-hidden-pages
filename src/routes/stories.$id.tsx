import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { storyQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { Header, Footer, LoadingState, Unavailable } from "@/components/library/shell";
import { StoryDetail } from "@/components/library/story-detail";
export const Route = createFileRoute("/stories/$id")({
  loader: ({ params, context }) => context.queryClient.ensureQueryData(storyQuery(params.id)),
  head: ({ loaderData }) =>
    metadata(
      loaderData?.title ?? "حكاية غير متاحة",
      loaderData?.description ?? "هذه الحكاية غير متاحة للقراءة.",
    ),
  pendingComponent: LoadingState,
  component: StoryPage,
});
function StoryPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(storyQuery(id));
  return (
    <>
      <Header />
      {data ? <StoryDetail story={data} /> : <Unavailable />}
      <Footer />
    </>
  );
}
