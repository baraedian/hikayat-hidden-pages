import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Sparkles,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { localizedLibraryQuery } from "@/lib/story-queries";
import { adventureMapPreviewQuery } from "@/lib/map-queries";
import { settingsQuery } from "@/lib/settings-query";
import { useLanguage } from "@/lib/i18n";
import { swipeStep } from "@/lib/reader-presentation";
import type { Story } from "@/lib/library";
import { Header, Footer } from "./shell";
import { Cover, StoryCard } from "./story-card";
import { GeometricMark } from "./art";

function featuredStories(stories: Story[]) {
  const titles = [
    /sayyida|al[-\s]?hurra|السيدة|الحرة|الحرّة/i,
    /khattabi|abdelkrim|الخطابي|عبد\s?الكريم/i,
  ];
  const selected = titles
    .map((pattern) => stories.find((story) => pattern.test(story.title)))
    .filter((story): story is Story => Boolean(story));
  for (const story of stories) {
    if (selected.length >= 2) break;
    if (!selected.some((featured) => featured.id === story.id)) selected.push(story);
  }
  return selected.slice(0, 2);
}

export function LibraryPage() {
  const { locale, t, dir } = useLanguage();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [category, setCategory] = useState("");
  const { data: stories } = useSuspenseQuery(localizedLibraryQuery(locale));
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const paused = hovered || focusWithin;
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const books = featuredStories(stories);
  const mapPreview = useQuery({ ...adventureMapPreviewQuery, enabled: index === 1 });
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    const syncTimer = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
      if (!paused && !reducedMotion.matches) {
        timer = window.setInterval(() => setIndex((i) => (i + 1) % 2), 8000);
      }
    };
    syncTimer();
    reducedMotion.addEventListener("change", syncTimer);
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      reducedMotion.removeEventListener("change", syncTimer);
    };
  }, [paused]);
  const filtered = stories.filter((s) => !category || s.category_id === category);
  return (
    <>
      <Header />
      <section
        className="library-intro"
        aria-label={t("مقدمة الصفحة الرئيسية")}
        aria-roledescription={t("عرض شرائح")}
      >
        <div
          className="hero-container intro-inner"
          dir={dir}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocusWithin(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setFocusWithin(false);
            }
          }}
          onTouchStart={(event) => {
            if (event.touches.length !== 1) {
              touchStart.current = null;
              return;
            }
            const point = event.touches[0];
            if (point) touchStart.current = { x: point.clientX, y: point.clientY };
          }}
          onTouchCancel={() => {
            touchStart.current = null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            const end = event.changedTouches[0];
            if (!start || !end) return;
            const step = swipeStep(end.clientX - start.x, end.clientY - start.y, dir);
            if (step) setIndex((i) => (i + step + 2) % 2);
          }}
        >
          <div className="intro-copy hero-copy" dir={dir} key={`${locale}-${index}`}>
            <span className="intro-eyebrow">
              {index === 0 ? <Sparkles aria-hidden="true" /> : <Compass aria-hidden="true" />}
              {t(index === 0 ? "مغامرات سحرية عبر الزمن" : "رحلة تفاعلية")}
            </span>
            <h1>
              {t(
                index === 0
                  ? "كل مغامرة تفتح باباً جديداً"
                  : "سافر عبر تاريخ المغرب على خريطة المغامرات",
              )}
            </h1>
            <p>
              {t(
                index === 0
                  ? "انضم إلى إيدير وإيتري وتيفا في مكتبة الجد أزواو، حيث تفتح ساعة سحرية أبواباً لا تُنسى من تاريخ المغرب."
                  : "رافق إيدير وإيتري وتيفا من مدينة إلى أخرى، واجمع الأختام التاريخية، وأكمل المهام التفاعلية في كل محطة.",
              )}
            </p>
            {index === 0 ? (
              <Button
                variant="default"
                className="hero-cta"
                onClick={() =>
                  document.getElementById("library")?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                  })
                }
              >
                {t("تصفح المكتبة")}
                {dir === "rtl" ? (
                  <ArrowLeft aria-hidden="true" />
                ) : (
                  <ArrowRight aria-hidden="true" />
                )}
              </Button>
            ) : (
              <Button asChild variant="default" className="hero-cta">
                <Link to="/$lang/map" params={{ lang: locale }}>
                  {t("افتح خريطة المغامرات")}
                  {dir === "rtl" ? (
                    <ArrowLeft aria-hidden="true" />
                  ) : (
                    <ArrowRight aria-hidden="true" />
                  )}
                </Link>
              </Button>
            )}
          </div>
          <div
            className={`hero-visual ${index === 0 ? "hero-visual-books" : "hero-visual-map"}`}
            key={index}
          >
            {index === 0 ? (
              <div className="hero-books" dir={dir}>
                {books.map((story, bookIndex) => (
                  <Link
                    className={`hero-book hero-book-${bookIndex + 1}`}
                    key={story.id}
                    to="/$lang/stories/$id"
                    params={{ lang: locale, id: story.id }}
                    aria-label={story.title}
                  >
                    <Cover story={story} />
                  </Link>
                ))}
              </div>
            ) : (
              <div
                className="hero-map-card"
                data-has-map={Boolean(mapPreview.data)}
                aria-hidden="true"
              >
                {mapPreview.data && (
                  <img
                    className="hero-map-image"
                    src={mapPreview.data}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                  />
                )}
                <div className="hero-map-topline">
                  <span className="hero-map-compass">
                    <Compass />
                  </span>
                  <span className="hero-map-topline-text">{t("رحلة تفاعلية")}</span>
                  <span className="hero-map-topline-mark">IDIR · 1921</span>
                </div>
                {!mapPreview.data && (
                  <svg className="hero-map-contours" viewBox="0 0 520 340" fill="none">
                    <path d="M25 242C77 218 46 171 106 151S150 93 204 112s77-18 113-44 75 13 96 48 57 42 91 37" />
                    <path d="M18 263c65-30 47-78 102-92s50-67 106-45 82-17 116-42 71 8 91 42 60 43 92 32" />
                    <path d="M27 285c69-34 61-81 111-91s57-64 111-42 83-17 117-38 66 8 84 39 61 43 88 27" />
                    <path d="M44 210c45-19 28-54 74-70s42-48 83-33 64-15 93-34 54 7 70 34 44 31 71 22" />
                    <path
                      className="hero-map-route"
                      d="M92 232c44-40 76-5 119-63s70 12 105-35 77-13 112 22"
                    />
                    <circle className="hero-map-stop" cx="92" cy="232" r="7" />
                    <circle className="hero-map-stop" cx="211" cy="169" r="7" />
                    <circle className="hero-map-stop" cx="316" cy="134" r="7" />
                    <circle className="hero-map-stop" cx="428" cy="156" r="7" />
                  </svg>
                )}
                <span className="hero-map-pin hero-map-pin-north">
                  <MapPin />
                </span>
                <span className="hero-map-pin hero-map-pin-center">
                  <MapPin />
                </span>
                <span className="hero-map-pin hero-map-pin-south">
                  <MapPin />
                </span>
                <span className="hero-map-city hero-map-city-one">{t("المغرب")}</span>
                <span className="hero-map-city hero-map-city-two">{t("الريف")}</span>
              </div>
            )}
            {index === 1 && mapPreview.isError && (
              <p className="hero-map-error" role="status">
                {t("تعذّر تحميل صورة الخريطة")}
              </p>
            )}
          </div>
          <div className="hero-carousel-controls">
            <button
              className="hero-carousel-arrow hero-carousel-previous"
              type="button"
              aria-label={t("الشريحة السابقة")}
              onClick={() => setIndex((i) => (i - 1 + 2) % 2)}
            >
              {dir === "rtl" ? <ChevronRight /> : <ChevronLeft />}
            </button>
            <div className="hero-pagination" role="group" aria-label={t("شرائح المقدمة")}>
              {[0, 1].map((slide) => (
                <button
                  key={slide}
                  className="hero-pagination-dot"
                  type="button"
                  aria-label={`${t("اذهب إلى الشريحة")} ${slide + 1}`}
                  aria-current={index === slide ? "true" : undefined}
                  onClick={() => setIndex(slide)}
                />
              ))}
            </div>
            <button
              className="hero-carousel-arrow hero-carousel-next"
              type="button"
              aria-label={t("الشريحة التالية")}
              onClick={() => setIndex((i) => (i + 1) % 2)}
            >
              {dir === "rtl" ? <ChevronLeft /> : <ChevronRight />}
            </button>
          </div>
        </div>
      </section>
      <main className="site-width" id="library">
        <h2 className="library-section-title">{t("مكتبة الجد أزواو")}</h2>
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
