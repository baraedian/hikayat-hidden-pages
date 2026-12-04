import { Link, useLocation } from "@tanstack/react-router";
import { languages, languageNames, rememberLanguage, useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
export function LanguageSelector({ unit, admin = false }: { unit?: string; admin?: boolean }) {
  const { locale, t } = useLanguage();
  const { pathname } = useLocation();
  const parts = pathname.split("/");
  const read = parts.includes("read");
  const id = (read ? parts[parts.indexOf("read") + 1] : parts[parts.indexOf("stories") + 1]) ?? "";
  if (admin)
    return (
      <div className="language-selector" role="group" aria-label={t("لغة الإدارة")}>
        {languages.map((l) => (
          <Button
            key={l}
            variant={l === locale ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={locale === l}
            onClick={() => rememberLanguage(l, true)}
          >
            {languageNames[l]}
          </Button>
        ))}
      </div>
    );
  return (
    <nav
      className="language-selector lang-segment"
      dir="ltr"
      aria-label={t("اللغة")}
      style={{ ["--lang-index" as string]: languages.indexOf(locale) }}
    >
      <span className="lang-pill" aria-hidden="true" />
      {languages.map((l) => (
        <Link
          key={l}
          className="lang-option"
          to={
            read
              ? "/$lang/read/$id"
              : parts.includes("stories")
                ? "/$lang/stories/$id"
                : parts[2] === "map"
                  ? "/$lang/map"
                  : "/$lang"
          }
          params={{ lang: l, id }}
          search={read ? { ...(unit ? { unit } : {}), switched: true } : {}}
          resetScroll={false}
          onClick={() => rememberLanguage(l)}
          lang={l}
          dir={l === "ar" ? "rtl" : "ltr"}
          data-selected={locale === l}
          aria-current={locale === l ? "true" : undefined}
          activeProps={{}}
        >
          {languageNames[l]}
        </Link>
      ))}
    </nav>
  );
}
