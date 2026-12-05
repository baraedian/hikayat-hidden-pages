import { useCallback, useEffect, useRef, useState } from "react";

export type SoundKind = "tick" | "tock" | "chime" | "magic";

const recipes: Record<
  SoundKind,
  { notes: number[]; type: OscillatorType; gap: number; peak: number; length: number }
> = {
  tick: { notes: [1800], type: "square", gap: 0, peak: 0.04, length: 0.05 },
  tock: { notes: [1200], type: "square", gap: 0, peak: 0.04, length: 0.06 },
  chime: { notes: [880, 1320, 1760], type: "sine", gap: 0.1, peak: 0.12, length: 0.4 },
  magic: { notes: [523, 659, 784, 1047, 1319], type: "sine", gap: 0.09, peak: 0.07, length: 0.6 },
};

/** Tiny Web Audio effects; the mute choice is shared with the map via `idir:map-muted`. */
export function useSound() {
  const [muted, setMuted] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  useEffect(() => {
    try {
      const stored = localStorage.getItem("idir:map-muted") === "1";
      mutedRef.current = stored;
      setMuted(stored);
    } catch {
      /* blocked storage */
    }
  }, []);
  const toggle = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    try {
      localStorage.setItem("idir:map-muted", next ? "1" : "0");
    } catch {
      /* blocked storage */
    }
  }, []);
  const play = useCallback((kind: SoundKind) => {
    if (mutedRef.current) return;
    try {
      ctx.current ??= new AudioContext();
      const c = ctx.current;
      const { notes, type, gap, peak, length } = recipes[kind];
      notes.forEach((frequency, i) => {
        const oscillator = c.createOscillator();
        const gain = c.createGain();
        const time = c.currentTime + i * gap;
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(peak, time + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
        oscillator.connect(gain).connect(c.destination);
        oscillator.start(time);
        oscillator.stop(time + length + 0.05);
      });
    } catch {
      /* audio unavailable */
    }
  }, []);
  return { muted, toggle, play };
}
