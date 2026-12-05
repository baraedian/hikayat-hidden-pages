import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Check,
  Clock3,
  Compass,
  Map as MapIcon,
  LockKeyhole,
  RotateCcw,
  Stamp,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage, type Locale } from "@/lib/i18n";
import { Header, Footer } from "@/components/library/shell";
import { adventureMapQuery } from "@/lib/map-queries";
import {
  discoverHotspot,
  explorerRank,
  foundInScene,
  localized,
  rankNames,
  readMapProgress,
  readPassport,
  stampCity,
  type MapLocation,
  type MapProgress,
  type Passport,
  type Tr,
} from "@/lib/adventure-map";
import { Scene, useReducedMotion } from "./scene";
import { useSound } from "./sound";
import { clockCopy, formatDate } from "./clock-copy";
import { TimeClockGame } from "./time-clock-game";
import { HeroAlbum, PrintCards } from "./hero-cards";
import { usePrintCards } from "./use-print-cards";
import { findSecret, heroCards } from "@/lib/time-clock";

const ui = {
  title: { ar: "خريطة المغامرات", fr: "Carte d’aventure", en: "Adventure Map" },
  intro: {
    ar: "اضغط على مكان في الخريطة، اكتشف أسراره، وأجب عن التحدي لتربح ختماً في جوازك الزمني!",
    fr: "Touche un lieu sur la carte, découvre ses secrets et relève le défi pour gagner un tampon !",
    en: "Tap a place on the map, discover its secrets and solve the challenge to earn a passport stamp!",
  },
  passport: { ar: "جوازي الزمني", fr: "Mon passeport du temps", en: "My Time Passport" },
  stamps: { ar: "أختام", fr: "tampons", en: "stamps" },
  see: { ar: "شاهد المكان", fr: "Visualiser", en: "Visualise" },
  quiz: { ar: "تحدي المهمة", fr: "Défi", en: "Mission Quiz" },
  seal: { ar: "الختم والقصة", fr: "Tampon & histoire", en: "Stamp & Story" },
  tapHot: {
    ar: "اضغط على النقاط المضيئة لتكتشف أسرار المكان وشخصياته",
    fr: "Touche les points lumineux pour découvrir les secrets et les personnages",
    en: "Tap the glowing spots to discover secrets and characters",
  },
  right: {
    ar: "أحسنت! حصلت على الختم",
    fr: "Bravo ! Tu as gagné le tampon",
    en: "Well done! You earned the stamp",
  },
  wrong: {
    ar: "ليس تماماً… حاول مرة أخرى!",
    fr: "Pas tout à fait… réessaie !",
    en: "Not quite… try again!",
  },
  read: {
    ar: "اقرأ القصة المرتبطة بالمكان",
    fr: "Lire l’histoire de ce lieu",
    en: "Read the story of this place",
  },
  locked: {
    ar: "أجب عن تحدي المهمة لتفتح هذا الختم",
    fr: "Réussis le défi pour débloquer ce tampon",
    en: "Solve the mission quiz to unlock this seal",
  },
  earned: { ar: "خُتم في", fr: "Tamponné le", en: "Stamped on" },
  visit: {
    ar: "اضغط على هذا المكان في الخريطة",
    fr: "Touche ce lieu sur la carte",
    en: "Tap this place on the map",
  },
  soon: { ar: "قريباً", fr: "Bientôt", en: "Coming Soon" },
  close: { ar: "إغلاق", fr: "Fermer", en: "Close" },
  sound: { ar: "الصوت", fr: "Son", en: "Sound" },
  pick: {
    ar: "اختر مكاناً على الخريطة لتبدأ المهمة",
    fr: "Choisis un lieu sur la carte pour commencer",
    en: "Pick a place on the map to start",
  },
  reset: { ar: "إعادة عرض الخريطة", fr: "Réinitialiser la carte", en: "Reset map view" },
  journey: { ar: "محطات الرحلة", fr: "Étapes du voyage", en: "Journey stops" },
  bonus: { ar: "نجمة الأسرار الذهبية", fr: "Étoile dorée des secrets", en: "Golden secrets star" },
  mapSoon: {
    ar: "صورة الخريطة قادمة قريباً",
    fr: "Image de la carte bientôt disponible",
    en: "Map artwork coming soon",
  },
} satisfies Record<string, Tr>;

const fmt = formatDate;

