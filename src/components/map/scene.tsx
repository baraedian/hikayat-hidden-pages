import { useEffect, useState, type CSSProperties, type PointerEvent } from "react";
import { Check, MessageCircle, Sparkles, X } from "lucide-react";
import {
  foundInScene,
  localized,
  type MapLocation,
  type MapProgress,
  type Tr,
} from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";

const copy = {
  secrets: { ar: "أسرار مكتشفة", fr: "secrets découverts", en: "secrets found" },
  complete: {
    ar: "وجدت كل الأسرار! نجمة ذهبية إضافية لختمك.",
    fr: "Tous les secrets sont découverts ! Une étoile dorée bonus pour ton tampon.",
    en: "Every secret found! A bonus gold star for your stamp.",
  },
  close: { ar: "إغلاق", fr: "Fermer", en: "Close" },
  object: { ar: "سر في المكان", fr: "Secret du lieu", en: "Place secret" },
  character: { ar: "شخصية تتحدث", fr: "Personnage qui parle", en: "Talking character" },
  soon: {
    ar: "الرسم قادم قريباً",
    fr: "Illustration bientôt disponible",
    en: "Artwork coming soon",
  },
} satisfies Record<string, Tr>;

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function Scene({
  location,
  locale,
  progress,
  onDiscover,
  onComplete,
  onSound,
}: {
  location: MapLocation;
  locale: Locale;
  progress: MapProgress;
  onDiscover: (hotspotId: string) => void;
  onComplete: () => void;
  onSound: () => void;
}) {
  const reduced = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [celebrated, setCelebrated] = useState(false);
  const found = foundInScene(progress, location);
  const total = location.hotspots.length;
  const open = location.hotspots.find((h) => h.id === openId);

  function discover(id: string) {
    const wasComplete = progress[location.id]?.bonus ?? false;
    setOpenId(id);
    onDiscover(id);
    onSound();
    const willBeComplete =
      total > 0 &&
      location.hotspots.every(
        (h) => h.id === id || (progress[location.id]?.found ?? []).includes(h.id),
      );
    if (!wasComplete && willBeComplete) {
      setCelebrated(true);
      onComplete();
    }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    setParallax({
      x: ((event.clientX - box.left) / box.width - 0.5) * 1.2,
      y: ((event.clientY - box.top) / box.height - 0.5) * 1.2,
    });
  }

  return (
    <div className="scene-experience">
      <div className="secrets-count" aria-live="polite">
        <Sparkles aria-hidden />
        <strong>
          {found}/{total}
        </strong>{" "}
        {copy.secrets[locale]}
      </div>
      <div
        className="scene-visual"
        onPointerMove={move}
        onPointerLeave={() => setParallax({ x: 0, y: 0 })}
        style={
          { "--pointer-x": `${parallax.x}%`, "--pointer-y": `${parallax.y}%` } as CSSProperties
        }
      >
        <div className="scene-kenburns" key={location.id}>
          {location.scene_image_display ? (
            <img
              className="scene-art"
              src={location.scene_image_display}
              alt={localized(location, "title", locale)}
              loading="lazy"
            />
          ) : (
            <div className="scene-art map-blank" aria-hidden />
          )}
        </div>
        {!location.scene_image_display && (
          <div className="placeholder-banner">
            <span>{copy.soon[locale]}</span>
          </div>
        )}
        {!reduced && (
          <div className="golden-dust" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} style={{ "--i": i } as CSSProperties} />
            ))}
          </div>
        )}
        {location.hotspots.map((hotspot) => {
          const discovered = progress[location.id]?.found.includes(hotspot.id) ?? false;
          return (
            <button
              key={hotspot.id}
              type="button"
              className="scene-hotspot"
              data-kind={hotspot.kind}
              data-found={discovered}
              style={{ left: `${hotspot.x_percent}%`, top: `${hotspot.y_percent}%` }}
              aria-label={`${copy[hotspot.kind === "fact" ? "object" : "character"][locale]}: ${localized(hotspot, "title", locale)}`}
              aria-expanded={openId === hotspot.id}
              onClick={() => discover(hotspot.id)}
            >
              {openId === hotspot.id && (
                <span className="hotspot-ripple" key={`${openId}-${found}`} aria-hidden />
              )}
              <span className="hotspot-core" aria-hidden>
                {discovered ? (
                  <Check />
                ) : hotspot.kind === "character" ? (
                  <MessageCircle />
                ) : (
                  <Sparkles />
                )}
              </span>
            </button>
          );
        })}
        {open && (
          <div
            className={open.kind === "character" ? "speech-bubble" : "fact-bubble"}
            role="dialog"
            aria-label={localized(open, "title", locale)}
            style={{
              left: "50%",
              top: open.y_percent >= 55 ? "12px" : undefined,
              bottom: open.y_percent < 55 ? "12px" : undefined,
            }}
          >
            <button
              type="button"
              className="bubble-close"
              onClick={() => setOpenId(null)}
              aria-label={copy.close[locale]}
            >
              <X />
            </button>
            {open.kind === "character" ? (
              <>
                <strong>
                  {localized(open, "speaker_name", locale) || localized(open, "title", locale)}
                </strong>
                <p>{localized(open, "dialogue", locale)}</p>
              </>
            ) : (
              <>
                <strong>{localized(open, "title", locale)}</strong>
                <p>{localized(open, "fact", locale)}</p>
              </>
            )}
          </div>
        )}
        {celebrated && !reduced && (
          <div className="secret-sparkles" aria-hidden>
            {Array.from({ length: 18 }, (_, i) => (
              <span key={i} style={{ "--i": i } as CSSProperties}>
                <Sparkles />
              </span>
            ))}
          </div>
        )}
      </div>
      {(progress[location.id]?.bonus || celebrated) && (
        <p className="secret-complete" role="status">
          <Sparkles />
          {copy.complete[locale]}
        </p>
      )}
    </div>
  );
}
