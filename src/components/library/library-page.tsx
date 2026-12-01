import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search, BookOpen, ArrowLeft, Sparkles, Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { matchesStory } from "@/lib/library";
import { localizedLibraryQuery } from "@/lib/story-queries";
import { settingsQuery } from "@/lib/settings-query";
import { useLanguage } from "@/lib/i18n";
import { progressKey } from "@/lib/editions";
import { readPosition, readingProgress } from "@/lib/progress";
import { Header, Footer } from "./shell";
import { StoryCard } from "./story-card";
import { GeometricMark } from "./art";
import { BrandLogo } from "./brand-logo";
export function LibraryPage() {
  const { locale, t, dir } = useLanguage();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [category, setCategory] = useState("");
  const { data: stories } = useSuspenseQuery(localizedLibraryQuery(locale));
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState<Record<string, number>>({});
  useEffect(() => {
    const next: Record<string, number> = {};
    stories.forEach((s) => {
      const p = readPosition(progressKey(s.id, locale));
      if (p) next[s.id] = readingProgress(s, p);
    });
    setSaved(next);
  }, [stories, locale]);
  const filtered = stories.filter(
    (s) => matchesStory(s, search, "all", "all") && (!category || s.category_id === category),
  );
  const continuing = stories.filter((s) => saved[s.id] !== undefined && (saved[s.id] ?? 0) < 100);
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
        {continuing.length > 0 && (
          <section className="py-8 border-b border-border">
            <h2 className="section-label flex items-center gap-3">
              <Bookmark className="size-6 text-progress" />
              {t("تابع القراءة")}
            </h2>
            <div className="flex flex-wrap gap-6 mt-5">
              {continuing.map((s) => (
                <Button key={s.id} asChild variant="outline">
                  <Link to="/$lang/read/$id" params={{ lang: locale, id: s.id }}>
                    {s.title} · {(saved[s.id] ?? 0).toLocaleString(locale)}٪<ArrowLeft />
                  </Link>
                </Button>
              ))}
            </div>
          </section>
        )}
        <div className="library-toolbar" dir="ltr">
          <label className="search-field" dir={dir}>
            <span className="sr-only">{t("ابحث عن حكاية")}</span>
            <Search />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("ابحث عن حكاية…")}
              type="search"
            />
          </label>
          <div className="library-heading locale-fade" dir={dir} key={locale}>
            <h2 className="section-label">{t("مكتبة الحكايات")}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              {t("عوالم قريبة من القلب، تنتظر أن تُكتشف")}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-4 pt-6">
          <div className="flex gap-2 flex-wrap">
            {settings.categories
              .filter((c) => c[locale])
              .map((c) => (
                <Button
                  key={c.id}
                  variant={category === c.id ? "secondary" : "outline"}
                  onClick={() => setCategory(c.id)}
                >
                  {c[locale]}
                </Button>
              ))}
            <Button
              className="filter-button"
              variant="default"
              onClick={() => {
                setSearch("");
                setCategory("");
              }}
            >
              {t("كل الحكايات")}
            </Button>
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
            <h3>
              {stories.length ? t("لم نجد حكاية بهذا الاسم") : t("حكاياتنا الأولى في الطريق")}
            </h3>
            <p>
              {stories.length
                ? t("جرّب عنوانًا آخر أو اختر كل الحكايات.")
                : t("نُحضّر الحكايات بعناية. ستظهر هنا عندما تصبح جاهزة للقراءة.")}
            </p>
            {stories.length > 0 && (
              <Button
                variant="link"
                onClick={() => {
                  setSearch("");
                }}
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
