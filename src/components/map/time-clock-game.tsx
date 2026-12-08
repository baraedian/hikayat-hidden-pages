import { useEffect, useMemo, useRef, useState } from "react";
import { Check, LockKeyhole, Sparkles } from "lucide-react";
import { localized, type MapLocation, type MapProgress, type Passport } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import { clockStops, heroCards, type HeroCardData } from "@/lib/time-clock";
import { clockCopy, yearLabel } from "./clock-copy";
import { GrandpaClock } from "./grandpa-clock";
import { FOG_TIMING, MagicFog, type FogPhase } from "./magic-fog";
import { TimeScene } from "./time-scene";
import type { SoundKind } from "./sound";

export function TimeClockGame({
  locations,
  passport,
  progress,
  locale,
  dir,
  reduced,
  selectedStopId,
  onFind,
  onWin,
  onSelectStop,
  onSound,
}: {
  locations: MapLocation[];
  passport: Passport;
  progress: MapProgress;
  locale: Locale;
  dir: string;
  reduced: boolean;
  selectedStopId: string | null;
  onFind: (location: MapLocation, hotspotId: string) => void;
  onWin: (location: MapLocation) => void;
  onSelectStop: (location: MapLocation) => void;
  onSound: (kind: SoundKind) => void;
}) {
  const stops = useMemo(() => clockStops(locations), [locations]);
  const cards = useMemo(
    () => heroCards(locations, passport, progress),
    [locations, passport, progress],
  );
  const [selected, setSelected] = useState(0);
  const [sceneId, setSceneId] = useState<string | null>(null);
  const [fog, setFog] = useState<{ phase: FogPhase; x: number; y: number } | null>(null);
  const clockRef = useRef<HTMLDivElement>(null);
  const travelRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const chosen = useRef(false);

  useEffect(() => {
    if (!selectedStopId) return;
    const stopIndex = stops.findIndex((item) => item.location.id === selectedStopId);
    if (stopIndex < 0) return;
    chosen.current = true;
    setSelected(stopIndex);
  }, [selectedStopId, stops]);

  // Start on the first open stop without a hero card (once progress has loaded).
  useEffect(() => {
    if (chosen.current || !stops.length) return;
    const next = stops.find((s) => s.location.status === "active" && !passport[s.location.id]);
    if (next) setSelected(next.index);
  }, [stops, passport]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const stop = stops[selected];
  const scene = stops.find((s) => s.location.id === sceneId);
  const sceneCard = cards.find((c) => c.location.id === sceneId);

  function travel() {
    if (!stop || stop.location.status !== "active" || fog) return;
    const face = clockRef.current?.querySelector(".clock-dial-control")?.getBoundingClientRect();
    const x = face ? face.left + face.width / 2 : window.innerWidth / 2;
    const y = face ? face.top + face.height / 2 : window.innerHeight / 2;
    const timing = FOG_TIMING[reduced ? "reduced" : "full"];
    onSound("magic");
    setFog({ phase: "in", x, y });
    timers.current.push(
      window.setTimeout(() => {
        setSceneId(stop.location.id);
        window.scrollTo({ top: 0, behavior: "instant" });
        setFog({ phase: "out", x, y });
      }, timing.in),
      window.setTimeout(() => setFog(null), timing.in + timing.out),
    );
  }
  function back() {
    setSceneId(null);
    window.requestAnimationFrame(() => travelRef.current?.focus());
  }

  const fogLayer = fog && (
    <MagicFog
      phase={fog.phase}
      origin={{ x: fog.x, y: fog.y }}
      reduced={reduced}
      label={clockCopy.travelling[locale]}
    />
  );

  if (scene && sceneCard)
    return (
      <>
        <TimeScene
          key={scene.location.id}
          location={scene.location}
          year={scene.year}
          card={sceneCard as HeroCardData}
          locale={locale}
          dir={dir}
          progress={progress}
          reduced={reduced}
          onFind={(id) => onFind(scene.location, id)}
          onWin={() => onWin(scene.location)}
          onBack={back}
          onSound={onSound}
        />
        {fogLayer}
      </>
    );

  if (!stops.length) return <p className="clock-empty">{clockCopy.noStops[locale]}</p>;

  const soon = stop?.location.status === "coming_soon";
  return (
    <div className="clock-stage">
      <div ref={clockRef} className="clock-holder">
        <GrandpaClock
          stops={stops}
          selected={selected}
          locale={locale}
          fogging={!!fog}
          onSound={onSound}
          onSelect={(index) => {
            chosen.current = true;
            setSelected(index);
            const location = stops[index]?.location;
            if (location) onSelectStop(location);
          }}
        />
      </div>
      {stop && (
        <div className="clock-info" aria-live="polite">
          <p className="clock-drag-hint">{clockCopy.dragHint[locale]}</p>
          <span className="clock-info-year">{yearLabel(stop.year, locale)}</span>
          <h2 className="clock-info-title">
            {localized(stop.location, "title", locale)}
            {passport[stop.location.id] && <Check className="clock-info-earned" aria-hidden />}
          </h2>
          {localized(stop.location, "subtitle", locale) &&
            localized(stop.location, "subtitle", locale) !== yearLabel(stop.year, locale) && (
              <p className="passport-era">{localized(stop.location, "subtitle", locale)}</p>
            )}
          {soon ? (
            <p className="clock-soon-note">
              <LockKeyhole aria-hidden />
              {clockCopy.soonNote[locale]}
            </p>
          ) : null}
          <button
            ref={travelRef}
            type="button"
            className="clock-travel"
            onClick={travel}
            disabled={soon || !!fog}
          >
            <Sparkles aria-hidden />
            {soon ? clockCopy.soon[locale] : clockCopy.travel[locale]}
          </button>
        </div>
      )}
      {fogLayer}
    </div>
  );
}
