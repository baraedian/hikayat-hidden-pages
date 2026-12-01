import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search, BookOpen, ArrowLeft, Sparkles, Bookmark, Feather } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRAND, metadata, matchesStory } from "@/lib/library";
import { libraryQuery } from "@/lib/story-queries";
import { readPosition, readingProgress } from "@/lib/progress";
import { Header, Footer, LoadingState } from "@/components/library/shell";
import { StoryCard } from "@/components/library/story-card";
import { GeometricMark } from "@/components/library/art";
import { BrandLogo } from "@/components/library/brand-logo";
export const Route = createFileRoute("/")({
  head: () =>
    metadata("المكتبة", "حكايات مغربية أصلية للأطفال، وقراءة عربية هادئة مع إيدير وأصدقائه."),
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryQuery),
  pendingComponent: LoadingState,
  component: Library,
});
function Library() {
  const { data: stories } = useSuspenseQuery(libraryQuery);
  const [search, setSearch] = useState("");
  const [age, setAge] = useState("all");
  const [mode, setMode] = useState("all");
  const [saved, setSaved] = useState<Record<string, number>>({});
  useEffect(() => {
    const next: Record<string, number> = {};
    stories.forEach((s) => {
      const p = readPosition(s.id);
      if (p) next[s.id] = readingProgress(s, p);
    });
    setSaved(next);
  }, [stories]);
  const filtered = stories.filter((s) => matchesStory(s, search, age, mode));
  const continuing = stories.filter((s) => saved[s.id] !== undefined && (saved[s.id] ?? 0) < 100);
  return (
    <>
      <Header />
      <section className="library-intro">
        <div className="site-width intro-inner">
          <div className="intro-copy">
            <span className="intro-eyebrow">
              <Sparkles className="size-4" />
              من المغرب، إلى خيال صغير
            </span>
            <h1>
              لكل مغامرة
              <br />
              <span className="text-link">بابٌ جديد</span>
            </h1>
            <p>
              حكايات تجمع إيدير وأبور وإيتري وتيفا في عالمٍ من الفضول والصداقة، حيث تبدأ المغامرة
              بصفحة.
            </p>
            <Button
              variant="default"
              className="mt-6"
              onClick={() =>
                document
                  .getElementById("library")
                  ?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                  })
              }
            >
              <BookOpen />
              اكتشف الحكايات
              <ArrowLeft />
            </Button>
          </div>
          <BrandLogo className="intro-logo" />
        </div>
      </section>
      <main className="site-width" id="library">
        {continuing.length > 0 && (
          <section className="py-8 border-b border-border">
            <h2 className="section-label flex items-center gap-3">
              <Bookmark className="size-6 text-progress" />
              تابع القراءة
            </h2>
            <div className="flex flex-wrap gap-6 mt-5">
              {continuing.map((s) => (
                <Button key={s.id} asChild variant="outline">
                  <Link to="/read/$id" params={{ id: s.id }}>
                    {s.title} · {(saved[s.id] ?? 0).toLocaleString("ar")}٪<ArrowLeft />
                  </Link>
                </Button>
              ))}
            </div>
          </section>
        )}
        <div className="library-toolbar">
          <div>
            <h2 className="section-label">مكتبة الحكايات</h2>
            <p className="text-xs text-muted-foreground mt-1">
              عوالم قريبة من القلب، تنتظر أن تُكتشف
            </p>
          </div>
          <label className="search-field">
            <span className="sr-only">ابحث عن حكاية</span>
            <Search />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن حكاية…"
              type="search"
            />
          </label>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-4 pt-6">
          <div className="flex gap-2" role="group" aria-label="الفئة العمرية">
            <Button
              className="filter-button"
              variant={age === "all" ? "default" : "ghost"}
              onClick={() => setAge("all")}
              aria-pressed={age === "all"}
            >
              كل الحكايات
            </Button>
            <Button
              className="filter-button"
              variant={age === "9-11" ? "default" : "ghost"}
              onClick={() => setAge("9-11")}
              aria-pressed={age === "9-11"}
            >
              ٩–١١ سنة
            </Button>
          </div>
          <label className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>نوع الحكاية</span>
            <select
              className="max-w-40 text-xs"
              aria-label="نوع الحكاية"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="all">جميع الأنواع</option>
              <option value="chapters">حكايات بفصول</option>
              <option value="illustrated">قصص مصوّرة</option>
            </select>
          </label>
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
            <h3>{stories.length ? "لم نجد حكاية بهذا الاسم" : "حكاياتنا الأولى في الطريق"}</h3>
            <p>
              {stories.length
                ? "جرّب عنوانًا آخر أو اختر كل الحكايات."
                : `نُحضّر لكم ${BRAND} بعناية. ستجدون هنا القصص حين تصبح جاهزة للقراءة.`}
            </p>
            {stories.length > 0 && (
              <Button
                variant="link"
                onClick={() => {
                  setSearch("");
                  setAge("all");
                  setMode("all");
                }}
              >
                عرض كل الحكايات
              </Button>
            )}
          </section>
        )}
        <section className="library-note">
          <Feather />
          <div>
            <h3>حكايات منّا… لأطفالنا</h3>
            <p>
              من دفء البيت إلى أسرار مكتبة الجد أزواو، حكايات أصلية تحتفي بالخيال والصداقة وجمال
              الاكتشاف.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
