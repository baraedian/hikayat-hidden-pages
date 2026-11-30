import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { adminStoryQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { Header, Footer, LoadingState, Unavailable } from "@/components/library/shell";
import { StoryEditor } from "@/components/library/story-editor";
export const Route = createFileRoute("/_authenticated/admin/edit/$id")({
  head: () => metadata("تحرير الحكاية", "تحرير النص والرسوم وترتيب الصفحات أو الفصول."),
  loader: ({ params, context }) => context.queryClient.ensureQueryData(adminStoryQuery(params.id)),
  pendingComponent: LoadingState,
  component: Edit,
});
function Edit() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(adminStoryQuery(id));
  return (
    <>
      <Header />
      {data ? <StoryEditor key={data.id} initial={data} /> : <Unavailable />}
      <Footer />
    </>
  );
}
