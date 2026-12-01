import { Link, useLocation } from "@tanstack/react-router";
import { languages, languageNames, rememberLanguage, useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
export function LanguageSelector({ unit, admin = false }: { unit?: string; admin?: boolean }) {
  const { locale, t } = useLanguage();
  const { pathname } = useLocation();
  const parts = pathname.split("/");
  const read = parts.includes("read");
  const id = (read ? parts[parts.indexOf("read") + 1] : parts[parts.indexOf("stories") + 1]) ?? "";
  return (
    <div className="language-selector" role="group" aria-label={t(admin ? "لغة الإدارة" : "اللغة")}>
      {languages.map((l) =>
        admin ? (
          <Button
            key={l}
            variant={l === locale ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={locale === l}
            onClick={() => rememberLanguage(l, true)}
          >
            {languageNames[l]}
          </Button>
        ) : (
          <Button key={l} asChild variant={l === locale ? "secondary" : "ghost"} size="sm">
            <Link
              to={
                read
                  ? "/$lang/read/$id"
                  : parts.includes("stories")
                    ? "/$lang/stories/$id"
                    : "/$lang"
              }
              params={{ lang: l, id }}
              search={read ? { ...(unit ? { unit } : {}), switched: true } : {}}
              onClick={() => rememberLanguage(l)}
              lang={l}
              aria-current={locale === l ? "true" : undefined}
            >
              {languageNames[l]}
            </Link>
          </Button>
        ),
      )}
    </div>
  );
}
