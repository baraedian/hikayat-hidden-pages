import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Hand, Minus, Plus, RotateCcw } from "lucide-react";
import type { Tr } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import {
  FOCUS_ZOOM,
  IDENTITY,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEP,
  centerOn,
  counterScale,
  decayVelocity,
  easeOutCubic,
  isTap,
  labelsVisible,
  mixViews,
  panBy,
  pinchView,
  resizeView,
  visibleArea,
  zoomAt,
  type Size,
  type View,
} from "@/lib/map-viewport";

const copy = {
  region: {
    ar: "خريطة تفاعلية: اسحبها لتحريكها، واستعمل الأسهم و + و − للتكبير",
    fr: "Carte interactive : fais-la glisser, utilise les flèches, + et − pour zoomer",
    en: "Interactive map: drag to move, use the arrow keys, + and − to zoom",
  },
  zoomIn: { ar: "تكبير الخريطة", fr: "Zoomer", en: "Zoom in" },
  zoomOut: { ar: "تصغير الخريطة", fr: "Dézoomer", en: "Zoom out" },
  reset: { ar: "إعادة عرض الخريطة", fr: "Réinitialiser la carte", en: "Reset map view" },
  hint: { ar: "اسحب الخريطة وكبّرها", fr: "Fais glisser et zoome", en: "Drag and zoom the map" },
  overview: { ar: "نظرة عامة على الخريطة", fr: "Vue d’ensemble", en: "Map overview" },
} satisfies Record<string, Tr>;

const HINT_KEY = "idir:map-pan-hint:v1";
const DOUBLE_TAP_MS = 300;
const KEY_PAN = 80;

type Point = { x: number; y: number };

export interface MapFocus {
  key: string;
  x: number;
  y: number;
}

