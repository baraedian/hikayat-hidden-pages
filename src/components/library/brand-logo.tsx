import arabic from "@/assets/running-trio-arabic-adventure-logo.png.asset.json";
import french from "@/assets/idir-french-logo.png.asset.json";
import english from "@/assets/idir-english-logo.png.asset.json";
import { brands, useLanguage } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/settings-query";
export function BrandLogo({ className = "" }: { className?: string }) {
  const { locale } = useLanguage();
  const { data } = useQuery(settingsQuery);
  const source = { ar: arabic.url, fr: french.url, en: english.url };
  return (
    <img
      className={className}
      src={data?.urls[locale] || source[locale]}
      alt={data?.logos[locale]?.alt || brands[locale]}
      width={1536}
      height={1024}
    />
  );
}
