import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Save, Plus, Trash2 } from "lucide-react";
import { metadata } from "@/lib/library";
import { settingsQuery } from "@/lib/settings-query";
import { saveSettings, type Settings } from "@/lib/settings.functions";
import { useLanguage, languages, languageNames, direction } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Header, Footer } from "@/components/library/shell";
export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => metadata("إعدادات اللغات", "شعارات وفئات مكتبة مغامرات إيدير."),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: SettingsPage,
});
function SettingsPage() {
  const { t } = useLanguage();
  const { data } = useSuspenseQuery(settingsQuery);
  const [settings, setSettings] = useState<Settings>({
    logos: data.logos,
    categories: data.categories,
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const save = useServerFn(saveSettings);
  const query = useQueryClient();
  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm(t("هناك تغييرات غير محفوظة. هل تريد المغادرة؟")),
    enableBeforeUnload: dirty,
  });
  function change(next: Settings) {
    setSettings(next);
    setDirty(true);
    setMessage("");
  }
  async function upload(file: File | undefined, l: (typeof languages)[number]) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setMessage(t("اختر صورة بصيغة PNG أو JPEG أو WebP، لا تتجاوز ١٠ ميغابايت."));
      return;
    }
    setBusy(true);
    try {
      const path = `logos/${l}-${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : file.type === "image/webp" ? "webp" : "png"}`;
      const { error } = await supabase.storage
        .from("story-media")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      change({
        ...settings,
        logos: {
          ...settings.logos,
          [l]: { path, alt: settings.logos[l]?.alt || languageNames[l] },
        },
      });
    } catch {
      setMessage(t("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="site-width pb-12">
        <Button asChild variant="ghost">
          <Link to="/admin">{t("إدارة المكتبة")}</Link>
        </Button>
        <div className="flex justify-between flex-wrap gap-4 py-6">
          <h1 className="section-label">{t("الإعدادات")}</h1>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await save({ data: settings });
                setDirty(false);
                await query.invalidateQueries({ queryKey: ["site-settings"] });
                setMessage(t("تم حفظ الإعدادات."));
              } catch {
                setMessage(t("تعذّر حفظ الإعدادات."));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Save />
            {t("حفظ التغييرات")}
          </Button>
        </div>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        <h2 className="section-label py-5">{t("الشعارات")}</h2>
        <div className="settings-grid">
          {languages.map((l) => (
            <section key={l} className="space-y-4">
              <h3>{languageNames[l]}</h3>
              {data.urls[l] && (
                <img
                  className="brand-logo"
                  src={data.urls[l]}
                  alt={settings.logos[l]?.alt || languageNames[l]}
                />
              )}
              <label className="form-field">
                {t("الشعارات")}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => upload(e.target.files?.[0], l)}
                />
              </label>
              <label className="form-field">
                {t("وصف بديل للرسم")}
                <input
                  dir={direction(l)}
                  value={settings.logos[l]?.alt ?? ""}
                  onChange={(e) =>
                    change({
                      ...settings,
                      logos: {
                        ...settings.logos,
                        [l]: { path: settings.logos[l]?.path ?? "", alt: e.target.value },
                      },
                    })
                  }
                />
              </label>
              {settings.logos[l]?.path && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    change({
                      ...settings,
                      logos: { ...settings.logos, [l]: { path: "", alt: "" } },
                    })
                  }
                >
                  <Trash2 />
                  {t("حذف")}
                </Button>
              )}
            </section>
          ))}
        </div>
        <div className="flex justify-between gap-4 py-6 mt-8 border-t border-border">
          <h2 className="section-label">{t("الفئات")}</h2>
          <Button
            variant="outline"
            onClick={() =>
              change({
                ...settings,
                categories: [
                  ...settings.categories,
                  { id: crypto.randomUUID(), ar: "", fr: "", en: "" },
                ],
              })
            }
          >
            <Plus />
            {t("إضافة فئة")}
          </Button>
        </div>
        {settings.categories.map((c) => (
          <div key={c.id} className="settings-grid mb-6">
            {languages.map((l) => (
              <label className="form-field" key={l}>
                {t("اسم الفئة")} · {languageNames[l]}
                <input
                  dir={direction(l)}
                  value={c[l]}
                  onChange={(e) =>
                    change({
                      ...settings,
                      categories: settings.categories.map((x) =>
                        x.id === c.id ? { ...x, [l]: e.target.value } : x,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("حذف")}
              onClick={() =>
                change({
                  ...settings,
                  categories: settings.categories.filter((x) => x.id !== c.id),
                })
              }
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </main>
      <Footer />
    </>
  );
}
