import { useEffect, useRef } from "react";
import { localized, type MapLocation } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";
import type { MapHero } from "@/lib/map-heroes";
import { clockCopy } from "./clock-copy";

/**
 * A text-only adventure selector with locked upcoming options.
 */
export function HeroPicker({
  heroes,
  soon,
  selected,
  locale,
  reduced,
  hint,
  onSelect,
}: {
  heroes: MapHero[];
  soon: MapLocation[];
  selected: string | null;
  locale: Locale;
  reduced: boolean;
  hint: string;
  onSelect: (id: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  // Keep the chosen chip in view (e.g. when it came from ?hero= or was remembered).
  useEffect(() => {
    const chip = rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const row = rowRef.current;
    if (!chip || !row) return;
    const chipBox = chip.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (chipBox.left >= rowBox.left && chipBox.right <= rowBox.right) return;
    // Scroll the row only (never the page).
    row.scrollBy({
      left: chipBox.left + chipBox.width / 2 - (rowBox.left + rowBox.width / 2),
      behavior: reduced ? "auto" : "smooth",
    });
  }, [selected, reduced]);

  return (
    <section className="hero-picker" aria-labelledby="hero-picker-label">
      <h2 id="hero-picker-label" className="sr-only">
        {clockCopy.chooseHero[locale]}
      </h2>
      <div ref={rowRef} className="hero-chips" role="group" aria-labelledby="hero-picker-label">
        {heroes.map((hero) => {
          const active = hero.id === selected;
          return (
            <button
              key={hero.id}
              type="button"
              className="hero-chip"
              aria-pressed={active}
              onClick={() => onSelect(hero.id)}
            >
              <span className="hero-chip-name">{hero.title}</span>
            </button>
          );
        })}
        {soon.map((location) => {
          const title = localized(location, "title", locale);
          return (
            <button
              key={location.id}
              type="button"
              className="hero-chip"
              data-soon
              aria-disabled="true"
              aria-label={`${title} · ${clockCopy.soon[locale]}`}
              onClick={(event) => event.preventDefault()}
            >
              <span className="hero-chip-name">{title}</span>
              <span className="hero-chip-soon">{clockCopy.soon[locale]}</span>
            </button>
          );
        })}
      </div>
      <p className="hero-picker-hint">{hint}</p>
    </section>
  );
}
