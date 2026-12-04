import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Volume2, VolumeX, X, BookOpen, Stamp } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage, type Locale } from "@/lib/i18n";
import { Header, Footer } from "@/components/library/shell";
import {
  cities,
  comingSoon,
  explorerRank,
  rankNames,
  readPassport,
  stampCity,
  type MapCity,
  type Passport,
  type Tr,
} from "@/lib/adventure-map";

const ui = {
  title: { ar: "خريطة المغامرات", fr: "Carte d’aventure", en: "Adventure Map" },
  intro: {
    ar: "اضغط على مكان في الخريطة، اكتشف أسراره، وأجب عن التحدي لتربح ختماً في جوازك الزمني!",
    fr: "Touche un lieu sur la carte, découvre ses secrets et relève le défi pour gagner un tampon !",
    en: "Tap a place on the map, discover its secrets and solve the challenge to earn a passport stamp!",
  },
  passport: { ar: "جوازي الزمني", fr: "Mon passeport du temps", en: "My Time Passport" },
  stamps: { ar: "أختام", fr: "tampons", en: "Stamps" },
  see: { ar: "👁️ شاهد المكان", fr: "👁️ Visualiser", en: "👁️ Visualise" },
  quiz: { ar: "🧭 تحدي المهمة", fr: "🧭 Défi", en: "🧭 Mission Quiz" },
  seal: { ar: "🏅 الختم والقصة", fr: "🏅 Tampon & histoire", en: "🏅 Stamp & Story" },
  tapHot: {
    ar: "اضغط على النقاط المضيئة لتكتشف أسرار المكان",
    fr: "Touche les points lumineux pour découvrir les secrets",
    en: "Tap the glowing spots to discover secrets",
  },
  right: {
    ar: "أحسنت! حصلت على الختم 🎉",
    fr: "Bravo ! Tu as gagné le tampon 🎉",
    en: "Well done! You earned the stamp 🎉",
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
} satisfies Record<string, Tr>;

function useSound() {
  const [muted, setMuted] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    try {
      setMuted(localStorage.getItem("idir:map-muted") === "1");
    } catch {
      /* */
    }
  }, []);
  const toggle = () =>
    setMuted((m) => {
      try {
        localStorage.setItem("idir:map-muted", m ? "0" : "1");
      } catch {
        /* */
      }
      return !m;
    });
  const play = (kind: "tick" | "chime") => {
    if (muted) return;
    try {
      ctx.current ??= new AudioContext();
      const c = ctx.current;
      const notes = kind === "tick" ? [1800, 1400] : [880, 1320, 1760];
      notes.forEach((f, i) => {
        const o = c.createOscillator();
        const g = c.createGain();
        const t = c.currentTime + i * (kind === "tick" ? 0.12 : 0.1);
        o.type = kind === "tick" ? "square" : "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(kind === "tick" ? 0.05 : 0.12, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "tick" ? 0.05 : 0.4));
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + 0.45);
      });
    } catch {
      /* audio unavailable */
    }
  };
  return { muted, toggle, play };
}

