import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Check, Clock3, Map as MapIcon, LockKeyhole, Stamp, Star } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage, type Locale } from "@/lib/i18n";
import { Header, Footer } from "@/components/library/shell";
import { adventureMapQuery } from "@/lib/map-queries";
import { localizedLibraryQuery } from "@/lib/story-queries";
import {
  groupByHero,
  mergeStories,
  pickHero,
  placesForHero,
  readHero,
  writeHero,
  settingsForHero,
} from "@/lib/map-heroes";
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
import { BigMap } from "./big-map";
import { useSound } from "./sound";
import { clockCopy, formatDate, yearLabel } from "./clock-copy";
import { TimeClockGame } from "./time-clock-game";
import { HeroAlbum, PrintCards } from "./hero-cards";
import { usePrintCards } from "./use-print-cards";
import { HeroPicker } from "./hero-picker";
import { findSecret, heroCards, parseYear } from "@/lib/time-clock";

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
  mapLoadError: {
    ar: "تعذّر تحديث الخريطة. حاول مرة أخرى.",
    fr: "Impossible de charger la carte. Réessaie.",
    en: "Could not refresh the map. Please try again.",
  },
  close: { ar: "إغلاق", fr: "Fermer", en: "Close" },
  pick: {
    ar: "اختر مكاناً على الخريطة لتبدأ المهمة",
    fr: "Choisis un lieu sur la carte pour commencer",
    en: "Pick a place on the map to start",
  },
  journey: { ar: "محطات الرحلة", fr: "Étapes du voyage", en: "Journey stops" },
  stop: { ar: "المحطة", fr: "Étape", en: "Stop" },
  region: { ar: "المنطقة", fr: "Région", en: "Region" },
  era: { ar: "الزمن", fr: "Époque", en: "Era" },
  yearEra: { ar: "م", fr: "ap. J.-C.", en: "CE" },
  didYouKnow: { ar: "هل تعلم؟", fr: "Le savais-tu ?", en: "Did you know?" },
  bonus: { ar: "نجمة الأسرار الذهبية", fr: "Étoile dorée des secrets", en: "Golden secrets star" },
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

