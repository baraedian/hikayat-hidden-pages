import { useCallback, useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import {
  DEFAULT_IMAGE_SIZE,
  FOCUS_STEPS,
  fitView,
  type PercentPoint,
  TAP_THRESHOLD,
  clampCenter,
  imageBounds,
  percentToPoint,
  zoomRange,
  type ImageSize,
} from "@/lib/big-map";

export type L = typeof Leaflet;

let leafletPromise: Promise<L> | null = null;
/** Leaflet and its CSS are only downloaded when a map view is shown. */
export function loadLeaflet(): Promise<L> {
  leafletPromise ??= Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(
    ([module]) => {
      const L = ((module as unknown as { default?: L }).default ?? module) as L;
      // A press that moves less than this is a tap (opens a place), not a drag.
      (
        L.Draggable.prototype as unknown as { options: { clickTolerance: number } }
      ).options.clickTolerance = TAP_THRESHOLD;
      return L;
    },
  );
  return leafletPromise;
}

export interface ImageMap {
  L: L;
  map: Leaflet.Map;
  size: ImageSize;
  bounds: Leaflet.LatLngBounds;
  /** True when a real picture is shown (false: blank parchment placeholder). */
  hasImage: boolean;
  /** Re-measures the frame now (instead of waiting for the resize observer). */
  refit: () => void;
}

/** Loads the picture to learn its real pixel size. Keyed by `key` (the storage path), so fresh
 * signed URLs for the same picture do not reload it; an expired link is retried with the newest URL. */
function usePicture(key: string, url: string) {
  const [state, setState] = useState<{
    key: string;
    img: HTMLImageElement | null;
    size: ImageSize;
  } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const latest = useRef(url);
  latest.current = url;
  const retryUrl = failed && failed !== url ? url : null;
  useEffect(() => {
    if (!key || !url) {
      setState({ key: "", img: null, size: DEFAULT_IMAGE_SIZE });
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.alt = "";
    img.onload = () => {
      if (cancelled) return;
      setFailed(null);
      setState({ key, img, size: { width: img.naturalWidth, height: img.naturalHeight } });
    };
    img.onerror = () => {
      if (cancelled) return;
      setFailed(url);
      setState((s) => (s?.key === key && s.img ? s : { key, img: null, size: DEFAULT_IMAGE_SIZE }));
    };
    img.src = url;
    return () => {
      cancelled = true;
    };
    // Only a different picture (or a retry after an expired link) reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retryUrl]);
  return state;
}

/**
 * A Leaflet map in CRS.Simple showing one picture at its real pixel size: the picture is
 * the max bounds (it can never be dragged away), min zoom fits the whole picture in the
 * frame, and the child can zoom ZOOM_STEPS steps further.
 */
export function useImageMap({
  imageKey,
  imageUrl,
  reduced,
  label,
}: {
  imageKey: string;
  imageUrl: string;
  reduced: boolean;
  label: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const picture = usePicture(imageKey, imageUrl);
  const [ready, setReady] = useState<ImageMap | null>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const labelRef = useRef(label);
  labelRef.current = label;

  useEffect(() => {
    const element = containerRef.current;
    if (!element || !picture) return;
    let disposed = false;
    let map: Leaflet.Map | null = null;
    let observer: ResizeObserver | null = null;
    void loadLeaflet().then((L) => {
      if (disposed) return;
      const size = picture.size;
      const bounds = L.latLngBounds(imageBounds(size));
      const motion = !reducedRef.current;
      map = L.map(element, {
        crs: L.CRS.Simple,
        zoomSnap: 0,
        zoomDelta: 1,
        wheelPxPerZoomLevel: 110,
        wheelDebounceTime: 20,
        attributionControl: false,
        zoomControl: false,
        maxBounds: bounds,
        maxBoundsViscosity: 1,
        bounceAtZoomLimits: false,
        inertia: motion,
        inertiaDeceleration: 2600,
        zoomAnimation: motion,
        fadeAnimation: motion,
        markerZoomAnimation: motion,
        keyboardPanDelta: 110,
      });
      const fit = () => {
        const frame = map!.getSize();
        const range = zoomRange({ width: frame.x, height: frame.y }, size);
        return range;
      };
      let range = fit();
      map.setMinZoom(range.min);
      map.setMaxZoom(range.max);
      map.setView(bounds.getCenter(), range.min, { animate: false });
      if (picture.img) {
        // The already-loaded picture element is reused: no second download of a 4K image.
        picture.img.alt = labelRef.current;
        picture.img.draggable = false;
        L.imageOverlay(picture.img as unknown as string, bounds, {
          className: "big-map-image",
        }).addTo(map);
      }
      const container = map.getContainer();
      container.setAttribute("role", "region");
      container.setAttribute("aria-label", labelRef.current);
      // No browser page-zoom gestures (Safari) inside the map; the page still scrolls outside.
      const block = (event: Event) => event.preventDefault();
      container.addEventListener("gesturestart", block);
      container.addEventListener("gesturechange", block);

      // The frame changes size (side panel opens, rotation): keep the same zoom level relative
      // to "whole map" and the same centre. Does nothing when the size did not change, so a
      // running fly-to animation is not interrupted.
      const refit = () => {
        if (!map) return;
        const before = map.getSize();
        const relative = map.getZoom() - range.min;
        const centre = map.getCenter();
        map.invalidateSize({ animate: false });
        const frame = map.getSize();
        if (frame.equals(before)) return;
        range = fit();
        map.setMinZoom(range.min);
        map.setMaxZoom(range.max);
        const zoom = range.min + Math.max(0, relative);
        const c = clampCenter(centre, zoom, { width: frame.x, height: frame.y }, size);
        map.setView([c.lat, c.lng], zoom, { animate: false });
      };
      observer = new ResizeObserver(refit);
      observer.observe(element);
      setReady({ L, map, size, bounds, hasImage: !!picture.img, refit });
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      map?.remove();
      setReady(null);
    };
  }, [picture]);

  /** Smoothly flies to a place (x/y percent), at least FOCUS_STEPS steps zoomed in. */
  const flyTo = useCallback(
    (x: number, y: number, steps = FOCUS_STEPS) => {
      if (!ready) return;
      const { map, size } = ready;
      // Opening a place can resize the frame in this same render (the side panel appears).
      ready.refit();
      const zoom = Math.min(map.getMaxZoom(), Math.max(map.getZoom(), map.getMinZoom() + steps));
      const frame = map.getSize();
      const c = clampCenter(
        percentToPoint(x, y, size),
        zoom,
        { width: frame.x, height: frame.y },
        size,
      );
      if (reducedRef.current) map.setView([c.lat, c.lng], zoom, { animate: false });
      else map.flyTo([c.lat, c.lng], zoom, { duration: 0.8 });
    },
    [ready],
  );

  /** Smoothly shows a group of places (x/y percent) with some room around them. */
  const fitTo = useCallback(
    (points: PercentPoint[]) => {
      if (!ready) return;
      const { map, size } = ready;
      ready.refit();
      const frame = map.getSize();
      const view = fitView(points, { width: frame.x, height: frame.y }, size);
      const zoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), view.zoom));
      if (reducedRef.current)
        map.setView([view.center.lat, view.center.lng], zoom, { animate: false });
      else map.flyTo([view.center.lat, view.center.lng], zoom, { duration: 0.9 });
    },
    [ready],
  );

  const reset = useCallback(() => {
    if (!ready) return;
    const { map, bounds } = ready;
    map.setView(bounds.getCenter(), map.getMinZoom(), { animate: !reducedRef.current });
  }, [ready]);

  const zoomBy = useCallback(
    (delta: number) => {
      if (!ready) return;
      ready.map.setZoom(ready.map.getZoom() + delta, { animate: !reducedRef.current });
    },
    [ready],
  );

  const aspect = picture ? picture.size.width / picture.size.height : 16 / 9;
  return { containerRef, ready, flyTo, fitTo, reset, zoomBy, aspect };
}

/** Follows the zoom (relative to "whole map") for React-rendered controls. */
export function useRelativeZoom(ready: ImageMap | null) {
  const [relative, setRelative] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    const update = () => {
      setRelative(Math.round((map.getZoom() - map.getMinZoom()) * 100) / 100);
    };
    update();
    map.on("zoom zoomend resize", update);
    return () => {
      map.off("zoom zoomend resize", update);
    };
  }, [ready]);
  return relative;
}
