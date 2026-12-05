import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { isLocale } from "@/lib/i18n";
import { metadata } from "@/lib/library";
import { LoadingState } from "@/components/library/shell";
export const Route = createFileRoute("/")({
  head: () => metadata("المكتبة", "حكايات مغربية أصلية للأطفال."),
  component: DefaultLanguage,
});
function DefaultLanguage() {
  const navigate = useNavigate();
  useEffect(() => {
    let language = "ar";
    try {
      language = localStorage.getItem("idir:language") ?? "ar";
    } catch {
      // Storage can be unavailable (private mode); fall back to Arabic.
    }
    void navigate({
      to: "/$lang",
      params: { lang: isLocale(language) ? language : "ar" },
      replace: true,
    });
  }, [navigate]);
  return <LoadingState />;
}
