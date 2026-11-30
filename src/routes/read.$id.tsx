import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { storyQuery } from "@/lib/story-queries";
import { metadata } from "@/lib/library";
import { LoadingState, Unavailable } from "@/components/library/shell";
import { Reader } from "@/components/library/reader";
export const Route = createFileRoute("/read/$id")({
  validateSearch: z.object({ unit: z.string().optional() }),
  loader: ({ params, context }) => context.queryClient.ensureQueryData(storyQuery(params.id)),
  head: ({ loaderData }) =>
    metadata(
      loaderData ? `قراءة ${loaderData.title}` : "القراءة",
      "اقرأ الحكاية بالعربية، واستأنف من موضعك المحفوظ.",
    ),
  pendingComponent: LoadingState,
  component: ReadPage,
});
function ReadPage() {
  const { id } = Route.useParams();
  const { unit } = Route.useSearch();
  const { data } = useSuspenseQuery(storyQuery(id));
  return data ? <Reader story={data} requestedUnit={unit} /> : <Unavailable />;
}
