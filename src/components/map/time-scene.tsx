import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  LockKeyhole,
  MessageCircle,
  Sparkles,
  X,
} from "lucide-react";
import { localized, type MapLocation, type MapProgress } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import {
  dialogueLines,
  foundSecrets,
  heroHotspots,
  missionUnlocked,
  secretHotspots,
  type HeroCardData,
} from "@/lib/time-clock";
import { clockCopy, yearLabel } from "./clock-copy";
import { HeroCard } from "./hero-cards";
import type { SoundKind } from "./sound";

const CONFETTI_COLORS = ["#e4572e", "#29a19c", "#f3a712", "#6a4c93", "#3a86ff", "#ff6fae"];

export function TimeScene({
  location,
  year,
  card,
  locale,
  dir,
  progress,
  reduced,
  onFind,
  onWin,
  onBack,
  onSound,
}: {
  location: MapLocation;
  year: number | null;
  card: HeroCardData;
  locale: Locale;
  dir: string;
  progress: MapProgress;
  reduced: boolean;
  onFind: (hotspotId: string) => void;
  onWin: () => void;
  onBack: () => void;
  onSound: (kind: SoundKind) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [secretId, setSecretId] = useState<string | null>(null);
  const [hero, setHero] = useState<{ id: string; line: number } | null>(null);
  const [answer, setAnswer] = useState<{ id: string; ok: boolean } | null>(null);
  const [wonNow, setWonNow] = useState(false);
  const secrets = secretHotspots(location);
  const heroes = heroHotspots(location);
  const found = foundSecrets(progress, location);
  const foundIds = new Set(found.map((h) => h.id));
  const unlocked = missionUnlocked(progress, location);
  const earned = !!card.earnedAt;
  const title = localized(location, "title", locale);
  const openSecret = secrets.find((h) => h.id === secretId);
  const openHero = heroes.find((h) => h.id === hero?.id);
  const lines = openHero ? dialogueLines(localized(openHero, "dialogue", locale)) : [];
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;
  const NextIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  function tapSecret(id: string) {
    setHero(null);
    setSecretId(id);
    if (!foundIds.has(id)) {
      onSound("chime");
      onFind(id);
    } else onSound("tick");
  }
  function tapHero(id: string) {
    setSecretId(null);
    setHero({ id, line: 0 });
    onSound("tock");
  }
  function choose(id: string, ok: boolean) {
    setAnswer({ id, ok });
    if (ok) {
      onSound("magic");
      if (!earned) {
        setWonNow(true);
        onWin();
      }
    } else onSound("tock");
  }

  return (
    <section className="time-scene" aria-labelledby="time-scene-title">
      <div className="time-scene-head">
        <button type="button" className="clock-back" onClick={onBack}>
          <BackIcon aria-hidden />
          {clockCopy.back[locale]}
        </button>
        <div className="time-scene-title">
          <span className="time-scene-year">{yearLabel(year, locale)}</span>
          <h2 id="time-scene-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {localized(location, "subtitle", locale) && (
            <p className="passport-era">{localized(location, "subtitle", locale)}</p>
          )}
        </div>
      </div>

      {secrets.length > 0 && (
        <div className="secrets-meter" aria-live="polite">
          <Sparkles aria-hidden />
          <strong>
            {clockCopy.findSecrets[locale]} {found.length}/{secrets.length}
          </strong>
          <span className="secrets-dots" aria-hidden>
            {secrets.map((s) => (
              <span key={s.id} data-found={foundIds.has(s.id)} />
            ))}
          </span>
        </div>
      )}
      <p className="map-hint">{clockCopy.searchHint[locale]}</p>

      <div className="time-scene-visual" dir="ltr">
        {location.scene_image_display ? (
          <img className="time-scene-art" src={location.scene_image_display} alt={title} />
        ) : (
          <div className="time-scene-parchment">
            <Clock3 aria-hidden />
            <strong>{title}</strong>
            <span>{yearLabel(year, locale)}</span>
            <small>{clockCopy.sceneSoon[locale]}</small>
          </div>
        )}
        {secrets.map((secret, i) => {
          const isFound = foundIds.has(secret.id);
          return (
            <button
              key={secret.id}
              type="button"
              className="hidden-secret"
              data-found={isFound}
              data-open={secretId === secret.id}
              style={
                {
                  left: `${secret.x_percent}%`,
                  top: `${secret.y_percent}%`,
                  "--d": (i % 5) * 0.55,
                } as CSSProperties
              }
              aria-label={
                isFound
                  ? `${clockCopy.foundSecret[locale]} ${localized(secret, "title", locale)}`
                  : clockCopy.secret[locale]
              }
              onClick={() => tapSecret(secret.id)}
            >
              <span className="hidden-secret-glint" aria-hidden>
                {isFound ? <Check /> : null}
              </span>
            </button>
          );
        })}
        {heroes.map((h) => (
          <button
            key={h.id}
            type="button"
            className="talking-hero"
            data-open={hero?.id === h.id}
            style={{ left: `${h.x_percent}%`, top: `${h.y_percent}%` }}
            aria-label={`${clockCopy.hero[locale]}: ${localized(h, "speaker_name", locale) || localized(h, "title", locale)}`}
            onClick={() => tapHero(h.id)}
          >
            <MessageCircle aria-hidden />
          </button>
        ))}
      </div>

      <div className="scene-reveal" aria-live="polite">
        {openSecret && (
          <div className="secret-card" key={openSecret.id}>
            <button
              type="button"
              className="bubble-close"
              onClick={() => setSecretId(null)}
              aria-label={clockCopy.close[locale]}
            >
              <X />
            </button>
            <span className="secret-card-label">
              <Sparkles aria-hidden />
              {clockCopy.foundSecret[locale]}
            </span>
            <strong>{localized(openSecret, "title", locale)}</strong>
            <p>{localized(openSecret, "fact", locale)}</p>
          </div>
        )}
        {openHero && hero && (
          <div className="comic-bubble" key={openHero.id}>
            <button
              type="button"
              className="bubble-close"
              onClick={() => setHero(null)}
              aria-label={clockCopy.close[locale]}
            >
              <X />
            </button>
            <strong className="comic-speaker">
              {localized(openHero, "speaker_name", locale) || localized(openHero, "title", locale)}
            </strong>
            {lines.slice(0, hero.line + 1).map((line, i) => (
              <p key={i} className="comic-line" data-new={i === hero.line}>
                {line}
              </p>
            ))}
            {hero.line < lines.length - 1 ? (
              <button
                type="button"
                className="comic-next"
                onClick={() => {
                  setHero({ id: hero.id, line: hero.line + 1 });
                  onSound("tick");
                }}
              >
                {clockCopy.next[locale]}
                <NextIcon aria-hidden />
              </button>
            ) : (
              <button type="button" className="comic-next" onClick={() => setHero(null)}>
                {clockCopy.close[locale]}
              </button>
            )}
          </div>
        )}
      </div>

      <section className="mission" data-unlocked={unlocked} aria-labelledby="mission-title">
        <h3 id="mission-title">
          {unlocked ? <Sparkles aria-hidden /> : <LockKeyhole aria-hidden />}
          {clockCopy.mission[locale]}
        </h3>
        {!unlocked ? (
          <p className="mission-locked">{clockCopy.missionLocked[locale]}</p>
        ) : (
          <>
            {secrets.length > 0 && !earned && (
              <p className="mission-open">{clockCopy.missionOpen[locale]}</p>
            )}
            {location.quiz_options.length > 0 && (
              <>
                <p className="mission-question">{localized(location, "quiz_question", locale)}</p>
                <div className="mission-options">
                  {location.quiz_options.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="mission-option"
                      data-state={
                        answer?.id === option.id ? (answer.ok ? "right" : "wrong") : undefined
                      }
                      onClick={() => choose(option.id, option.is_correct)}
                    >
                      {option[`text_${locale}`] || option.text_ar}
                      {answer?.id === option.id && answer.ok && <Check aria-hidden />}
                    </button>
                  ))}
                </div>
              </>
            )}
            {location.quiz_options.length === 0 && !earned && (
              <button type="button" className="clock-travel" onClick={() => choose("done", true)}>
                <Sparkles aria-hidden />
                {clockCopy.mission[locale]}
              </button>
            )}
            {answer && (
              <p className="mission-feedback" role="status" data-ok={answer.ok}>
                {answer.ok ? clockCopy.right[locale] : clockCopy.wrong[locale]}
              </p>
            )}
            {earned && !wonNow && !answer?.ok && (
              <p className="mission-open">{clockCopy.missionDone[locale]}</p>
            )}
            {earned && (
              <div className="mission-card">
                <HeroCard card={card} locale={locale} reveal={wonNow} reduced={reduced} />
              </div>
            )}
            {answer?.ok && !reduced && (
              <div className="kid-confetti" key={answer.id} aria-hidden>
                {Array.from({ length: 36 }, (_, i) => (
                  <span
                    key={i}
                    style={
                      {
                        "--i": i,
                        "--c": CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <div className="time-scene-actions">
        <button type="button" className="clock-back" onClick={onBack}>
          <Clock3 aria-hidden />
          {clockCopy.back[locale]}
        </button>
        {location.story_id && (
          <Link
            to="/$lang/read/$id"
            params={{ lang: locale, id: location.story_id }}
            className="map-read"
          >
            <BookOpen aria-hidden />
            {clockCopy.read[locale]}
          </Link>
        )}
      </div>
    </section>
  );
}
