import { useEffect, useRef, type CSSProperties } from "react";
import type * as Leaflet from "leaflet";
import { MapPin } from "lucide-react";
import { isLargeMap, percentToPoint, pointToPercent } from "@/lib/big-map";
import { useImageMap, useRelativeZoom } from "./use-image-map";
import { MapControls } from "./big-map";

/**
 * Admin pin placement on the same Leaflet viewer as the public map (same picture, same
 * aspect ratio, same percent ↔ pixel conversion), so a pin lands exactly where it is placed.
 */
export function MapPinBoard({
  imageKey,
  imageUrl,
  x,
  y,
  others = [],
  onChange,
}: {
  imageKey: string;
  imageUrl: string;
  x: number;
  y: number;
  /** Other places, shown faintly for reference. */
  others?: { id: string; x: number; y: number }[];
  onChange: (x: number, y: number) => void;
}) {
  const { containerRef, ready, reset, zoomBy, aspect } = useImageMap({
    imageKey,
    imageUrl,
    reduced: false,
    label: "لوحة تحديد موضع المكان على الخريطة: اضغط أو اسحب الدبوس",
  });
  const relative = useRelativeZoom(ready);
  const marker = useRef<Leaflet.Marker | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (!ready) return;
    const { L, map, size } = ready;
    const start = percentToPoint(x, y, size);
    const pin = L.marker([start.lat, start.lng], {
      draggable: true,
      autoPan: true,
      keyboard: true,
      icon: L.divIcon({
        className: "editor-map-pin",
        html: '<span class="editor-map-pin-dot"></span>',
        iconSize: [0, 0],
      }),
    }).addTo(map);
    pin.getElement()?.setAttribute("aria-label", "اسحب الدبوس لتحديد المكان");
    const report = () => {
      const p = pointToPercent(pin.getLatLng(), size);
      change.current(p.x, p.y);
    };
    pin.on("dragend", report);
    const place = (event: Leaflet.LeafletMouseEvent) => {
      const p = pointToPercent(event.latlng, size);
      const point = percentToPoint(p.x, p.y, size);
      pin.setLatLng([point.lat, point.lng]);
      change.current(p.x, p.y);
    };
    map.on("click", place);
    marker.current = pin;
    return () => {
      map.off("click", place);
      pin.remove();
      marker.current = null;
    };
    // The pin is created once per map; typed coordinates are followed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Follow coordinates typed into the X % / Y % fields.
  useEffect(() => {
    if (!ready || !marker.current) return;
    const point = percentToPoint(x, y, ready.size);
    const current = marker.current.getLatLng();
    if (Math.abs(current.lat - point.lat) > 0.01 || Math.abs(current.lng - point.lng) > 0.01)
      marker.current.setLatLng([point.lat, point.lng]);
  }, [ready, x, y]);

  const othersKey = others.map((o) => `${o.id}:${o.x}:${o.y}`).join("|");
  const othersRef = useRef(others);
  othersRef.current = others;
  useEffect(() => {
    if (!ready) return;
    const { L, map, size } = ready;
    const layers = othersRef.current.map((o) => {
      const p = percentToPoint(o.x, o.y, size);
      return L.circleMarker([p.lat, p.lng], {
        radius: 7,
        interactive: false,
        color: "#d4af37",
        weight: 2,
        fillColor: "#9e1b1b",
        fillOpacity: 0.5,
      }).addTo(map);
    });
    return () => layers.forEach((layer) => layer.remove());
  }, [ready, othersKey]);

  const large = ready?.hasImage && isLargeMap(ready.size);
  return (
    <div className="placement-shell">
      <div
        className="big-map-frame admin-map-board"
        dir="ltr"
        style={{ "--map-aspect": String(aspect) } as CSSProperties}
        data-zoomed={relative > 0.05}
      >
        <div ref={containerRef} className="big-map" />
        {ready && !ready.hasImage && (
          <div className="placeholder-banner">
            <MapPin aria-hidden />
            <span>ارفع صورة الخريطة ثم اضغط لتحديد المواضع</span>
          </div>
        )}
        <MapControls relative={relative} locale="ar" onZoom={zoomBy} onReset={reset} />
      </div>
      {ready?.hasImage && (
        <small className="form-help" dir="rtl">
          مقاس الصورة: {ready.size.width} × {ready.size.height} بكسل
          {large && " — صورة كبيرة جداً، قد تكون بطيئة على الهواتف."}
        </small>
      )}
    </div>
  );
}
