import { useLanguage } from "@/lib/i18n";
import { progressKey, switchPosition } from "@/lib/editions";
import { LanguageSelector } from "./language-selector";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  List,
  Minus,
  Plus,
  Moon,
  Sun,
  Maximize,
  Minimize,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { paragraphs, type Story } from "@/lib/library";
import { initialPosition, readPosition, savePosition, type ReadingPosition } from "@/lib/progress";
import { IllustratedSpread } from "./illustrated-spread";
import { arrowKeyStep, pageProgress } from "@/lib/reader-presentation";
import { applyTheme, preferredTheme } from "@/lib/theme";
import { pageText, preferredTextMode, rememberTextMode, type TextMode } from "@/lib/narration";
import { NarrationPlayer } from "./narration-player";

export function Reader({
  story,
  preview = false,
  requestedUnit,
  switched = false,
  forceMobile = false,
}: {
  story: Story;
  preview?: boolean;
  requestedUnit?: string | undefined;
  switched?: boolean;
  forceMobile?: boolean;
}) {
  const { locale, t, dir } = useLanguage();
  const navigate = useNavigate();
  const [showSwitchFallback] = useState(
    () => switched && switchPosition(story.units, requestedUnit).fallback,
  );
  const storageKey = progressKey(story.id, locale);
  const switchTarget = switchPosition(story.units, requestedUnit);
  const [position, setPosition] = useState<ReadingPosition>(() =>
    initialPosition(story.units[0]?.id ?? ""),
  );
  const positionRef = useRef(position);
  const [ready, setReady] = useState(false);
  const [font, setFont] = useState(1);
  const [textMode, setTextMode] = useState<TextMode>("with");
  const [dark, setDark] = useState(false);
  const [focus, setFocus] = useState(false);
  const [toc, setToc] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [direction, setDirection] = useState<"next" | "previous" | "none">("none");
  const restoring = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const theme = preferredTheme();
    setDark(theme === "dark");
    applyTheme(theme);
    setTextMode(preferredTextMode());
  }, []);
  const index = Math.max(
    0,
    story.units.findIndex((u) => u.id === position.unitId),
  );
  const unit = story.units[index];
  const version = unit ? pageText(unit, locale === "ar" ? textMode : "with") : null;
  const percentage = pageProgress(index, story.units.length);
  const persist = useCallback(
    (p: ReadingPosition) => {
      positionRef.current = p;
      setPosition(p);
      setStorageError(!savePosition(storageKey, p));
    },
    [storageKey],
  );
  const restore = useCallback(
    (p: ReadingPosition) => {
      restoring.current = true;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const node = bodyRef.current?.querySelector<HTMLElement>(
            `[data-paragraph="${p.paragraph}"]`,
          );
          if (node && story.mode === "chapters") {
            const top =
              node.getBoundingClientRect().top +
              window.scrollY +
              node.getBoundingClientRect().height * p.fraction -
              110;
            window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
          } else window.scrollTo({ top: 0, behavior: "instant" });
          requestAnimationFrame(() => {
            restoring.current = false;
          });
        }),
      );
    },
    [story.mode],
  );
  useEffect(() => {
    const saved = readPosition(storageKey);
    const requested = story.units.find((u) => u.id === requestedUnit);
    const validSaved = saved && story.units.some((u) => u.id === saved.unitId) ? saved : null;
    const p =
      switched || (requested && requested.id !== validSaved?.unitId)
        ? { ...initialPosition(switchTarget.unitId), completed: validSaved?.completed ?? [] }
        : (validSaved ?? initialPosition(story.units[0]?.id ?? ""));
    positionRef.current = p;
    if (switched || requestedUnit) savePosition(storageKey, p);
    setPosition(p);
    setReady(true);
    restore(p);
  }, [story.id, story.units, requestedUnit, restore, storageKey, switched, switchTarget.unitId]);
  useEffect(() => {
    if (ready && switched && !preview)
      void navigate({
        to: "/$lang/read/$id",
        params: { lang: locale, id: story.id },
        search: {},
        replace: true,
        resetScroll: false,
      });
  }, [ready, switched, preview, navigate, locale, story.id]);
  useEffect(() => {
    if (!ready || story.mode !== "chapters") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const capture = () => {
      if (restoring.current) return;
      const nodes = Array.from(
        bodyRef.current?.querySelectorAll<HTMLElement>("[data-paragraph]") ?? [],
      );
      let found: HTMLElement | undefined = nodes[0];
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= 115) found = node;
        else break;
      }
      if (!found) return;
      const rect = found.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (110 - rect.top) / Math.max(1, rect.height)));
      const p = {
        ...positionRef.current,
        paragraph: Number(found.dataset["paragraph"] ?? 0),
        fraction,
        updatedAt: Date.now(),
      };
      persist(p);
    };
    const scroll = () => {
      clearTimeout(timer);
      timer = setTimeout(capture, 120);
    };
    const resize = () => {
      restoring.current = true;
      clearTimeout(timer);
      timer = setTimeout(() => restore(positionRef.current), 180);
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", resize);
    window.addEventListener("pagehide", capture);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pagehide", capture);
    };
  }, [ready, persist, restore, story.mode]);
  const go = useCallback(
    (next: number, markComplete = false) => {
      const target = story.units[next];
      if (!target || !unit) return;
      const currentIndex = story.units.findIndex((u) => u.id === positionRef.current.unitId);
      if (next === currentIndex) {
        setToc(false);
        return;
      }
      setDirection(next > currentIndex ? "next" : "previous");
      const completed = markComplete
        ? [...new Set([...positionRef.current.completed, unit.id])]
        : positionRef.current.completed;
      const p = { ...initialPosition(target.id), completed };
      persist(p);
      restore(p);
      setToc(false);
    },
    [persist, restore, story.units, unit],
  );
  useEffect(() => {
    if (story.mode !== "illustrated") return;
    const next = story.units[index + 1];
    if (!next) return;
    const sources = [
      ...new Set([next.image_url, next.image_portrait_url].filter(Boolean)),
    ] as string[];
    const images = sources.map((source) => {
      const image = new Image();
      image.src = source;
      return image;
    });
    return () => {
      images.forEach((image) => {
        image.onload = null;
        image.onerror = null;
      });
    };
  }, [index, story.mode, story.units]);
  useEffect(() => {
    if (!ready || story.mode !== "illustrated") return;
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        toc ||
        !window.matchMedia("(min-width: 768px)").matches ||
        bodyRef.current?.closest(".preview-mobile")
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')
      )
        return;
      const step = arrowKeyStep(event.key, dir === "rtl" ? "rtl" : "ltr");
      if (!step || !story.units[index + step]) return;
      event.preventDefault();
      go(index + step, step > 0);
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [dir, go, index, ready, story.mode, story.units, toc]);
  function complete() {
    if (!unit) return;
    persist({
      ...positionRef.current,
      completed: [...new Set([...positionRef.current.completed, unit.id])],
      paragraph: Math.max(0, paragraphs(version?.text ?? unit.text).length - 1),
      fraction: 1,
      updatedAt: Date.now(),
    });
  }
  function resizeFont(next: number) {
    restoring.current = true;
    setFont(next);
    restore(positionRef.current);
  }
  if (!unit)
    return (
      <main className="empty-library">
        <BookOpen />
        <h1>{t("لا توجد صفحات للمعاينة بعد")}</h1>
        <Button asChild variant="outline">
          <Link to={preview ? "/admin" : "/$lang"} params={{ lang: locale }}>
            {t("العودة")}
          </Link>
        </Button>
      </main>
    );
  function renderNavigation(split: boolean) {
    if (!unit) return null;
    return (
      <nav
        className={`reader-navigation${split ? " reader-navigation-split" : ""}`}
        aria-label={t("التنقل في الحكاية")}
      >
        <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}>
          <ArrowRight />
          {t("السابق")}
        </Button>
        <div className="reader-navigation-center">
          <span className="reader-page-counter reader-page-counter-full" aria-live="polite">
            {t(story.mode === "chapters" ? "الفصل" : "الصفحة")} {(index + 1).toLocaleString(locale)}{" "}
            {t("من")} {story.units.length.toLocaleString(locale)}
          </span>
          <span className="reader-page-counter reader-page-counter-compact" aria-live="polite">
            {(index + 1).toLocaleString(locale)} / {story.units.length.toLocaleString(locale)}
          </span>
          {locale === "ar" && version && (
            <div className="diacritics-toggle" role="group" aria-label="تشكيل النص" dir="rtl">
              <Button
                variant={version.active === "with" ? "default" : "outline"}
                aria-pressed={version.active === "with"}
                disabled={!version.hasWith}
                onClick={() => {
                  restoring.current = true;
                  setTextMode("with");
                  rememberTextMode("with");
                  restore(positionRef.current);
                }}
              >
                بِالتَّشْكِيلِ
              </Button>
              <Button
                variant={version.active === "without" ? "default" : "outline"}
                aria-pressed={version.active === "without"}
                disabled={!version.hasWithout}
                onClick={() => {
                  restoring.current = true;
                  setTextMode("without");
                  rememberTextMode("without");
                  restore(positionRef.current);
                }}
              >
                بِدُونِ تَشْكِيلٍ
              </Button>
            </div>
          )}
        </div>
        {index < story.units.length - 1 ? (
          <Button onClick={() => go(index + 1, true)}>
            {t("التالي")}
            <ArrowLeft />
          </Button>
        ) : (
          <Button onClick={complete} disabled={position.completed.includes(unit.id)}>
            <Check />
            {position.completed.includes(unit.id) ? t("اكتملت الحكاية") : t("إنهاء الحكاية")}
          </Button>
        )}
      </nav>
    );
  }
  return (
    <main
      className="reader"
      data-theme={dark ? "dark" : "light"}
      data-focus={focus}
      data-mode={story.mode}
      data-force-mobile={forceMobile || undefined}
      dir={dir}
    >
      <header className="reader-header">
        <div className="reader-topbar" dir="ltr">
          <div className="reader-home">
            <Button asChild variant="ghost">
              <Link to={preview ? "/admin" : "/$lang"} params={{ lang: locale }}>
                <ArrowRight />
                <span className="text-xs">{preview ? t("الإدارة") : t("المكتبة")}</span>
              </Link>
            </Button>
          </div>
          <h1 className="reader-title" dir={dir}>
            {story.title || t("حكاية جديدة")}
          </h1>
          <div className="reader-language">{!preview && <LanguageSelector unit={unit.id} />}</div>
        </div>
        <div className="reader-toolbar">
          <div className="reader-tools">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("المحتويات")}
              title={t("المحتويات")}
              onClick={() => setToc(true)}
            >
              <List />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("تصغير الخط")}
              title={t("تصغير الخط")}
              disabled={font === 0}
              onClick={() => resizeFont(font - 1)}
            >
              <Minus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("تكبير الخط")}
              title={t("تكبير الخط")}
              disabled={font === 3}
              onClick={() => resizeFont(font + 1)}
            >
              <Plus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={dark ? t("القراءة النهارية") : t("القراءة الليلية")}
              title={dark ? t("القراءة النهارية") : t("القراءة الليلية")}
              onClick={() => {
                const next = !dark;
                setDark(next);
                applyTheme(next ? "dark" : "light");
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={focus ? t("إنهاء القراءة الهادئة") : t("القراءة الهادئة")}
              title={focus ? t("إنهاء القراءة الهادئة") : t("القراءة الهادئة")}
              onClick={() => setFocus(!focus)}
            >
              {focus ? <Minimize /> : <Maximize />}
            </Button>
            <span className="reader-percentage text-xs min-w-10 text-center" aria-live="polite">
              {percentage.toLocaleString(locale)}
              {locale === "ar" ? "٪" : "%"}
            </span>
          </div>
        </div>
        <div className="reader-progress">
          <progress value={percentage} max={100} aria-label={t("موضع القراءة")} />
        </div>
      </header>
      {showSwitchFallback && (
        <p className="notice" role="status">
          {t("بدأنا من الصفحة الأولى لأن الصفحة المقابلة غير متاحة.")}
        </p>
      )}
      {preview && !focus && (
        <p className="notice text-center">
          {t("معاينة خاصة")}
          {story.is_sample ? ` · ${t("نص تجريبي قابل للاستبدال")}` : ""}
        </p>
      )}
      {storageError && (
        <p role="alert" className="notice">
          {t("تعذّر حفظ موضع القراءة في هذا المتصفح. لن يُستعاد بعد إغلاق الصفحة.")}
        </p>
      )}

      {story.mode === "illustrated" ? (
        <div ref={bodyRef} className="illustrated-reader-area">
          <IllustratedSpread
            key={`${story.id}-${locale}-${unit.id}`}
            unit={unit}
            text={version?.text ?? unit.text}
            title={story.title}
            index={index}
            total={story.units.length}
            font={font}
            preview={preview}
            direction={direction}
            locale={locale}
            navigation={renderNavigation(true)}
            onTurn={(step) => go(index + step, step > 0)}
          />
        </div>
      ) : (
        <div ref={bodyRef} className="reading-body">
          <p className="text-xs text-muted-foreground mb-5">
            {t(story.mode === "chapters" ? t("الفصل") : t("الصفحة"))}{" "}
            {(index + 1).toLocaleString(locale)} {t("من")}{" "}
            {story.units.length.toLocaleString(locale)}
          </p>
          <h2>{unit.title || story.title}</h2>
          <div className={`story-text reader-font-${font}`}>
            {paragraphs(version?.text ?? unit.text).map((p, i) => (
              <p key={`${unit.id}-${i}`} data-paragraph={i} dir="auto">
                {p}
              </p>
            ))}
          </div>
        </div>
      )}
      <div className="reading-media site-width">
        {story.video_url && (
          <video
            key={`${locale}-${story.video_url}`}
            controls
            src={story.video_url}
            aria-label={t("الفيديو")}
          />
        )}
      </div>
      <div className="reader-bottom" data-split-navigation={story.mode === "illustrated"}>
        {story.audio_path && (
          <NarrationPlayer key={`${story.id}-${story.audio_path}`} path={story.audio_path} />
        )}
        {renderNavigation(false)}
      </div>
      <Dialog open={toc} onOpenChange={setToc}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("محتويات الحكاية")}</DialogTitle>
            <DialogDescription>{story.title}</DialogDescription>
          </DialogHeader>
          <div className="max-h-96 overflow-y-auto">
            {story.units.map((u, i) => (
              <Button
                key={u.id}
                variant={u.id === unit.id ? "secondary" : "ghost"}
                className="w-full justify-start mb-1"
                onClick={() => go(i)}
              >
                <span>{(i + 1).toLocaleString(locale)}</span>
                {u.title || t("صفحة")}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
