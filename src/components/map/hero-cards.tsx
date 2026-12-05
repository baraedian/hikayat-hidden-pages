import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Clock3, Printer, Sparkles, Star } from "lucide-react";
import { localized, rankNames, type Rank } from "@/lib/adventure-map";
import { direction, type Locale } from "@/lib/i18n";
import type { HeroCardData } from "@/lib/time-clock";
import { clockCopy, formatDate, yearLabel } from "./clock-copy";

function CardFront({ card, locale }: { card: HeroCardData; locale: Locale }) {
  const name =
    localized(card.location, "stamp_name", locale) || localized(card.location, "title", locale);
  return (
    <div className="hero-card-face hero-card-front">
      <div
        className="hero-card-art"
        data-kind={card.art && card.art === card.location.stamp_image_display ? "stamp" : "scene"}
      >
        {card.art ? (
          <img src={card.art} alt={name} />
        ) : (
          <Clock3 className="hero-card-art-fallback" aria-hidden />
        )}
        <span className="hero-card-year">{yearLabel(card.year, locale)}</span>
      </div>
      <div className="hero-card-body">
        <strong className="hero-card-name">{name}</strong>
        <span className="hero-card-place">{localized(card.location, "title", locale)}</span>
        <div className="hero-card-facts">
          <span className="hero-card-facts-title">
            <Sparkles aria-hidden />
            {clockCopy.discovered[locale]}
          </span>
          {card.facts.length ? (
            <ul>
              {card.facts.map((fact) => (
                <li key={fact.id}>
                  <b>{localized(fact, "title", locale)}</b> {localized(fact, "fact", locale)}
                </li>
              ))}
            </ul>
          ) : (
            <p>{clockCopy.noFacts[locale]}</p>
          )}
        </div>
        {card.earnedAt && (
          <span className="hero-card-date">
            {clockCopy.earned[locale]} {formatDate(card.earnedAt, locale)}
          </span>
        )}
      </div>
    </div>
  );
}

function CardBack({ locale }: { locale: Locale }) {
  return (
    <div className="hero-card-face hero-card-back" aria-hidden>
      <Clock3 />
      <span>{clockCopy.game[locale]}</span>
    </div>
  );
}

/** A won card; `reveal` plays the flip from its back to its front. */
export function HeroCard({
  card,
  locale,
  reveal = false,
  reduced = false,
}: {
  card: HeroCardData;
  locale: Locale;
  reveal?: boolean;
  reduced?: boolean;
}) {
  const [flipped, setFlipped] = useState(!reveal || reduced);
  useEffect(() => {
    if (!reveal || reduced) return;
    const timer = window.setTimeout(() => setFlipped(true), 120);
    return () => window.clearTimeout(timer);
  }, [reveal, reduced]);
  return (
    <article
      className="hero-card"
      data-flipped={flipped}
      dir={direction(locale)}
      aria-label={`${localized(card.location, "stamp_name", locale) || localized(card.location, "title", locale)} · ${yearLabel(card.year, locale)}`}
    >
      <div className="hero-card-inner">
        <CardFront card={card} locale={locale} />
        <CardBack locale={locale} />
      </div>
    </article>
  );
}

function MissingCard({ card, locale }: { card: HeroCardData; locale: Locale }) {
  return (
    <article className="hero-card hero-card-missing" dir={direction(locale)}>
      <div className="hero-card-silhouette">
        {card.art && <img src={card.art} alt="" />}
        <span className="hero-card-silhouette-mark" aria-hidden>
          ?
        </span>
        <span className="hero-card-year">{yearLabel(card.year, locale)}</span>
      </div>
      <strong>{localized(card.location, "title", locale)}</strong>
      <p>{clockCopy.missing[locale]}</p>
    </article>
  );
}

export function PrintCards({
  cards,
  ids,
  locale,
}: {
  cards: HeroCardData[];
  ids: string[] | null;
  locale: Locale;
}) {
  if (!ids || typeof document === "undefined") return null;
  return createPortal(
    <div className="hero-print-root">
      {cards
        .filter((card) => ids.includes(card.location.id) && card.earnedAt)
        .map((card) => (
          <div className="hero-print-page" key={card.location.id}>
            <p className="hero-print-title">{clockCopy.game[locale]}</p>
            <HeroCard card={card} locale={locale} />
          </div>
        ))}
    </div>,
    document.body,
  );
}

export function HeroAlbum({
  cards,
  locale,
  rank,
  onPrint,
}: {
  cards: HeroCardData[];
  locale: Locale;
  rank: Rank;
  onPrint: (ids: string[]) => void;
}) {
  const won = cards.filter((c) => c.earnedAt);
  return (
    <div className="hero-album">
      <div className="hero-album-top">
        <span className="rank-badge" data-rank={rank}>
          <Star aria-hidden />
          {rankNames[rank][locale]} · {won.length}/{cards.length}
        </span>
        {won.length > 1 && (
          <button
            type="button"
            className="hero-print-button"
            onClick={() => onPrint(won.map((c) => c.location.id))}
          >
            <Printer aria-hidden />
            {clockCopy.printAll[locale]}
          </button>
        )}
      </div>
      <ul className="hero-album-grid">
        {cards.map((card) => (
          <li
            key={card.location.id}
            style={{ "--tilt": `${(card.location.order_index % 3) - 1}deg` } as CSSProperties}
          >
            {card.earnedAt ? (
              <>
                <HeroCard card={card} locale={locale} />
                <button
                  type="button"
                  className="hero-print-button"
                  onClick={() => onPrint([card.location.id])}
                >
                  <Printer aria-hidden />
                  {clockCopy.print[locale]}
                </button>
              </>
            ) : (
              <MissingCard card={card} locale={locale} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
