import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { metadata } from "@/lib/library";
export const Route = createFileRoute("/stories/$id")({
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: "/$lang/stories/$id",
      params: { lang: "ar", id: params.id },
      search,
      statusCode: 301,
    });
  },
  head: () => metadata("المكتبة", "حكايات مغربية أصلية للأطفال."),
});
