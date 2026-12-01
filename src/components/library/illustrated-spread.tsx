import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BRAND, paragraphs, type Unit } from "@/lib/library";
import { edgePalette, swipeStep } from "@/lib/reader-presentation";
import { GeometricMark } from "./art";

export function IllustratedSpread({
  unit,
  title,
  index,
  total,
  font,
  preview,
  direction,
  onTurn,
}: {
  unit: Unit;
  title: string;
  index: number;
  total: number;
  font: number;
  preview: boolean;
  direction: "next" | "previous" | "none";
  onTurn: (step: number) => void;
}) {
  const [palette, setPalette] = useState<ReturnType<typeof edgePalette>>(null);
  const [failed, setFailed] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    setPalette(null);
    setFailed(false);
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
  const tokens =
    palette && !failed
      ? ({
          "--illustration-background": palette.background,
          "--illustration-foreground": palette.foreground,
        } as CSSProperties)
      : undefined;
  return (
    <article
      className="illustrated-spread"
      data-turn={direction}
      data-unit={unit.id}
      style={tokens}
      onTouchStart={(event) => {
        if (!window.matchMedia("(max-width: 767px)").matches || event.touches.length !== 1) {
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
        const step = swipeStep(end.clientX - start.x, end.clientY - start.y);
        if (step) onTurn(step);
      }}
    >
      <div className="spread-illustration">
        {unit.image_url && !failed ? (
          <img
            className="page-art"
            src={unit.image_url}
            alt={unit.image_alt}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="page-placeholder">
            <div>
              <GeometricMark className="mx-auto size-20" />
              <p className="text-xs mt-3">
                {preview ? "مساحة الرسم · بانتظار الرسوم المعتمدة" : BRAND}
              </p>
            </div>
          </div>
        )}
      </div>
      <div className="spread-copy" dir="rtl">
        <p className="spread-page-number">
          الصفحة {(index + 1).toLocaleString("ar")} من {total.toLocaleString("ar")}
        </p>
        <h1>{unit.title || title}</h1>
        <div className={`story-text reader-font-${font}`}>
          {paragraphs(unit.text).map((p, i) => (
            <p key={`${unit.id}-${i}`} data-paragraph={i} dir="auto">
              {p}
            </p>
          ))}
        </div>
      </div>
    </article>
  );
}
