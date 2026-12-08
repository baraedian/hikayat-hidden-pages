import arabic from "@/assets/running-trio-arabic-adventure-logo.png.asset.json";
import french from "@/assets/idir-french-logo.png.asset.json";
import english from "@/assets/idir-english-logo.png.asset.json";
import { brands, languages, useLanguage } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/settings-query";
const assetUrl = (url: string) =>
  import.meta.env.DEV ? new URL(url, "https://idir.world").href : url;
const source = {
  ar: "/Firefly_RemoveBackground.png",
  fr: assetUrl(french.url),
  en: assetUrl(english.url),
};
// All three logos stay mounted so switching languages crossfades without a flash.
export function BrandLogo({ className = "" }: { className?: string }) {
  const { locale } = useLanguage();
  const { data } = useQuery(settingsQuery);
  return (
    <span
      className={`logo-stack ${className}`}
      role="img"
      aria-label={data?.logos[locale]?.alt || brands[locale]}
    >
      {languages.map((l) => (
        <img
          key={l}
          data-locale={l}
          data-active={l === locale}
          src={data?.urls[l] || source[l]}
          alt=""
          width={1536}
          height={1024}
        />
      ))}
    </span>
  );
}