function Seal({
  location,
  locale,
  date,
  bonus = false,
}: {
  location: MapLocation;
  locale: Locale;
  date?: string | undefined;
  bonus?: boolean | undefined;
}) {
  return (
    <div className="map-seal" data-earned={!!date}>
      <div className="stamp-artwork">
        {location.stamp_image_display ? (
          <img
            src={location.stamp_image_display}
            alt={localized(location, "stamp_name", locale)}
            loading="lazy"
          />
        ) : (
          <Stamp aria-hidden />
        )}
        {bonus && (
          <span className="bonus-star" title={ui.bonus[locale]}>
            <Star fill="currentColor" />
          </span>
        )}
      </div>
      <span className="map-seal-name">{localized(location, "stamp_name", locale)}</span>
      {date && <span className="map-seal-date">{fmt(date, locale)}</span>}
    </div>
  );
}

const mobilePinSlots = [
  { x: 16, y: 44 },
  { x: 38, y: 20 },
  { x: 78, y: 82 },
  { x: 62, y: 35 },
  { x: 16, y: 10 },
  { x: 36, y: 52 },
  { x: 16, y: 76 },
];

/** Smooth Catmull-Rom curve through every active stop, in order_index order, in 0–100 coordinates. */
export function journeyPath(locations: MapLocation[]) {
  const p = locations
    .filter((l) => l.status === "active")
    .sort((a, b) => a.order_index - b.order_index)
    .map((l) => ({ x: l.x_percent, y: l.y_percent }));
  if (p.length < 2) return "";
  let d = `M ${p[0]!.x} ${p[0]!.y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i]!,
      p1 = p[i]!,
      p2 = p[i + 1]!,
      p3 = p[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Label chip sits above its pin unless that would leave the frame. */
function labelSide(x: number, y: number): "top" | "bottom" | "left" | "right" {
  if (y < 18) return x > 80 ? "left" : x < 20 ? "right" : "bottom";
  if (x < 12) return "right";
  if (x > 88) return "left";
  return "top";
}

export function AdventureMapPage() {
  const { locale, dir } = useLanguage();
  const { data } = useSuspenseQuery(adventureMapQuery);
  const [passport, setPassport] = useState<Passport>({});
  const [progress, setProgress] = useState<MapProgress>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"see" | "quiz" | "seal">("see");
  const [answer, setAnswer] = useState<{ id: string; ok: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  const [view, setView] = useState<"clock" | "map">("clock");
  const reduced = useReducedMotion();
  const sound = useSound();
  const cards = useMemo(
    () => heroCards(data.locations, passport, progress),
    [data.locations, passport, progress],
  );
  const printer = usePrintCards();
  useEffect(() => {
    setPassport(readPassport());
    setProgress(readMapProgress());
  }, []);
  const active = useMemo(
    () =>
      data.locations
        .filter((l) => l.status === "active")
        .sort((a, b) => a.order_index - b.order_index),
    [data.locations],
  );
  const selected = data.locations.find((l) => l.id === selectedId) ?? null;
  const count = active.filter((l) => passport[l.id]).length;
  const rank = explorerRank(count);
  const next = active.find((l) => !passport[l.id]);

  useEffect(() => {
    if (!selected) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [selected]);

  function open(location: MapLocation) {
    setSelectedId(location.id);
    setTab("see");
    setAnswer(null);
    sound.play("tick");
  }
  function choose(location: MapLocation, id: string, ok: boolean) {
    setAnswer({ id, ok });
    if (ok) {
      setPassport((p) => stampCity(p, location.id));
      setBurst((b) => b + 1);
      sound.play("chime");
      window.setTimeout(() => setTab("seal"), reduced ? 0 : 650);
    }
  }
  function discover(locationId: string, hotspotId: string) {
    const location = data.locations.find((l) => l.id === locationId);
    if (!location) return;
    const result = discoverHotspot(
      progress,
      locationId,
      hotspotId,
      location.hotspots.map((h) => h.id),
    );
    setProgress(result.progress);
  }
  function findInClock(location: MapLocation, hotspotId: string) {
    setProgress((p) => findSecret(p, location, hotspotId).progress);
  }
  function winInClock(location: MapLocation) {
    setPassport((p) => stampCity(p, location.id));
  }

  return (
    <>
      <Header />
      <main className="site-width adventure-map" dir={dir}>
        <div className="map-top">
          <div>
            <h1 className="map-title">
              {view === "clock" ? clockCopy.game[locale] : ui.title[locale]}
            </h1>
            <p className="map-intro">
              {view === "clock" ? clockCopy.intro[locale] : ui.intro[locale]}
            </p>
          </div>
          <div className="map-top-actions">
            <div className="view-switch" role="group" aria-label={clockCopy.viewSwitch[locale]}>
              <button
                type="button"
                aria-pressed={view === "clock"}
                onClick={() => setView("clock")}
              >
                <Clock3 aria-hidden />
                {clockCopy.clockView[locale]}
              </button>
              <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>
                <MapIcon aria-hidden />
                {clockCopy.mapView[locale]}
              </button>
            </div>
            <button
              type="button"
              className="map-sound"
              onClick={sound.toggle}
              aria-pressed={!sound.muted}
              aria-label={ui.sound[locale]}
            >
              {sound.muted ? <VolumeX /> : <Volume2 />}
            </button>
            <Sheet>
              <SheetTrigger asChild>
                <button type="button" className="passport-button" data-rank={rank}>
                  <Stamp />
                  <span>
                    {clockCopy.album[locale]} · {count}/{active.length} {clockCopy.cards[locale]}
                  </span>
                  <span className="rank-badge" data-rank={rank}>
                    {rankNames[rank][locale]}
                  </span>
                </button>
              </SheetTrigger>
              <SheetContent
                side={dir === "rtl" ? "left" : "right"}
                dir={dir}
                className="passport-sheet hero-album-sheet w-full sm:max-w-xl"
              >
                <SheetTitle className="passport-heading">{clockCopy.album[locale]}</SheetTitle>
                <HeroAlbum cards={cards} locale={locale} rank={rank} onPrint={printer.print} />
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {view === "clock" ? (
          <TimeClockGame
            locations={data.locations}
            passport={passport}
            progress={progress}
            locale={locale}
            dir={dir}
            reduced={reduced}
            onFind={findInClock}
            onWin={winInClock}
            onSound={sound.play}
          />
        ) : (
          <>
            <div className="map-layout" data-selected={!!selected}>
              <div className="map-frame">
                <div className="map-canvas" dir="ltr">
                  <div
                    className="map-zoom-layer"
                    style={
                      {
                        transformOrigin: selected
                          ? `${selected.x_percent}% ${selected.y_percent}%`
                          : "50% 50%",
                        transform: selected ? "scale(1.6)" : "scale(1)",
                        "--pin-scale": selected ? 0.625 : 1,
                      } as CSSProperties
                    }
                  >
                    {data.settings.map_image_display ? (
                      <img
                        className="map-artwork"
                        src={data.settings.map_image_display}
                        alt={ui.title[locale]}
                      />
                    ) : (
                      <div className="map-artwork map-blank" aria-hidden />
                    )}
                    {data.settings.show_travel_path && (
                      <svg
                        className="travel-path"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-hidden
                      >
                        <path d={journeyPath(active)} vectorEffect="non-scaling-stroke" />
                      </svg>
                    )}
                    {data.locations.map((location, index) => {
                      const isActive = location.status === "active";
                      const mobile = mobilePinSlots[index] ?? {
                        x: location.x_percent,
                        y: location.y_percent,
                      };
                      return (
                        <span
                          key={location.id}
                          className="map-pin-anchor"
                          style={
                            {
                              left: `${location.x_percent}%`,
                              top: `${location.y_percent}%`,
                              "--anchor-x": location.x_percent,
                              "--anchor-y": location.y_percent,
                              "--mobile-x": mobile.x,
                              "--mobile-y": mobile.y,
                            } as CSSProperties
                          }
                        >
                          <button
                            type="button"
                            className="map-pin"
                            data-soon={!isActive}
                            data-done={!!passport[location.id]}
                            data-active={selectedId === location.id}
                            data-next={next?.id === location.id}
                            disabled={!isActive}
                            onClick={() => open(location)}
                            aria-label={`${localized(location, "title", locale)}${!isActive ? ` · ${ui.soon[locale]}` : ""}`}
                          >
                            <span className="pin-number">
                              {isActive ? (
                                active.findIndex((l) => l.id === location.id) + 1
                              ) : (
                                <LockKeyhole />
                              )}
                            </span>
                          </button>
                          <span
                            className="pin-label"
                            data-side={labelSide(location.x_percent, location.y_percent)}
                            data-active={selectedId === location.id}
                            aria-hidden
                          >
                            {localized(location, "title", locale)}
                            {!isActive && ` · ${ui.soon[locale]}`}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                  {!data.settings.map_image_display && (
                    <div className="placeholder-banner">
                      <Compass aria-hidden />
                      <span>{ui.mapSoon[locale]}</span>
                    </div>
                  )}
                  <Compass className="map-compass-icon" aria-hidden />
                  {selected && (
                    <button type="button" className="map-reset" onClick={() => setSelectedId(null)}>
                      <RotateCcw />
                      {ui.reset[locale]}
                    </button>
                  )}
                </div>
              </div>

              {selected ? (
                <section
                  className="mission-panel"
                  aria-label={localized(selected, "title", locale)}
                >
                  <div className="mission-head">
                    <div>
                      <h2>{localized(selected, "title", locale)}</h2>
                      <p className="passport-era">{localized(selected, "subtitle", locale)}</p>
                    </div>
                    <button
                      type="button"
                      className="map-sound"
                      onClick={() => setSelectedId(null)}
                      aria-label={ui.close[locale]}
                    >
                      <X />
                    </button>
                  </div>
                  <div className="mission-tabs" role="tablist">
                    {(["see", "quiz", "seal"] as const).map((key) => (
                      <button
                        key={key}
                        role="tab"
                        type="button"
                        aria-selected={tab === key}
                        onClick={() => setTab(key)}
                      >
                        {ui[key][locale]}
                      </button>
                    ))}
                  </div>
                  {tab === "see" && (
                    <div>
                      <p className="map-hint">{ui.tapHot[locale]}</p>
                      <Scene
                        key={selected.id}
                        location={selected}
                        locale={locale}
                        progress={progress}
                        onDiscover={(id) => discover(selected.id, id)}
                        onComplete={() => sound.play("chime")}
                        onSound={() => sound.play("tick")}
                      />
                    </div>
                  )}
                  {tab === "quiz" && (
                    <div className="quiz">
                      <p className="quiz-question">
                        {localized(selected, "quiz_question", locale)}
                      </p>
                      <div className="quiz-options">
                        {selected.quiz_options.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            className="quiz-option"
                            data-state={
                              answer?.id === option.id ? (answer.ok ? "right" : "wrong") : undefined
                            }
                            onClick={() => choose(selected, option.id, option.is_correct)}
                          >
                            {option[`text_${locale}`] || option.text_ar}
                            {answer?.id === option.id && answer.ok && <Check />}
                          </button>
                        ))}
                      </div>
                      {answer && (
                        <p className="quiz-feedback" role="status" data-ok={answer.ok}>
                          {answer.ok ? ui.right[locale] : ui.wrong[locale]}
                        </p>
                      )}
                      {burst > 0 && answer?.ok && !reduced && (
                        <div className="confetti" key={burst} aria-hidden>
                          {Array.from({ length: 24 }, (_, i) => (
                            <span key={i} style={{ "--i": i } as CSSProperties}>
                              <Star />
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {tab === "seal" && (
                    <div className="seal-tab">
                      <Seal
                        location={selected}
                        locale={locale}
                        date={passport[selected.id]}
                        bonus={progress[selected.id]?.bonus}
                      />
                      {passport[selected.id] ? (
                        <p>
                          {ui.earned[locale]} {fmt(passport[selected.id] ?? "", locale)}
                        </p>
                      ) : (
                        <p className="passport-hint">
                          <LockKeyhole />
                          {ui.locked[locale]}
                        </p>
                      )}
                      {selected.story_id && (
                        <Link
                          to="/$lang/stories/$id"
                          params={{ lang: locale, id: selected.story_id }}
                          className="map-read"
                        >
                          <BookOpen />
                          {ui.read[locale]}
                        </Link>
                      )}
                    </div>
                  )}
                </section>
              ) : null}
            </div>

            <nav className="journey-strip" aria-label={ui.journey[locale]}>
              {active.map((location, index) => (
                <button
                  key={location.id}
                  type="button"
                  data-active={selectedId === location.id}
                  onClick={() => open(location)}
                >
                  <span className="journey-number">{index + 1}</span>
                  <span className="journey-copy">
                    <strong>{localized(location, "title", locale)}</strong>
                    <small>{localized(location, "subtitle", locale)}</small>
                  </span>
                  <span className="journey-thumb">
                    {location.stamp_image_display ? (
                      <img src={location.stamp_image_display} alt="" />
                    ) : (
                      <Stamp />
                    )}
                    {passport[location.id] && <Check />}
                  </span>
                </button>
              ))}
            </nav>
          </>
        )}
        <PrintCards cards={cards} ids={printer.printing} locale={locale} />
      </main>
      <Footer />
    </>
  );
}
