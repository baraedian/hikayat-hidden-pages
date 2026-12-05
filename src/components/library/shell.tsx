import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { brands, languageNames, useLanguage, type Locale } from "@/lib/i18n";
import { BrandLogo } from "./brand-logo";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSelector } from "./language-selector";
export function Header() {
  const { locale, t, dir } = useLanguage();
  const { pathname } = useLocation();
  const admin = pathname.startsWith("/admin");
  const links = (
    <>
      <Link
        to="/$lang"
        params={{ lang: locale }}
        className="nav-link"
        activeOptions={{ exact: true }}
        activeProps={{ className: "active" }}
        dir={dir}
      >
        {t("المكتبة")}
      </Link>
      <Link
        to="/$lang/map"
        params={{ lang: locale }}
        className="nav-link"
        activeProps={{ className: "active" }}
        dir={dir}
      >
        {t("خريطة المغامرات")}
      </Link>
      <a href="https://shop.idir.world" className="nav-link" dir={dir}>
        {t("المتجر")}
      </a>
    </>
  );
  return (
    <>
      <header className="site-width site-header" dir="ltr">
        <nav className="header-side header-start" aria-label={t("التنقل الرئيسي")}>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="menu-button"
                aria-label={t("فتح القائمة")}
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" dir="ltr">
              <SheetTitle dir={dir}>{t("القائمة")}</SheetTitle>
              <div className="mobile-menu-nav">
                {links}
                <LanguageSelector admin={admin} />
              </div>
            </SheetContent>
          </Sheet>
          {links}
        </nav>
        <Link to="/$lang" params={{ lang: locale }} className="brand" aria-label={brands[locale]}>
          <BrandLogo className="brand-logo" />
        </Link>
        <div className="header-side header-end">
          <LanguageSelector admin={admin} />
          <ThemeToggle />
        </div>
      </header>
      <nav className="site-width mobile-site-nav" dir="ltr" aria-label={t("التنقل الرئيسي")}>
        {links}
      </nav>
    </>
  );
}
export function Footer() {
  const { locale, t } = useLanguage();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: allowed } = await supabase.rpc("has_role", {
        _user_id: data.user.id,
        _role: "admin",
      });
      if (active) setAdmin(!!allowed);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <footer className="site-width site-footer">
      <div className="flex items-center gap-4">
        <BrandLogo className="footer-logo" />
        <span>
          {brands[locale]} · {t("حكايات أصلية من المغرب")}
        </span>
      </div>
      <div className="flex items-center gap-5">
        <a href="https://shop.idir.world" className="nav-link">
          {t("المتجر")}
        </a>
        {admin && (
          <Link to="/admin" className="nav-link">
            {t("إدارة المكتبة")}
          </Link>
        )}
      </div>
    </footer>
  );
}
export function LoadingState() {
  const { t } = useLanguage();
  return (
    <div role="status" className="empty-library">
      <BookOpen className="size-8 animate-pulse text-link" />
      <p>{t("جارٍ تحميل الحكايات…")}</p>
    </div>
  );
}
export function Unavailable({
  id,
  available = [],
  read = false,
  unit,
}: {
  id?: string;
  available?: Locale[];
  read?: boolean;
  unit?: string | undefined;
}) {
  const { locale, t } = useLanguage();
  return (
    <main className="site-width empty-library">
      <h1 className="section-label">{t("هذه الحكاية غير متاحة")}</h1>
      <p>{t("هذه الترجمة غير متاحة بعد.")}</p>
      {id && available.length > 0 && (
        <>
          <p>{t("اقرأ بلغة أخرى")}</p>
          <div className="flex gap-3 flex-wrap">
            {available.map((l) => (
              <Button key={l} asChild variant="secondary">
                <Link
                  to={read ? "/$lang/read/$id" : "/$lang/stories/$id"}
                  params={{ lang: l, id }}
                  search={read ? { ...(unit ? { unit } : {}), switched: true } : {}}
                >
                  {languageNames[l]}
                </Link>
              </Button>
            ))}
          </div>
        </>
      )}
      <Button asChild variant="outline">
        <Link to="/$lang" params={{ lang: locale }}>
          {t("العودة إلى المكتبة")}
        </Link>
      </Button>
    </main>
  );
}
