import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type * as Leaflet from "leaflet";
import { Compass, Hand, LockKeyhole, Minus, Plus, RotateCcw } from "lucide-react";
import { localized, type MapLocation, type Passport, type Tr } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import {
  clampCenter,
  labelsVisible,
  percentToPoint,
  pickLabels,
  sceneBounds,
  sceneOpacity,
  visiblePercent,
  ZOOM_STEPS,
  type LabelBox,
  type PercentPoint,
} from "@/lib/big-map";
import { useImageMap, useRelativeZoom } from "./use-image-map";

const mapControlCopy = {
  region: {
    ar: "خريطة المغامرات التفاعلية: اسحبها لتحريكها، واستعمل الأسهم و + و − للتكبير و 0 للرجوع",
    fr: "Carte d’aventure interactive : fais-la glisser, flèches pour bouger, + et − pour zoomer, 0 pour revenir",
    en: "Interactive adventure map: drag to move, arrow keys to pan, + and − to zoom, 0 to reset",
  },
  zoomIn: { ar: "تكبير الخريطة", fr: "Zoomer", en: "Zoom in" },
  zoomOut: { ar: "تصغير الخريطة", fr: "Dézoomer", en: "Zoom out" },
  reset: { ar: "عرض الخريطة كاملة", fr: "Voir toute la carte", en: "Show the whole map" },
  hint: { ar: "اسحب الخريطة وكبّرها", fr: "Fais glisser et zoome", en: "Drag and zoom the map" },
  overview: { ar: "نظرة عامة على الخريطة", fr: "Vue d’ensemble", en: "Map overview" },
  soon: { ar: "قريباً", fr: "Bientôt", en: "Coming Soon" },
  mapSoon: {
    ar: "صورة الخريطة قادمة قريباً",
    fr: "Image de la carte bientôt disponible",
    en: "Map artwork coming soon",
  },
  scene: {
    ar: "مشهد {place}: اضغط لتبحث عن الأسرار",
    fr: "Scène {place} : touche pour chercher les secrets",
    en: "{place} scene: tap to search for secrets",
  },
} satisfies Record<string, Tr>;

const HINT_KEY = "idir:map-pan-hint:v1";

/** Child-friendly + / − / whole-map buttons, shared with the admin board. */
export function MapControls({
  relative,
  locale,
  onZoom,
  onReset,
}: {
  relative: number;
  locale: Locale;
  onZoom: (delta: number) => void;
  onReset: () => void;
}) {
  return (
    <div className="map-controls">
      <button
        type="button"
        onClick={() => onZoom(1)}
        disabled={relative >= ZOOM_STEPS - 0.01}
        aria-label={mapControlCopy.zoomIn[locale]}
        title={mapControlCopy.zoomIn[locale]}
      >
        <Plus aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => onZoom(-1)}
        disabled={relative <= 0.01}
        aria-label={mapControlCopy.zoomOut[locale]}
        title={mapControlCopy.zoomOut[locale]}
      >
        <Minus aria-hidden />
      </button>
      <button
        type="button"
        onClick={onReset}
        disabled={relative <= 0.01}
        aria-label={mapControlCopy.reset[locale]}
        title={mapControlCopy.reset[locale]}
      >
        <RotateCcw aria-hidden />
      </button>
    </div>
  );
}

function svgPath(d: string) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("travel-path");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  path.setAttribute("vector-effect", "non-scaling-stroke");
  svg.appendChild(path);
  return svg;
}