export function PanZoomMap({
  aspect,
  focus,
  thumb,
  locale,
  reduced,
  overlay,
  children,
}: {
  /** Width ÷ height of the map picture; the frame uses it so nothing is cropped. */
  aspect: number;
  /** Pin to fly to (in percent of the image), e.g. the selected place. */
  focus: MapFocus | null;
  thumb?: string | undefined;
  locale: Locale;
  reduced: boolean;
  /** Fixed decorations drawn over the frame (not moved by pan or zoom). */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLSpanElement>(null);
  const view = useRef<View>(IDENTITY);
  const size = useRef<Size>({ width: 0, height: 0 });
  const raf = useRef<number | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<
    | {
        kind: "pan";
        start: View;
        origin: Point;
        moved: boolean;
        samples: { t: number; p: Point }[];
      }
    | { kind: "pinch"; start: View; mid: Point; distance: number }
    | null
  >(null);
  const suppressClick = useRef(false);
  const lastTap = useRef<{ t: number; p: Point } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [hint, setHint] = useState(false);
  const hintShown = useRef(false);

  /** Writes the view to the DOM; React state only follows coarse changes. */
  const apply = useCallback((next: View) => {
    view.current = next;
    const layer = layerRef.current;
    if (layer) {
      layer.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.scale})`;
      layer.style.setProperty("--counter", String(counterScale(next)));
    }
    const mini = miniRef.current;
    if (mini && size.current.width) {
      const area = visibleArea(next, size.current);
      mini.style.left = `${area.left}%`;
      mini.style.top = `${area.top}%`;
      mini.style.width = `${area.width}%`;
      mini.style.height = `${area.height}%`;
    }
    setZoom((z) =>
      Math.abs(z - next.scale) > 0.01 || labelsVisible(z) !== labelsVisible(next.scale)
        ? next.scale
        : z,
    );
  }, []);

  const stop = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
  }, []);

  /** Smoothly moves to a view (or jumps there with reduced motion). */
  const animate = useCallback(
    (frame: (t: number) => View, duration = 360) => {
      stop();
      if (reduced) {
        apply(frame(1));
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        apply(frame(easeOutCubic(t)));
        raf.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      raf.current = requestAnimationFrame(step);
    },
    [apply, reduced, stop],
  );

  const zoomTo = useCallback(
    (scale: number, point?: Point) => {
      const frame = size.current;
      const p = point ?? { x: frame.width / 2, y: frame.height / 2 };
      const from = view.current;
      animate((t) => zoomAt(from, from.scale + (scale - from.scale) * t, p.x, p.y, frame));
    },
    [animate],
  );
  const moveTo = useCallback(
    (target: View) => {
      const from = view.current;
      animate((t) => mixViews(from, target, t), 520);
    },
    [animate],
  );
  const reset = useCallback(() => moveTo(IDENTITY), [moveTo]);

  function dismissHint() {
    if (!hintShown.current) return;
    hintShown.current = false;
    setHint(false);
  }

  // Track the frame size; keep the same part of the map in view when it changes.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => {
      const box = frame.getBoundingClientRect();
      const next = { width: box.width, height: box.height };
      const previous = size.current;
      size.current = next;
      apply(resizeView(view.current, previous, next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [apply]);

  // Wheel / trackpad zoom toward the cursor, and no browser pinch-zoom inside the frame.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      stop();
      dismissHint();
      const box = frame.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const factor = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0022));
      apply(
        zoomAt(
          view.current,
          view.current.scale * factor,
          event.clientX - box.left,
          event.clientY - box.top,
          size.current,
        ),
      );
    };
    const block = (event: Event) => event.preventDefault();
    frame.addEventListener("wheel", wheel, { passive: false });
    frame.addEventListener("gesturestart", block);
    frame.addEventListener("gesturechange", block);
    return () => {
      frame.removeEventListener("wheel", wheel);
      frame.removeEventListener("gesturestart", block);
      frame.removeEventListener("gesturechange", block);
    };
  }, [apply, stop]);

  // Fly to the selected pin.
  useEffect(() => {
    const frame = frameRef.current;
    if (!focus || !frame) return;
    // Opening a place can resize the frame in this same render (the side panel appears),
    // so measure now instead of waiting for the resize observer.
    const box = frame.getBoundingClientRect();
    const now = { width: box.width, height: box.height };
    if (now.width !== size.current.width || now.height !== size.current.height) {
      const previous = size.current;
      size.current = now;
      apply(resizeView(view.current, previous, now));
    }
    if (!now.width) return;
    moveTo(centerOn(focus.x, focus.y, Math.max(FOCUS_ZOOM, view.current.scale), now));
    // Only a new selection should move the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key]);

  // Show the drag hint once.
  useEffect(() => {
    try {
      if (localStorage.getItem(HINT_KEY) !== "1") {
        hintShown.current = true;
        setHint(true);
        localStorage.setItem(HINT_KEY, "1");
      }
    } catch {
      /* blocked storage: skip the hint */
    }
  }, []);
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 4500);
    return () => window.clearTimeout(timer);
  }, [hint]);

  useEffect(() => stop, [stop]);

  function local(event: { clientX: number; clientY: number }): Point {
    const box = frameRef.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }
  function startPinch() {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return;
    gesture.current = {
      kind: "pinch",
      start: view.current,
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }
  function startPan(p: Point, moved: boolean) {
    gesture.current = {
      kind: "pan",
      start: view.current,
      origin: p,
      moved,
      samples: [{ t: performance.now(), p }],
    };
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    stop();
    dismissHint();
    const p = local(event);
    pointers.current.set(event.pointerId, p);
    if (pointers.current.size === 2) {
      // A second finger: always a pinch, never a tap on a pin.
      suppressClick.current = true;
      for (const id of pointers.current.keys()) frameRef.current?.setPointerCapture(id);
      startPinch();
    } else if (pointers.current.size === 1) startPan(p, false);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const p = local(event);
    pointers.current.set(event.pointerId, p);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      apply(
        pinchView(
          g.start,
          g.mid,
          g.distance,
          { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          Math.hypot(a.x - b.x, a.y - b.y),
          size.current,
        ),
      );
      return;
    }
    const dx = p.x - g.origin.x;
    const dy = p.y - g.origin.y;
    if (!g.moved) {
      if (isTap(dx, dy)) return;
      // Past the threshold this is a drag: it must not open a pin.
      g.moved = true;
      suppressClick.current = true;
      frameRef.current?.setPointerCapture(event.pointerId);
    }
    g.samples.push({ t: performance.now(), p });
    if (g.samples.length > 6) g.samples.shift();
    apply(panBy(g.start, dx, dy, size.current));
  }
  function fling(samples: { t: number; p: Point }[]) {
    const first = samples[0];
    const last = samples[samples.length - 1];
    if (reduced || !first || !last || last.t - first.t <= 0 || performance.now() - last.t > 80)
      return;
    let vx = (last.p.x - first.p.x) / (last.t - first.t);
    let vy = (last.p.y - first.p.y) / (last.t - first.t);
    let previous = performance.now();
    const step = (now: number) => {
      const dt = now - previous;
      previous = now;
      vx = decayVelocity(vx, dt);
      vy = decayVelocity(vy, dt);
      const before = view.current;
      const next = panBy(before, vx * dt, vy * dt, size.current);
      if (next.x === before.x) vx = 0;
      if (next.y === before.y) vy = 0;
      apply(next);
      raf.current = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : null;
    };
    raf.current = requestAnimationFrame(step);
  }
  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    const g = gesture.current;
    if (pointers.current.size === 1) {
      // Pinch → one finger left: keep moving with it.
      const [rest] = [...pointers.current.values()];
      if (rest) startPan(rest, true);
      return;
    }
    gesture.current = null;
    if (g?.kind !== "pan" || event.type === "pointercancel") return;
    if (g.moved) {
      fling(g.samples);
      return;
    }
    // Double-tap (touch and pen) zooms in one step at that point.
    if (event.pointerType !== "mouse") {
      const now = performance.now();
      const p = local(event);
      const target = event.target as HTMLElement;
      const previous = lastTap.current;
      if (
        previous &&
        now - previous.t < DOUBLE_TAP_MS &&
        isTap(p.x - previous.p.x, p.y - previous.p.y, 24) &&
        !target.closest(".map-pin")
      ) {
        lastTap.current = null;
        zoomTo(view.current.scale * ZOOM_STEP, p);
      } else lastTap.current = { t: now, p };
    }
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    const pan: Record<string, [number, number]> = {
      ArrowLeft: [KEY_PAN, 0],
      ArrowRight: [-KEY_PAN, 0],
      ArrowUp: [0, KEY_PAN],
      ArrowDown: [0, -KEY_PAN],
    };
    const move = pan[event.key];
    if (move) {
      const from = view.current;
      const to = panBy(from, move[0], move[1], size.current);
      animate((t) => mixViews(from, to, t), 200);
    } else if (event.key === "+" || event.key === "=") zoomTo(view.current.scale * ZOOM_STEP);
    else if (event.key === "-" || event.key === "_") zoomTo(view.current.scale / ZOOM_STEP);
    else if (event.key === "0") reset();
    else return;
    event.preventDefault();
    dismissHint();
  }

  const showLabels = labelsVisible(zoom);
  return (
    <div
      ref={frameRef}
      className="map-canvas map-viewport"
      dir="ltr"
      style={{ aspectRatio: String(aspect) } as CSSProperties}
      tabIndex={0}
      role="region"
      aria-roledescription={locale === "ar" ? "خريطة" : locale === "fr" ? "carte" : "map"}
      aria-label={copy.region[locale]}
      data-labels={showLabels}
      data-zoomed={zoom > MIN_ZOOM + 0.02}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest(".map-pin, .map-controls, .map-minimap")) return;
        zoomTo(view.current.scale * ZOOM_STEP, local(event));
      }}
      onClickCapture={(event) => {
        // The click that ends a drag or pinch must not press a pin.
        if (suppressClick.current) {
          suppressClick.current = false;
          event.stopPropagation();
          event.preventDefault();
        }
      }}
      onPointerDownCapture={() => {
        suppressClick.current = false;
      }}
    >
      <div ref={layerRef} className="map-zoom-layer">
        {children}
      </div>
      {overlay}
      <div className="map-controls" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => zoomTo(view.current.scale * ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM - 0.01}
          aria-label={copy.zoomIn[locale]}
          title={copy.zoomIn[locale]}
        >
          <Plus aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => zoomTo(view.current.scale / ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM + 0.01}
          aria-label={copy.zoomOut[locale]}
          title={copy.zoomOut[locale]}
        >
          <Minus aria-hidden />
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={zoom <= MIN_ZOOM + 0.01}
          aria-label={copy.reset[locale]}
          title={copy.reset[locale]}
        >
          <RotateCcw aria-hidden />
        </button>
      </div>
      {thumb && (
        <button
          type="button"
          className="map-minimap"
          aria-label={copy.overview[locale]}
          tabIndex={-1}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * 100;
            const y = ((event.clientY - box.top) / box.height) * 100;
            moveTo(centerOn(x, y, view.current.scale, size.current));
          }}
          style={{ aspectRatio: String(aspect) }}
        >
          <img src={thumb} alt="" draggable={false} />
          <span ref={miniRef} className="map-minimap-view" aria-hidden />
        </button>
      )}
      {hint && (
        <div className="map-pan-hint" aria-hidden>
          <Hand />
          <span>{copy.hint[locale]}</span>
        </div>
      )}
    </div>
  );
}
