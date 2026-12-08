import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { localizedLibraryQuery } from "@/lib/story-queries";
import { settingsQuery } from "@/lib/settings-query";
import { useLanguage } from "@/lib/i18n";
import { Header, Footer } from "./shell";
import { StoryCard } from "./story-card";
import { GeometricMark } from "./art";
import { BrandLogo } from "./brand-logo";
export function LibraryPage() {
  const { locale, t, dir } = useLanguage();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [category, setCategory] = useState("");
  const { data: stories } = useSuspenseQuery(localizedLibraryQuery(locale));
  const filtered = stories.filter((s) => !category || s.category_id === category);
  return (
    <>
      <Header />
      <section className="library-intro">
        <div className="site-width intro-inner" dir="ltr">
          <BrandLogo className="intro-logo" />
          <div className="intro-copy locale-fade" dir={dir} key={locale}>
            <span className="intro-eyebrow">
              <Sparkles className="size-4" />
              {t("من المغرب، إلى خيال صغير")}
            </span>
            <h1>
              {t("لكل مغامرة")}
              <br />
              <span className="text-link">{t("بابٌ جديد")}</span>
            </h1>
            <p>
              {t(
                "حكايات تجمع إيدير وأبور وإيتري وتيفا في عالمٍ من الفضول والصداقة، حيث تبدأ المغامرة بصفحة.",
              )}
            </p>
            <Button
              variant="default"
              className="mt-6"
              onClick={() =>
                document.getElementById("library")?.scrollIntoView({
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "instant"
                    : "smooth",
                })
              }
            >
              <BookOpen />
              {t("اكتشف الحكايات")}
              <ArrowLeft />
            </Button>
          </div>
        </div>
      </section>
      <main className="site-width" id="library">
        <div className="library-toolbar" dir="ltr">
          <div className="library-heading locale-fade" dir={dir} key={locale}>
            <h2 className="section-label">{t("مكتبة الحكايات")}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              {t("عوالم قريبة من القلب، تنتظر أن تُكتشف")}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-4 pt-4">
          <div className="flex gap-2 flex-wrap">
            {settings.categories
              .filter((c) => c[locale] && c.en.trim().toLowerCase() !== "from 9-11")
              .map((c) => (
                <Button
                  key={c.id}
                  variant={category === c.id ? "secondary" : "outline"}
                  onClick={() => setCategory(category === c.id ? "" : c.id)}
                >
                  {c[locale]}
                </Button>
              ))}
          </div>
        </div>
        {filtered.length > 0 ? (
          <div className="story-grid">
            {filtered.map((s) => (
              <StoryCard key={s.id} story={s} />
            ))}
          </div>
        ) : (
          <section className="empty-library">
            <div className="empty-emblem">
              <GeometricMark className="size-16" />
            </div>
            <h3>{stories.length ? t("لا توجد حكايات بعد") : t("حكاياتنا الأولى في الطريق")}</h3>
            <p>{t("نُحضّر الحكايات بعناية. ستظهر هنا عندما تصبح جاهزة للقراءة.")}</p>
            {stories.length > 0 && (
              <Button
                variant="link"
                onClick={() => setCategory("")}
              >
                {t("عرض كل الحكايات")}
              </Button>
            )}
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
