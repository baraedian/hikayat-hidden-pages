import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { LockKeyhole, Sparkles, Sun } from "lucide-react";
import { localized } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import {
  continuousRotation,
  nearestStop,
  pointerAngle,
  stepStop,
  type ClockStop,
} from "@/lib/time-clock";
import { clockCopy, yearLabel } from "./clock-copy";
import type { SoundKind } from "./sound";

/* Geometry in SVG user units: the whole clock is 400 × 620. */
const W = 400;
const H = 620;
const CX = 200;
const CY = 212;
const FACE = 150;
const MARKER_RADIUS = 118;

function markerPosition(angle: number) {
  const rad = (angle * Math.PI) / 180;
  return {
    left: `${((CX + MARKER_RADIUS * Math.sin(rad)) / W) * 100}%`,
    top: `${((CY - MARKER_RADIUS * Math.cos(rad)) / H) * 100}%`,
  };
}

export function GrandpaClock({
  stops,
  selected,
  locale,
  onSelect,
  onSound,
  fogging,
}: {
  stops: ClockStop[];
  selected: number;
  locale: Locale;
  onSelect: (index: number) => void;
  onSound: (kind: SoundKind) => void;
  fogging: boolean;
}) {
  const ids = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [rotation, setRotation] = useState(() => stops[selected]?.angle ?? 0);
  const [dragging, setDragging] = useState(false);
  const live = useRef(selected);
  const ticks = useRef(0);
  // A press becomes a drag only after it moves a little, so taps on markers still work.
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const current = stops[selected];

  // Follow the selected stop the short way round, except while the child is dragging.
  useEffect(() => {
    live.current = selected;
    if (dragging) return;
    const target = stops[selected]?.angle;
    if (target !== undefined) setRotation((r) => continuousRotation(r, target));
  }, [selected, stops, dragging]);

  function tick() {
    ticks.current += 1;
    onSound(ticks.current % 2 ? "tick" : "tock");
  }
  function choose(index: number) {
    if (index < 0) return;
    if (index !== live.current) tick();
    live.current = index;
    onSelect(index);
  }
  function angleAt(clientX: number, clientY: number) {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return null;
    const cx = box.left + (CX / W) * box.width;
    const cy = box.top + (CY / H) * box.height;
    return pointerAngle(clientX - cx, clientY - cy);
  }
  function drag(clientX: number, clientY: number) {
    const angle = angleAt(clientX, clientY);
    if (angle === null) return;
    setRotation((r) => continuousRotation(r, angle));
    choose(nearestStop(stops, angle));
  }
  function insideDial(clientX: number, clientY: number) {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return false;
    const scale = box.width / W;
    const dx = clientX - (box.left + CX * scale);
    const dy = clientY - (box.top + CY * scale);
    return Math.hypot(dx, dy) <= (FACE + 12) * scale;
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    let next: number | null = null;
    if (event.key in steps) next = stepStop(selected, steps[event.key]!, stops.length);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stops.length - 1;
    if (next === null || next < 0) return;
    event.preventDefault();
    choose(next);
  }

  const valueText = current
    ? `${localized(current.location, "title", locale)} · ${yearLabel(current.year, locale)}${
        current.location.status === "coming_soon" ? ` · ${clockCopy.soon[locale]}` : ""
      }`
    : clockCopy.noStops[locale];

  return (
    <div
      className="grandpa-clock"
      data-fogging={fogging}
      data-dragging={dragging}
      dir="ltr"
      onPointerDown={(event) => {
        if (!stops.length || fogging || event.button > 0) return;
        if (!insideDial(event.clientX, event.clientY)) return;
        press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      }}
      onPointerMove={(event) => {
        const p = press.current;
        if (!p || p.id !== event.pointerId) return;
        if (!p.moved) {
          if (Math.hypot(event.clientX - p.x, event.clientY - p.y) < 6) return;
          p.moved = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }
        drag(event.clientX, event.clientY);
      }}
      onPointerUp={() => {
        justDragged.current = !!press.current?.moved;
        press.current = null;
        setDragging(false);
      }}
      onPointerCancel={() => {
        press.current = null;
        setDragging(false);
      }}
      onClickCapture={(event) => {
        // Swallow the click that ends a drag so it doesn't also press a marker.
        if (justDragged.current) {
          justDragged.current = false;
          event.stopPropagation();
          event.preventDefault();
        }
      }}
    >
      <svg
        ref={svgRef}
        className="clock-art"
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden
        focusable="false"
      >
        <defs>
          <linearGradient id={`${ids}-wood`} x1="0" x2="1">
            <stop offset="0" stopColor="#4a2c17" />
            <stop offset=".18" stopColor="#7a4a28" />
            <stop offset=".5" stopColor="#94603a" />
            <stop offset=".82" stopColor="#7a4a28" />
            <stop offset="1" stopColor="#4a2c17" />
          </linearGradient>
          <linearGradient id={`${ids}-dark`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#5b371e" />
            <stop offset="1" stopColor="#3a2111" />
          </linearGradient>
          <linearGradient id={`${ids}-gold`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f6dc8a" />
            <stop offset=".45" stopColor="#d4a640" />
            <stop offset=".7" stopColor="#f3d27a" />
            <stop offset="1" stopColor="#a87a22" />
          </linearGradient>
          <radialGradient id={`${ids}-face`} cx=".5" cy=".42" r=".6">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset=".75" stopColor="#f8ecd2" />
            <stop offset="1" stopColor="#ead7b0" />
          </radialGradient>
          <linearGradient id={`${ids}-glass`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#2a170b" />
            <stop offset=".55" stopColor="#3d2414" />
            <stop offset="1" stopColor="#21120a" />
          </linearGradient>
          <clipPath id={`${ids}-window`}>
            <rect x="118" y="404" width="164" height="150" rx="70" ry="22" />
          </clipPath>
        </defs>

        {/* Carved crown with a small finial */}
        <path
          d="M40 92 Q40 46 112 40 Q160 6 200 6 Q240 6 288 40 Q360 46 360 92 Z"
          fill={`url(#${ids}-dark)`}
        />
        <path
          d="M62 86 Q70 58 120 56 Q164 26 200 26 Q236 26 280 56 Q330 58 338 86"
          fill="none"
          stroke={`url(#${ids}-gold)`}
          strokeWidth="3"
          opacity=".85"
        />
        <circle cx="200" cy="14" r="9" fill={`url(#${ids}-gold)`} />
        <path d="M150 52 q22 -18 50 -18 q28 0 50 18" fill="none" stroke="#2c180b" strokeWidth="3" />

        {/* Case */}
        <rect x="34" y="84" width="332" height="508" rx="22" fill={`url(#${ids}-wood)`} />
        <g stroke="#3a2111" strokeWidth="1.2" fill="none" opacity=".28">
          <path d="M58 100 C70 220 52 340 66 580" />
          <path d="M342 100 C330 230 350 360 334 580" />
          <path d="M92 390 C100 450 88 520 96 580" />
          <path d="M308 390 C300 460 314 520 304 580" />
        </g>
        <rect
          x="46"
          y="96"
          width="308"
          height="484"
          rx="16"
          fill="none"
          stroke="#2c180b"
          strokeWidth="3"
          opacity=".55"
        />

        {/* Dial: carved bezel, golden ring, cream face */}
        <circle cx={CX} cy={CY} r={FACE + 24} fill={`url(#${ids}-dark)`} />
        <circle cx={CX} cy={CY} r={FACE + 14} fill={`url(#${ids}-gold)`} />
        <circle cx={CX} cy={CY} r={FACE + 4} fill="#8a5a20" opacity=".5" />
        <circle cx={CX} cy={CY} r={FACE} fill={`url(#${ids}-face)`} />
        <circle
          cx={CX}
          cy={CY}
          r={FACE - 54}
          fill="none"
          stroke="#c9a050"
          strokeWidth="1.5"
          strokeDasharray="2 6"
          opacity=".7"
        />
        {Array.from({ length: 60 }, (_, i) => (
          <line
            key={i}
            x1={CX}
            y1={CY - FACE + 5}
            x2={CX}
            y2={CY - FACE + (i % 5 ? 11 : 18)}
            stroke="#7a5320"
            strokeWidth={i % 5 ? 1.2 : 2.6}
            transform={`rotate(${i * 6} ${CX} ${CY})`}
          />
        ))}

        {/* Pendulum window */}
        <rect x="110" y="396" width="180" height="166" rx="78" ry="28" fill={`url(#${ids}-gold)`} />
        <rect
          x="118"
          y="404"
          width="164"
          height="150"
          rx="70"
          ry="22"
          fill={`url(#${ids}-glass)`}
        />
        <g clipPath={`url(#${ids}-window)`}>
          <g className="clock-pendulum">
            <rect x="197" y="380" width="6" height="128" rx="3" fill={`url(#${ids}-gold)`} />
            <circle cx="200" cy="514" r="26" fill={`url(#${ids}-gold)`} />
            <circle cx="193" cy="507" r="8" fill="#fff6d6" opacity=".7" />
          </g>
          <path d="M126 412 L170 412 L132 546 Z" fill="#fff" opacity=".06" />
        </g>

        {/* Plinth */}
        <rect x="20" y="584" width="360" height="30" rx="10" fill={`url(#${ids}-dark)`} />
        <rect x="40" y="576" width="320" height="14" rx="6" fill="#6b4020" />

        {/* The big hand */}
        <g
          className="clock-hand"
          data-dragging={dragging}
          style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${CX}px ${CY}px` }}
        >
          <path
            d={`M${CX - 7} ${CY + 30} L${CX - 5} ${CY - 70} L${CX - 14} ${CY - 74} L${CX} ${CY - 108} L${CX + 14} ${CY - 74} L${CX + 5} ${CY - 70} L${CX + 7} ${CY + 30} Z`}
            fill="#3a2111"
          />
          <path
            d={`M${CX} ${CY - 100} L${CX + 8} ${CY - 76} L${CX - 8} ${CY - 76} Z`}
            fill={`url(#${ids}-gold)`}
          />
          <circle cx={CX} cy={CY + 34} r="10" fill="#3a2111" />
        </g>
        <circle
          cx={CX}
          cy={CY}
          r="15"
          fill={`url(#${ids}-gold)`}
          stroke="#3a2111"
          strokeWidth="3"
        />
      </svg>

      {/* Turning surface: drag anywhere on the dial, or use the keyboard */}
      <div
        className="clock-dial-control"
        role="slider"
        tabIndex={stops.length ? 0 : -1}
        aria-label={clockCopy.hand[locale]}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, stops.length)}
        aria-valuenow={selected + 1}
        aria-valuetext={valueText}
        aria-disabled={!stops.length || fogging}
        style={
          {
            left: `${((CX - FACE) / W) * 100}%`,
            top: `${((CY - FACE) / H) * 100}%`,
            width: `${((FACE * 2) / W) * 100}%`,
          } as CSSProperties
        }
        onKeyDown={onKey}
        onClick={(event) => {
          // A tap on the dial snaps the hand to the nearest time.
          if (!stops.length || fogging) return;
          drag(event.clientX, event.clientY);
        }}
      />

      {stops.map((stop) => {
        const soon = stop.location.status === "coming_soon";
        const title = localized(stop.location, "title", locale);
        return (
          <button
            key={stop.location.id}
            type="button"
            className="clock-marker"
            data-soon={soon}
            data-selected={stop.index === selected}
            style={markerPosition(stop.angle)}
            aria-pressed={stop.index === selected}
            aria-label={`${title} · ${yearLabel(stop.year, locale)}${soon ? ` · ${clockCopy.soon[locale]}` : ""}`}
            disabled={fogging}
            onClick={() => choose(stop.index)}
          >
            <span className="clock-marker-face" aria-hidden>
              {stop.year === null ? <Sun /> : <span className="clock-year">{stop.year}</span>}
              {soon && (
                <span className="clock-lock">
                  <LockKeyhole />
                </span>
              )}
            </span>
            {soon && (
              <span className="clock-soon" aria-hidden>
                {clockCopy.soon[locale]}
              </span>
            )}
          </button>
        );
      })}
      {fogging && <Sparkles className="clock-magic" aria-hidden />}
    </div>
  );
}
