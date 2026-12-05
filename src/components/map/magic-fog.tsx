import type { CSSProperties } from "react";

export type FogPhase = "in" | "out";

/** Durations (ms) of the two fog phases; the scene swaps in while the screen is white. */
export const FOG_TIMING = {
  full: { in: 1000, out: 850 },
  reduced: { in: 250, out: 250 },
} as const;

/**
 * White magical mist that pours out of the clock face, fills the screen,
 * then clears to reveal the scene. Pure CSS layers, no images or libraries.
 */
export function MagicFog({
  phase,
  origin,
  reduced,
  label,
}: {
  phase: FogPhase;
  origin: { x: number; y: number };
  reduced: boolean;
  label: string;
}) {
  return (
    <div
      className="magic-fog"
      data-phase={phase}
      data-reduced={reduced}
      role="status"
      aria-live="polite"
      style={
        {
          "--fog-x": `${origin.x}px`,
          "--fog-y": `${origin.y}px`,
          "--fog-in": `${FOG_TIMING[reduced ? "reduced" : "full"].in}ms`,
          "--fog-out": `${FOG_TIMING[reduced ? "reduced" : "full"].out}ms`,
        } as CSSProperties
      }
    >
      <span className="sr-only">{label}</span>
      {!reduced &&
        Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="fog-cloud" style={{ "--i": i } as CSSProperties} aria-hidden />
        ))}
      <span className="fog-veil" aria-hidden />
      {!reduced && (
        <span className="fog-glints" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
      )}
    </div>
  );
}