export function BigMap({
  imageKey,
  imageUrl,
  locations,
  passport,
  selectedId,
  nextId,
  path,
  locale,
  reduced,
  focus,
  onSelect,
  onOpenScene,
}: {
  /** Storage path of the map picture (stable), and its current signed display URL. */
  imageKey: string;
  imageUrl: string;
  locations: MapLocation[];
  passport: Passport;
  selectedId: string | null;
  nextId: string | undefined;
  /** Travel path in 0–100 coordinates, or "" for none. */
  path: string;
  locale: Locale;
  reduced: boolean;
  /** Places to show together (the chosen hero's); the map glides to them when `key` changes. */
  focus?: { key: string; points: PercentPoint[] } | undefined;
  onSelect: (location: MapLocation) => void;
  onOpenScene: (location: MapLocation) => void;
}) {
  const { containerRef, ready, flyTo, fitTo, reset, zoomBy, aspect } = useImageMap({
    imageKey,
    imageUrl,
    reduced,
    label: mapControlCopy.region[locale],
  });
  const relative = useRelativeZoom(ready);
  const frameRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLSpanElement>(null);
  const [pins, setPins] = useState<Record<string, HTMLElement>>({});
  const [hint, setHint] = useState(false);
  const latest = useRef({ locations, onSelect, onOpenScene, selectedId, locale });
  latest.current = { locations, onSelect, onOpenScene, selectedId, locale };

  const active = useMemo(
    () =>
      locations.filter((l) => l.status === "active").sort((a, b) => a.order_index - b.order_index),
    [locations],
  );
  const placeKey = locations
    .map((l) => `${l.id}:${l.x_percent}:${l.y_percent}:${l.status}`)
    .join("|");
  const sceneKey = active
    .filter((l) => l.scene_image_url && l.scene_image_display)
    .map((l) => `${l.id}:${l.x_percent}:${l.y_percent}:${l.scene_image_url}`)
    .join("|");

  // Pins: a Leaflet marker per place; its badge and name are rendered by React (portals below).
  useEffect(() => {
    if (!ready) return;
    const { L, map, size } = ready;
    const markers: Leaflet.Marker[] = [];
    const elements: Record<string, HTMLElement> = {};
    for (const location of latest.current.locations) {
      const isActive = location.status === "active";
      const point = percentToPoint(location.x_percent, location.y_percent, size);
      const marker = L.marker([point.lat, point.lng], {
        icon: L.divIcon({ className: "big-pin-marker", html: "", iconSize: [0, 0] }),
        interactive: isActive,
        keyboard: isActive,
        riseOnHover: true,
      }).addTo(map);
      const element = marker.getElement();
      if (!element) continue;
      element.dataset["id"] = location.id;
      if (isActive) {
        const choose = () => {
          const current = latest.current.locations.find((l) => l.id === location.id);
          if (!current) return;
          if (latest.current.selectedId === current.id) flyTo(current.x_percent, current.y_percent);
          latest.current.onSelect(current);
        };
        marker.on("click", choose);
        element.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          choose();
        });
      } else element.setAttribute("aria-disabled", "true");
      markers.push(marker);
      elements[location.id] = element;
    }
    setPins(elements);
    return () => {
      markers.forEach((m) => m.remove());
      setPins({});
    };
    // Rebuilt only when a place is added, moved or changes status.
  }, [ready, placeKey, flyTo]);

  // Screen-reader names follow the language.
  useEffect(() => {
    for (const location of locations) {
      const element = pins[location.id];
      if (!element) continue;
      const name = localized(location, "title", locale);
      element.setAttribute(
        "aria-label",
        location.status === "active" ? name : `${name} · ${mapControlCopy.soon[locale]}`,
      );
      if (location.status !== "active") element.setAttribute("role", "img");
    }
  }, [pins, locations, locale]);

  // Golden travel path, drawn in picture coordinates so it zooms with the map.
  useEffect(() => {
    if (!ready || !path) return;
    const { L, map, bounds } = ready;
    const layer = L.svgOverlay(svgPath(path), bounds, { interactive: false, zIndex: 2 }).addTo(map);
    return () => {
      layer.remove();
    };
  }, [ready, path]);

  // "Zoom to reveal": each place's scene picture sits on its pin and fades in as the child zooms in.
  useEffect(() => {
    if (!ready) return;
    const { L, map, size } = ready;
    const scenes: { overlay: Leaflet.ImageOverlay; id: string }[] = [];
    for (const location of latest.current.locations) {
      if (
        location.status !== "active" ||
        !location.scene_image_url ||
        !location.scene_image_display
      )
        continue;
      const overlay = L.imageOverlay(
        location.scene_image_display,
        sceneBounds(location.x_percent, location.y_percent, size),
        { className: "big-map-scene", interactive: true, opacity: 0, zIndex: 3 },
      ).addTo(map);
      const element = overlay.getElement();
      if (element) {
        element.alt = "";
        element.draggable = false;
      }
      let retried = false;
      overlay.on("error", () => {
        // A signed link may have expired: retry once with the newest one.
        const fresh = latest.current.locations.find((l) => l.id === location.id);
        if (
          !retried &&
          fresh?.scene_image_display &&
          fresh.scene_image_display !== location.scene_image_display
        ) {
          retried = true;
          overlay.setUrl(fresh.scene_image_display);
        }
      });
      overlay.on("click", () => {
        if (!overlay.getElement()?.classList.contains("is-revealed")) return;
        const current = latest.current.locations.find((l) => l.id === location.id);
        if (current) latest.current.onOpenScene(current);
      });
      scenes.push({ overlay, id: location.id });
    }
    const fade = (zoom: number) => {
      const opacity = sceneOpacity(zoom, map.getMinZoom());
      for (const { overlay } of scenes) {
        overlay.setOpacity(opacity);
        overlay.getElement()?.classList.toggle("is-revealed", opacity >= 0.5);
      }
    };
    const onZoom = () => fade(map.getZoom());
    const onZoomAnim = (event: Leaflet.ZoomAnimEvent) => fade(event.zoom);
    fade(map.getZoom());
    map.on("zoom resize", onZoom);
    map.on("zoomanim", onZoomAnim);
    return () => {
      map.off("zoom resize", onZoom);
      map.off("zoomanim", onZoomAnim);
      scenes.forEach((s) => s.overlay.remove());
    };
  }, [ready, sceneKey]);

  // Scene names for screen readers.
  useEffect(() => {
    if (!ready) return;
    const container = ready.map.getContainer();
    container.querySelectorAll<HTMLImageElement>("img.big-map-scene").forEach((img, index) => {
      const location = active.filter((l) => l.scene_image_url && l.scene_image_display)[index];
      if (location)
        img.alt = mapControlCopy.scene[locale].replace(
          "{place}",
          localized(location, "title", locale),
        );
    });
  }, [ready, sceneKey, active, locale]);

  // A new hero: glide to its places (also once the map is ready).
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const focusKey = focus?.key;
  useEffect(() => {
    const current = focusRef.current;
    if (!ready || !current || !current.points.length) return;
    fitTo(current.points);
  }, [ready, focusKey, fitTo]);

  // Fly to the selected place (pin tap, journey strip, scene tap).
  useEffect(() => {
    const location = latest.current.locations.find((l) => l.id === selectedId);
    if (location) flyTo(location.x_percent, location.y_percent);
  }, [selectedId, flyTo]);

  // Place names: only when zoomed in (or the selected one), and never on top of each other.
  const showLabels = labelsVisible(relative, 0);
  const layoutLabels = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const labels = [...frame.querySelectorAll<HTMLElement>(".big-pin-label")];
    const order = (el: HTMLElement) => {
      const id = el.dataset["id"];
      if (id === latest.current.selectedId) return -1;
      const index = latest.current.locations
        .filter((l) => l.status === "active")
        .sort((a, b) => a.order_index - b.order_index)
        .findIndex((l) => l.id === id);
      return index < 0 ? 999 : index;
    };
    const boxes: LabelBox[] = labels
      .filter((el) => getComputedStyle(el).display !== "none")
      .sort((a, b) => order(a) - order(b))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset["id"] ?? "",
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
        };
      });
    const keep = pickLabels(boxes);
    for (const el of labels) el.dataset["hidden"] = String(!keep.has(el.dataset["id"] ?? ""));
  }, []);
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(layoutLabels);
    };
    schedule();
    ready.map.on("zoomend moveend resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      ready.map.off("zoomend moveend resize", schedule);
    };
  }, [ready, layoutLabels, showLabels, selectedId, locale, pins]);

  // Mini-map frame follows the view.
  useEffect(() => {
    if (!ready) return;
    const { map, size } = ready;
    const update = () => {
      const mini = miniRef.current;
      if (!mini) return;
      const b = map.getBounds();
      const area = visiblePercent(
        { north: b.getNorth(), south: b.getSouth(), west: b.getWest(), east: b.getEast() },
        size,
      );
      mini.style.left = `${area.left}%`;
      mini.style.top = `${area.top}%`;
      mini.style.width = `${area.width}%`;
      mini.style.height = `${area.height}%`;
    };
    update();
    map.on("move zoom resize", update);
    return () => {
      map.off("move zoom resize", update);
    };
  }, [ready]);

  // "0" shows the whole map (Leaflet already handles arrows and + / −).
  useEffect(() => {
    if (!ready) return;
    const container = ready.map.getContainer();
    const key = (event: KeyboardEvent) => {
      if (event.key === "0" && event.target === container) {
        event.preventDefault();
        reset();
      }
    };
    container.addEventListener("keydown", key);
    return () => container.removeEventListener("keydown", key);
  }, [ready, reset]);

  // One-time hand hint; hidden as soon as the child moves the map.
  useEffect(() => {
    if (!ready) return;
    try {
      if (localStorage.getItem(HINT_KEY) === "1") return;
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      return; // blocked storage: skip the hint
    }
    setHint(true);
    const hide = () => setHint(false);
    const timer = window.setTimeout(hide, 4500);
    ready.map.once("movestart zoomstart", hide);
    return () => {
      window.clearTimeout(timer);
      ready.map.off("movestart zoomstart", hide);
    };
  }, [ready]);

  const placeNumber = (id: string) => active.findIndex((l) => l.id === id) + 1;
  const hasImage = !!ready?.hasImage;
  return (
    <div
      ref={frameRef}
      className="big-map-frame"
      dir="ltr"
      style={{ "--map-aspect": String(aspect) } as CSSProperties}
      data-labels={showLabels}
      data-zoomed={relative > 0.05}
      data-ready={!!ready}
    >
      <div ref={containerRef} className="big-map" />
      {ready && !hasImage && (
        <div className="placeholder-banner">
          <Compass aria-hidden />
          <span>{mapControlCopy.mapSoon[locale]}</span>
        </div>
      )}
      <Compass className="map-compass-icon" aria-hidden />
      <MapControls relative={relative} locale={locale} onZoom={zoomBy} onReset={reset} />
      {hasImage && (
        <button
          type="button"
          className="map-minimap"
          aria-label={mapControlCopy.overview[locale]}
          tabIndex={-1}
          style={{ aspectRatio: String(aspect) }}
          onClick={(event) => {
            if (!ready) return;
            const box = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * 100;
            const y = ((event.clientY - box.top) / box.height) * 100;
            const { map, size } = ready;
            const frame = map.getSize();
            const c = clampCenter(
              percentToPoint(x, y, size),
              map.getZoom(),
              { width: frame.x, height: frame.y },
              size,
            );
            map.panTo([c.lat, c.lng], { animate: !reduced });
          }}
        >
          <img src={imageUrl} alt="" draggable={false} />
          <span ref={miniRef} className="map-minimap-view" aria-hidden />
        </button>
      )}
      {hint && (
        <div className="map-pan-hint" aria-hidden>
          <Hand />
          <span>{mapControlCopy.hint[locale]}</span>
        </div>
      )}
      {locations.map((location) => {
        const element = pins[location.id];
        if (!element) return null;
        const isActive = location.status === "active";
        const stamp = location.stamp_image_display;
        return createPortal(
          <>
            <span
              className="big-pin"
              data-soon={!isActive}
              data-done={!!passport[location.id]}
              data-active={selectedId === location.id}
              data-next={nextId === location.id}
              data-art={isActive && !!stamp}
              aria-hidden
            >
              <span className="big-pin-badge">
                {!isActive ? (
                  <LockKeyhole />
                ) : stamp ? (
                  <img src={stamp} alt="" draggable={false} />
                ) : (
                  placeNumber(location.id)
                )}
              </span>
              {isActive && stamp && (
                <span className="big-pin-number">{placeNumber(location.id)}</span>
              )}
            </span>
            <span
              className="big-pin-label"
              data-id={location.id}
              data-active={selectedId === location.id}
              aria-hidden
            >
              {localized(location, "title", locale)}
              {!isActive && ` · ${mapControlCopy.soon[locale]}`}
            </span>
          </>,
          element,
          location.id,
        );
      })}
    </div>
  );
}