const fmt = (iso: string, l: Locale) =>
  new Date(iso).toLocaleDateString(l === "ar" ? "ar-MA" : l === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function Seal({
  city,
  locale,
  date,
}: {
  city: MapCity;
  locale: Locale;
  date?: string | undefined;
}) {
  return (
    <div className="map-seal" data-earned={!!date}>
      <span className="map-seal-icon" aria-hidden>
        {city.icon}
      </span>
      <span className="map-seal-name">{city.stamp[locale]}</span>
      {date && <span className="map-seal-date">{fmt(date, locale)}</span>}
    </div>
  );
}

export function AdventureMapPage() {
  const { locale, dir } = useLanguage();
  const [passport, setPassport] = useState<Passport>({});
  const [selected, setSelected] = useState<MapCity | null>(null);
  const [tab, setTab] = useState<"see" | "quiz" | "seal">("see");
  const [fact, setFact] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ id: string; ok: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  const sound = useSound();
  useEffect(() => setPassport(readPassport()), []);
  const count = Object.keys(passport).length;
  const rank = explorerRank(count);
  const open = (c: MapCity) => {
    setSelected(c);
    setTab("see");
    setFact(null);
    setAnswer(null);
    sound.play("tick");
  };
  const choose = (c: MapCity, id: string, ok: boolean) => {
    setAnswer({ id, ok });
    if (ok) {
      setPassport((p) => stampCity(p, c.id));
      setBurst((b) => b + 1);
      sound.play("chime");
    }
  };
  const Z = 1.8;
  const clamp = (v: number, min: number) => Math.min(0, Math.max(min, v));
  const tx = selected ? clamp(500 - selected.x * Z, 1000 - 1000 * Z) : 0;
  const ty = selected ? clamp(300 - selected.y * Z, 600 - 600 * Z) : 0;
  const zoom = selected ? `translate(${tx}px, ${ty}px) scale(${Z})` : "none";
  const pinZoom = selected ? `translate(${tx / 10}%, ${ty / 6}%) scale(${Z})` : "none";

  return (
    <>
      <Header />
      <main className="site-width adventure-map" dir={dir}>
        <div className="map-top">
          <div>
            <h1 className="map-title">{ui.title[locale]}</h1>
            <p className="map-intro">{ui.intro[locale]}</p>
          </div>
          <div className="map-top-actions">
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
                  <Stamp className="size-5" />
                  <span>
                    {ui.passport[locale]} • {count}/{cities.length} {ui.stamps[locale]}
                  </span>
                  <span className="rank-badge" data-rank={rank}>
                    {rankNames[rank][locale]}
                  </span>
                </button>
              </SheetTrigger>
              <SheetContent
                side={dir === "rtl" ? "left" : "right"}
                dir={dir}
                className="passport-sheet"
              >
                <SheetTitle className="passport-heading">{ui.passport[locale]}</SheetTitle>
                <span className="rank-badge" data-rank={rank}>
                  {rankNames[rank][locale]} · {count}/{cities.length}
                </span>
                <div className="passport-pages">
                  {cities.map((c) => (
                    <article key={c.id} className="passport-page" data-done={!!passport[c.id]}>
                      <h3>{c.name[locale]}</h3>
                      <p className="passport-era">{c.era[locale]}</p>
                      <Seal city={c} locale={locale} date={passport[c.id]} />
                      {!passport[c.id] && <p className="passport-hint">{ui.visit[locale]}</p>}
                    </article>
                  ))}
                  {comingSoon.map((c) => (
                    <article key={c.id} className="passport-page passport-soon">
                      <h3>{c.name[locale]}</h3>
                      <div className="soon-cloud">☁️ {ui.soon[locale]} ☁️</div>
                    </article>
                  ))}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        <div className="map-layout">
          <div className="map-canvas" dir="ltr">
            <svg viewBox="0 0 1000 600" role="img" aria-label={ui.title[locale]}>
              <defs>
                <pattern id="waves" width="40" height="20" patternUnits="userSpaceOnUse">
                  <path d="M0 10 q10 -8 20 0 t20 0" fill="none" className="map-wave" />
                </pattern>
              </defs>
              <g className="map-zoom" style={{ transform: zoom }}>
                <rect width="1000" height="600" className="map-sea" />
                <rect width="1000" height="600" fill="url(#waves)" />
                {/* Iberia */}
                <path
                  className="map-land"
                  d="M130 40 L300 30 L320 90 L250 115 L160 110 L120 80 Z"
                />
                {/* North Africa */}
                <path
                  className="map-land"
                  d="M140 140 L220 125 L330 150 L470 175 L560 190 L640 200 L660 260 L700 340 L640 360 L560 330 L420 340 L300 330 L180 320 L110 300 L95 240 Z"
                />
                {/* East Africa */}
                <path
                  className="map-land"
                  d="M640 360 L700 340 L760 400 L720 470 L680 560 L620 600 L560 600 L580 480 Z"
                />
                {/* Madagascar */}
                <path className="map-land" d="M760 470 L785 455 L795 520 L770 570 L752 540 Z" />
                {/* Réunion */}
                <circle className="map-land" cx="840" cy="520" r="9" />
                <path
                  className="map-mountains"
                  d="M210 175 l12 -18 l12 18 M232 170 l10 -15 l10 15 M260 160 l10 -14 l10 14"
                />
                <path
                  className="map-path"
                  d="M205 205 Q230 170 255 150 Q450 120 585 235 Q760 300 840 520"
                />
                <g className="map-compass" transform="translate(920 90)">
                  <circle r="38" />
                  <path d="M0 -34 L8 0 L0 34 L-8 0 Z" />
                  <text y="-42" textAnchor="middle">
                    N
                  </text>
                </g>
                {comingSoon.map((c) => (
                  <g key={c.id} className="map-soon" transform={`translate(${c.x} ${c.y})`}>
                    <text textAnchor="middle" fontSize="22">
                      ☁️
                    </text>
                    <text y="16" textAnchor="middle" className="map-soon-label">
                      {c.name[locale]}
                    </text>
                  </g>
                ))}
              </g>
            </svg>
            <div
              className="map-pins"
              style={{ transform: pinZoom, ["--pin-scale" as string]: selected ? 1 / Z : 1 }}
            >
              {cities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="map-pin"
                  data-done={!!passport[c.id]}
                  data-active={selected?.id === c.id}
                  style={{ left: `${c.x / 10}%`, top: `${c.y / 6}%` }}
                  onClick={() => open(c)}
                  aria-label={c.name[locale]}
                >
                  <span aria-hidden>{passport[c.id] ? "🏅" : c.icon}</span>
                </button>
              ))}
            </div>
          </div>

          {selected ? (
            <section className="mission-panel" aria-label={selected.name[locale]}>
              <div className="mission-head">
                <div>
                  <h2>{selected.name[locale]}</h2>
                  <p className="passport-era">{selected.era[locale]}</p>
                </div>
                <button
                  type="button"
                  className="map-sound"
                  onClick={() => setSelected(null)}
                  aria-label={ui.close[locale]}
                >
                  <X />
                </button>
              </div>
              <div className="mission-tabs" role="tablist">
                {(["see", "quiz", "seal"] as const).map((k) => (
                  <button
                    key={k}
                    role="tab"
                    type="button"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                  >
                    {ui[k][locale]}
                  </button>
                ))}
              </div>
              {tab === "see" && (
                <div>
                  <p className="map-hint">{ui.tapHot[locale]}</p>
                  <div
                    className="scene-card"
                    style={{
                      background: `linear-gradient(${selected.scene.sky} 60%, ${selected.scene.ground} 60%)`,
                    }}
                  >
                    <span className="scene-emoji" aria-hidden>
                      {selected.scene.emoji}
                    </span>
                    {selected.hotspots.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="scene-hotspot"
                        style={{ left: `${h.x}%`, top: `${h.y}%` }}
                        aria-label={h.title[locale]}
                        onClick={() => {
                          setFact(h.id);
                          sound.play("tick");
                        }}
                      >
                        <span aria-hidden>{h.icon}</span>
                      </button>
                    ))}
                  </div>
                  {selected.hotspots
                    .filter((h) => h.id === fact)
                    .map((h) => (
                      <div key={h.id} className="fact-bubble" role="status">
                        <strong>
                          {h.icon} {h.title[locale]}
                        </strong>
                        <p>{h.fact[locale]}</p>
                      </div>
                    ))}
                </div>
              )}
              {tab === "quiz" && (
                <div className="quiz">
                  <p className="quiz-question">{selected.question[locale]}</p>
                  <div className="quiz-options">
                    {selected.options.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        className="quiz-option"
                        data-state={
                          answer?.id === o.id ? (answer.ok ? "right" : "wrong") : undefined
                        }
                        onClick={() => choose(selected, o.id, !!o.correct)}
                      >
                        <span className="quiz-icon" aria-hidden>
                          {o.icon}
                        </span>
                        {o.label[locale]}
                      </button>
                    ))}
                  </div>
                  {answer && (
                    <p className="quiz-feedback" role="status" data-ok={answer.ok}>
                      {answer.ok ? ui.right[locale] : ui.wrong[locale]}
                    </p>
                  )}
                  {burst > 0 && answer?.ok && (
                    <div className="confetti" key={burst} aria-hidden>
                      {Array.from({ length: 24 }, (_, i) => (
                        <span key={i} style={{ ["--i" as string]: i }} />
                      ))}
                    </div>
                  )}
                </div>
              )}
              {tab === "seal" && (
                <div className="seal-tab">
                  <Seal city={selected} locale={locale} date={passport[selected.id]} />
                  {passport[selected.id] ? (
                    <p>
                      {ui.earned[locale]} {fmt(passport[selected.id] ?? "", locale)}
                    </p>
                  ) : (
                    <p className="passport-hint">{ui.locked[locale]}</p>
                  )}
                  <Link
                    to="/$lang/stories/$id"
                    params={{ lang: locale, id: selected.storyId }}
                    className="map-read"
                  >
                    <BookOpen className="size-5" /> {ui.read[locale]}
                  </Link>
                </div>
              )}
            </section>
          ) : (
            <aside className="mission-empty">
              <span aria-hidden>🧭</span>
              <p>{ui.pick[locale]}</p>
            </aside>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