export function AdventureMapPage() {
  const { locale, dir } = useLanguage();
  const { data, refetch } = useSuspenseQuery(adventureMapQuery);
  const { data: localStories } = useSuspenseQuery(localizedLibraryQuery(locale));
  const { data: arabicStories } = useSuspenseQuery(localizedLibraryQuery("ar"));
  const search = useSearch({ from: "/$lang/map" });
  const navigate = useNavigate({ from: "/$lang/map" });
  const groups = useMemo(
    () =>
      groupByHero(
        data.locations,
        mergeStories(localStories, locale === "ar" ? localStories : arabicStories),
        data.collections,
      ),
    [data.locations, data.collections, localStories, arabicStories, locale],
  );
  const [heroId, setHeroId] = useState<string | null>(() =>
    pickHero(groups.heroes, search.hero, null),
  );
  // After hydration: ?hero= first, then the hero chosen last time, then the most recent story.
  useEffect(() => {
    const id = pickHero(groups.heroes, search.hero, readHero());
    setHeroId((current) => (current === id ? current : id));
  }, [groups.heroes, search.hero]);
  const places = useMemo(
    () => placesForHero(data.locations, groups, heroId),
    [data.locations, groups, heroId],
  );
  const hero = groups.heroes.find((h) => h.id === heroId) ?? null;
  const mapSettings = settingsForHero(data.settings, data.collections, heroId);
  const [passport, setPassport] = useState<Passport>({});
  const [progress, setProgress] = useState<MapProgress>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"see" | "quiz" | "seal">("see");
  const [answer, setAnswer] = useState<{ id: string; ok: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  const [view, setView] = useState<"clock" | "map">("clock");
  const [mapLoadError, setMapLoadError] = useState(false);
  const reduced = useReducedMotion();
  const sound = useSound();
  // Every card (for printing), and the album tabs: one per hero, then the library.
  const allCards = useMemo(
    () => heroCards(data.locations, passport, progress),
    [data.locations, passport, progress],
  );
  const albumTabs = useMemo(() => {
    if (!groups.heroes.length) return [{ id: "all", title: "", cards: allCards }];
    const tabs = groups.heroes.map((h) => ({
      id: h.id,
      title: h.title,
      cards: heroCards(h.locations, passport, progress),
    }));
    const library = heroCards(groups.library, passport, progress);
    if (library.length)
      tabs.push({
        id: "library",
        title: localized(groups.library[0]!, "title", locale),
        cards: library,
      });
    return tabs;
  }, [groups, allCards, passport, progress, locale]);
  const [albumTab, setAlbumTab] = useState<string | null>(null);
  const shownTab =
    albumTabs.find((t) => t.id === albumTab) ??
    albumTabs.find((t) => t.id === heroId) ??
    albumTabs[0]!;
  const heroCardsNow = albumTabs.find((t) => t.id === heroId)?.cards ?? allCards;
  const printer = usePrintCards();
  useEffect(() => {
    setPassport(readPassport());
    setProgress(readMapProgress());
  }, []);
  const active = useMemo(
    () => places.filter((l) => l.status === "active").sort((a, b) => a.order_index - b.order_index),
    [places],
  );
  const selected = places.find((l) => l.id === selectedId) ?? null;
  const selectedSubtitle = selected ? localized(selected, "subtitle", locale) : "";
  const selectedYear = selected ? (selected.clock_year ?? parseYear(selectedSubtitle)) : null;
  const selectedStep = selected
    ? active.findIndex((location) => location.id === selected.id) + 1
    : 0;
  const selectedFact = selected
    ? selected.hotspots.find(
        (hotspot) =>
          hotspot.kind === "fact" &&
          (progress[selected.id]?.found ?? []).includes(hotspot.id) &&
          localized(hotspot, "fact", locale).trim(),
      )
    : null;
  // The counter shows the chosen hero's cards; the rank counts every card ever won.
  const count = heroCardsNow.filter((c) => c.earnedAt).length;
  const rank = explorerRank(allCards.filter((c) => c.earnedAt).length);
  const focus = useMemo(() => {
    const own = hero ? hero.locations : places;
    return {
      key: `${heroId ?? "all"}:${own.map((l) => `${l.x_percent},${l.y_percent}`).join(";")}`,
      points: own.map((l) => ({ x: l.x_percent, y: l.y_percent })),
    };
  }, [hero, heroId, places]);

  function chooseHero(id: string) {
    if (id === heroId) return;
    setHeroId(id);
    writeHero(id);
    // A new adventure starts fresh: no chosen place, no open panel.
    setSelectedId(null);
    setAnswer(null);
    setTab("see");
    sound.play("tick");
    void navigate({ search: { hero: id }, replace: true, resetScroll: false });
  }
  async function openMapView() {
    if (view === "map") return;
    const { error } = await refetch();
    if (error) {
      setMapLoadError(true);
      return;
    }
    setMapLoadError(false);
    setView("map");
  }
  const next = active.find((l) => !passport[l.id]);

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
        <h1 className="sr-only">{view === "clock" ? clockCopy.game[locale] : ui.title[locale]}</h1>
        <div className="map-top">
          <div className="map-toolbar">
            <div className="view-switch" role="group" aria-label={clockCopy.viewSwitch[locale]}>
              <button
                type="button"
                aria-pressed={view === "clock"}
                onClick={() => setView("clock")}
              >
                <Clock3 aria-hidden />
                {clockCopy.clockView[locale]}
              </button>
              <button
                type="button"
                aria-pressed={view === "map"}
                onClick={() => void openMapView()}
              >
                <MapIcon aria-hidden />
                {clockCopy.mapView[locale]}
              </button>
            </div>
            <div className="map-toolbar-end">
              <Sheet onOpenChange={(open) => open && setAlbumTab(null)}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    className="passport-button"
                    data-rank={rank}
                    aria-label={`${clockCopy.album[locale]} · ${count}/${heroCardsNow.length}`}
                  >
                    <Stamp aria-hidden />
                    <span className="passport-button-label" aria-hidden>
                      {clockCopy.album[locale]} ·{" "}
                    </span>
                    <span className="passport-button-count" aria-hidden>
                      {count}/{heroCardsNow.length}
                    </span>
                  </button>
                </SheetTrigger>
                <SheetContent
                  side={dir === "rtl" ? "left" : "right"}
                  dir={dir}
                  className="passport-sheet hero-album-sheet w-full sm:max-w-xl"
                >
                  <SheetTitle className="passport-heading">{clockCopy.album[locale]}</SheetTitle>
                  {albumTabs.length > 1 && (
                    <div
                      className="album-tabs"
                      role="tablist"
                      aria-label={clockCopy.albumTabs[locale]}
                    >
                      {albumTabs.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          id={`album-tab-${t.id}`}
                          aria-selected={t.id === shownTab.id}
                          aria-controls="album-panel"
                          tabIndex={t.id === shownTab.id ? 0 : -1}
                          onClick={() => setAlbumTab(t.id)}
                          onKeyDown={(event) => {
                            const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
                            if (!keys.includes(event.key)) return;
                            event.preventDefault();
                            const i = albumTabs.findIndex((x) => x.id === shownTab.id);
                            const forward = (event.key === "ArrowLeft") === (dir === "rtl");
                            const next =
                              event.key === "Home"
                                ? 0
                                : event.key === "End"
                                  ? albumTabs.length - 1
                                  : (i + (forward ? 1 : -1) + albumTabs.length) % albumTabs.length;
                            setAlbumTab(albumTabs[next]!.id);
                            const parent = event.currentTarget.parentElement;
                            window.requestAnimationFrame(() =>
                              parent
                                ?.querySelector<HTMLElement>(`#album-tab-${albumTabs[next]!.id}`)
                                ?.focus(),
                            );
                          }}
                        >
                          <span className="album-tab-name">{t.title}</span>
                          <small>
                            {t.cards.filter((c) => c.earnedAt).length}/{t.cards.length}
                          </small>
                        </button>
                      ))}
                    </div>
                  )}
                  <div
                    id="album-panel"
                    role={albumTabs.length > 1 ? "tabpanel" : undefined}
                    aria-labelledby={albumTabs.length > 1 ? `album-tab-${shownTab.id}` : undefined}
                  >
                    <HeroAlbum
                      cards={shownTab.cards}
                      locale={locale}
                      rank={rank}
                      onPrint={printer.print}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
        {mapLoadError && (
          <p className="error-message" role="alert">
            {ui.mapLoadError[locale]}
          </p>
        )}

        {groups.heroes.length === 0 && (
          <p className="map-intro">
            {view === "clock" ? clockCopy.intro[locale] : ui.intro[locale]}
          </p>
        )}
        {groups.heroes.length > 0 && (
          <HeroPicker
            heroes={groups.heroes}
            soon={groups.soon}
            selected={heroId}
            locale={locale}
            reduced={reduced}
            hint={
              view === "clock" ? clockCopy.heroHintClock[locale] : clockCopy.heroHintMap[locale]
            }
            onSelect={chooseHero}
          />
        )}

        {view === "clock" ? (
          <TimeClockGame
            key={heroId ?? "all"}
            locations={places}
            passport={passport}
            progress={progress}
            locale={locale}
            dir={dir}
            reduced={reduced}
            selectedStopId={selectedId}
            onFind={findInClock}
            onWin={winInClock}
            onSelectStop={(location) => {
              setSelectedId(location.id);
              setTab("see");
              setAnswer(null);
            }}
            onSound={sound.play}
          />
        ) : (
          <>
            <div className="map-layout">
              <div className="map-frame">
                <BigMap
                  imageKey={mapSettings.map_image_url}
                  imageUrl={mapSettings.map_image_display}
                  locations={places}
                  passport={passport}
                  selectedId={selectedId}
                  nextId={next?.id}
                  path={mapSettings.show_travel_path ? journeyPath(active) : ""}
                  locale={locale}
                  reduced={reduced}
                  focus={focus}
                  onSelect={open}
                  onOpenScene={open}
                />
              </div>
            </div>
            <Sheet
              open={!!selected}
              onOpenChange={(open) => {
                if (!open) setSelectedId(null);
              }}
            >
              {selected && (
                <SheetContent
                  side={dir === "rtl" ? "left" : "right"}
                  dir={dir}
                  className="map-location-sheet w-full sm:max-w-[460px]"
                  overlayClassName="map-location-overlay"
                  closeLabel={ui.close[locale]}
                >
                  <section
                    className="mission-panel location-card"
                    aria-label={localized(selected, "title", locale)}
                  >
                    <div className="mission-head">
                      <SheetTitle className="location-card-title">
                        {localized(selected, "title", locale)}
                      </SheetTitle>
                    </div>
                    <div className="location-card-meta">
                      <span className="location-step">
                        {ui.stop[locale]} {selectedStep}
                      </span>
                      {selectedYear !== null && (
                        <span className="location-year">
                          {ui.era[locale]} · {yearLabel(selectedYear, locale)} {ui.yearEra[locale]}
                        </span>
                      )}
                    </div>
                    {selectedSubtitle && (
                      <p className="location-region">
                        <strong>{ui.region[locale]}:</strong> {selectedSubtitle}
                      </p>
                    )}
                    {selectedFact && (
                      <aside className="location-fact">
                        <strong>{ui.didYouKnow[locale]}</strong>
                        <p>{localized(selectedFact, "fact", locale)}</p>
                      </aside>
                    )}
                    {selected.story_id && (
                      <Link
                        to="/$lang/stories/$id"
                        params={{ lang: locale, id: selected.story_id }}
                        className="map-read location-story-link"
                      >
                        <BookOpen />
                        {ui.read[locale]}
                      </Link>
                    )}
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
                                answer?.id === option.id
                                  ? answer.ok
                                    ? "right"
                                    : "wrong"
                                  : undefined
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
                      </div>
                    )}
                  </section>
                </SheetContent>
              )}
            </Sheet>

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
        <PrintCards cards={allCards} ids={printer.printing} locale={locale} />
      </main>
      <Footer />
    </>
  );
}
