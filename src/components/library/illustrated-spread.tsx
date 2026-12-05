import { direction as readingDirection, translate, brands, type Locale } from "@/lib/i18n";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BRAND, paragraphs, type Unit } from "@/lib/library";
import { edgePalette, swipeStep } from "@/lib/reader-presentation";
import { GeometricMark } from "./art";

export function IllustratedSpread({
  unit,
  text,
  title,
  index,
  total,
  font,
  preview,
  direction,
  onTurn,
  locale,
  navigation,
}: {
  locale: Locale;
  unit: Unit;
  text?: string;
  title: string;
  index: number;
  total: number;
  font: number;
  preview: boolean;
  direction: "next" | "previous" | "none";
  navigation: ReactNode;
  onTurn: (step: number) => void;
}) {
  const t = (s: string) => translate(s, locale);
  const [palette, setPalette] = useState<ReturnType<typeof edgePalette>>(null);
  // Track each picture separately so one broken file never hides the other.
  const [mobileFailed, setMobileFailed] = useState(false);
  const [desktopFailed, setDesktopFailed] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    setPalette(null);
    setMobileFailed(false);
    if (!unit.image_url) return;
    let active = true;
    // Sample separately: a CORS failure must never prevent the illustration displaying.
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (!active) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 8;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        const strip = Math.max(1, Math.round(image.naturalHeight * 0.06));
        context.drawImage(
          image,
          0,
          image.naturalHeight - strip,
          image.naturalWidth,
          strip,
          0,
          0,
          64,
          8,
        );
        setPalette(edgePalette(context.getImageData(0, 0, 64, 8).data));
      } catch {
        setPalette(null);
      }
    };
    image.src = unit.image_url;
    return () => {
      active = false;
    };
  }, [unit.image_url]);
  useEffect(() => {
    setDesktopFailed(false);
  }, [unit.image_portrait_url]);
  // Desktop prefers the portrait, falls back to the page picture, then to the placeholder.
  const portraitImage = !desktopFailed ? unit.image_portrait_url : "";
  const desktopImage = portraitImage || (!mobileFailed ? unit.image_url : "");
  const placeholder = (
    <div>
      <GeometricMark className="mx-auto size-20" />
      <p className="text-xs mt-3">
        {preview ? t("مساحة الرسم · بانتظار الرسوم المعتمدة") : brands[locale]}
      </p>
    </div>
  );
  const tokens =
    palette && !mobileFailed
      ? ({
          "--illustration-background": palette.background,
          "--illustration-foreground": palette.foreground,
        } as CSSProperties)
      : undefined;
  return (
    <article
      className="illustrated-spread"
      data-turn={
        locale === "ar"
          ? direction
          : direction === "next"
            ? "previous"
            : direction === "previous"
              ? "next"
              : "none"
      }
      data-unit={unit.id}
      style={tokens}
      onTouchStart={(event) => {
        if (event.touches.length !== 1) {
          touch.current = null;
          return;
        }
        const point = event.touches[0];
        if (point) touch.current = { x: point.clientX, y: point.clientY };
      }}
      onTouchCancel={() => {
        touch.current = null;
      }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        const end = event.changedTouches[0];
        if (!start || !end) return;
        const step = swipeStep(
          end.clientX - start.x,
          end.clientY - start.y,
          readingDirection(locale),
        );
        if (step) onTurn(step);
      }}
    >
      <div className="spread-illustration">
        {unit.image_url && !mobileFailed ? (
          <img
            className="page-art page-art-mobile"
            src={unit.image_url}
            alt={unit.image_alt}
            onError={() => setMobileFailed(true)}
          />
        ) : (
          <div className="page-placeholder page-placeholder-mobile">{placeholder}</div>
        )}
        {desktopImage ? (
          <img
            className="page-art page-art-desktop"
            src={desktopImage}
            alt={unit.image_alt}
            onError={() => (portraitImage ? setDesktopFailed(true) : setMobileFailed(true))}
          />
        ) : (
          <div className="page-placeholder page-placeholder-desktop">{placeholder}</div>
        )}
      </div>
      <div className="spread-copy" dir={readingDirection(locale)}>
        <div className="spread-copy-scroll">
          <p className="spread-page-number">
            {t("الصفحة")} {(index + 1).toLocaleString(locale)} {t("من")}{" "}
            {total.toLocaleString(locale)}
          </p>
          <h2 data-fallback={!unit.title}>{unit.title || title}</h2>
          <div className={`story-text reader-font-${font}`}>
            {paragraphs(text ?? unit.text).map((p, i) => (
              <p key={`${unit.id}-${i}`} data-paragraph={i} dir="auto">
                {p}
              </p>
            ))}
          </div>
        </div>
        {navigation}
      </div>
    </article>
  );
}
