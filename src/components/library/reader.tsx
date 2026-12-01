import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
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
import { pageProgress } from "@/lib/reader-presentation";
import { applyTheme, preferredTheme } from "@/lib/theme";

export function Reader({
  story,
  preview = false,
  requestedUnit,
}: {
  story: Story;
  preview?: boolean;
  requestedUnit?: string | undefined;
}) {
  const [position, setPosition] = useState<ReadingPosition>(() =>
    initialPosition(story.units[0]?.id ?? ""),
  );
  const positionRef = useRef(position);
  const [ready, setReady] = useState(false);
  const [font, setFont] = useState(1);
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
  }, []);
  const index = Math.max(
    0,
    story.units.findIndex((u) => u.id === position.unitId),
  );
  const unit = story.units[index];
  const percentage = pageProgress(index, story.units.length);
  const persist = useCallback(
    (p: ReadingPosition) => {
      positionRef.current = p;
      setPosition(p);
      setStorageError(!savePosition(story.id, p));
    },
    [story.id],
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
    const saved = readPosition(story.id);
    const requested = story.units.find((u) => u.id === requestedUnit);
    const validSaved = saved && story.units.some((u) => u.id === saved.unitId) ? saved : null;
    const p =
      requested && requested.id !== validSaved?.unitId
        ? { ...initialPosition(requested.id), completed: validSaved?.completed ?? [] }
        : (validSaved ?? initialPosition(story.units[0]?.id ?? ""));
    positionRef.current = p;
    setPosition(p);
    setReady(true);
    restore(p);
  }, [story.id, story.units, requestedUnit, restore]);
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
  function go(next: number, markComplete = false) {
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
  }
  function complete() {
    if (!unit) return;
    persist({
      ...positionRef.current,
      completed: [...new Set([...positionRef.current.completed, unit.id])],
      paragraph: Math.max(0, paragraphs(unit.text).length - 1),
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
        <h1>لا توجد صفحات للمعاينة بعد</h1>
        <Button asChild variant="outline">
          <Link to={preview ? "/admin" : "/"}>العودة</Link>
        </Button>
      </main>
    );
  return (
    <main className="reader" data-theme={dark ? "dark" : "light"} data-focus={focus}>
      <header className="reader-header">
        <div className="reader-toolbar">
          <Button asChild variant="ghost">
            <Link to={preview ? "/admin" : "/"}>
              <ArrowRight />
              <span className="text-xs">{preview ? "الإدارة" : "المكتبة"}</span>
            </Link>
          </Button>
          <span className="reader-title text-sm font-medium">{story.title}</span>
          <div className="reader-tools">
            <Button
              variant="ghost"
              size="icon"
              aria-label="المحتويات"
              title="المحتويات"
              onClick={() => setToc(true)}
            >
              <List />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="تصغير الخط"
              title="تصغير الخط"
              disabled={font === 0}
              onClick={() => resizeFont(font - 1)}
            >
              <Minus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="تكبير الخط"
              title="تكبير الخط"
              disabled={font === 3}
              onClick={() => resizeFont(font + 1)}
            >
              <Plus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={dark ? "القراءة النهارية" : "القراءة الليلية"}
              title={dark ? "القراءة النهارية" : "القراءة الليلية"}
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
              aria-label={focus ? "إنهاء القراءة الهادئة" : "القراءة الهادئة"}
              title={focus ? "إنهاء القراءة الهادئة" : "القراءة الهادئة"}
              onClick={() => setFocus(!focus)}
            >
              {focus ? <Minimize /> : <Maximize />}
            </Button>
            <span className="reader-percentage text-xs min-w-10 text-center" aria-live="polite">
              {percentage.toLocaleString("ar")}٪
            </span>
          </div>
        </div>
        <div className="reader-progress">
          <progress value={percentage} max={100} aria-label="موضع القراءة" />
        </div>
      </header>
      {preview && !focus && (
        <p className="notice text-center">
          معاينة خاصة{story.is_sample ? " · نص تجريبي قابل للاستبدال" : ""}
        </p>
      )}
      {storageError && (
        <p role="alert" className="notice">
          تعذّر حفظ موضع القراءة في هذا المتصفح. لن يُستعاد بعد إغلاق الصفحة.
        </p>
      )}
      {story.mode === "illustrated" ? (
        <div ref={bodyRef} className="illustrated-reader-area">
          <IllustratedSpread
            key={`${story.id}-${unit.id}`}
            unit={unit}
            title={story.title}
            index={index}
            total={story.units.length}
            font={font}
            preview={preview}
            direction={direction}
            onTurn={(step) => go(index + step, step > 0)}
          />
        </div>
      ) : (
        <div ref={bodyRef} className="reading-body">
          <p className="text-xs text-muted-foreground mb-5">
            {story.mode === "chapters" ? "الفصل" : "الصفحة"} {(index + 1).toLocaleString("ar")} من{" "}
            {story.units.length.toLocaleString("ar")}
          </p>
          <h1>{unit.title || story.title}</h1>
          <div className={`story-text reader-font-${font}`}>
            {paragraphs(unit.text).map((p, i) => (
              <p key={`${unit.id}-${i}`} data-paragraph={i} dir="auto">
                {p}
              </p>
            ))}
          </div>
        </div>
      )}
      <nav className="reader-navigation" aria-label="التنقل في الحكاية">
        <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}>
          <ArrowRight />
          السابق
        </Button>
        {index < story.units.length - 1 ? (
          <Button onClick={() => go(index + 1, true)}>
            التالي
            <ArrowLeft />
          </Button>
        ) : (
          <Button onClick={complete} disabled={position.completed.includes(unit.id)}>
            <Check />
            {position.completed.includes(unit.id) ? "اكتملت الحكاية" : "إنهاء الحكاية"}
          </Button>
        )}
      </nav>
      <Dialog open={toc} onOpenChange={setToc}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>محتويات الحكاية</DialogTitle>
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
                <span>{(i + 1).toLocaleString("ar")}</span>
                {u.title || "صفحة"}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
