import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Save, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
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
    slides: data.slides,
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [previews, setPreviews] = useState<Record<string, string>>({});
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
  async function uploadSlide(file: File | undefined, id: string) {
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
      const path = `slides/${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : file.type === "image/webp" ? "webp" : "png"}`;
      const { error } = await supabase.storage
        .from("story-media")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      change({
        ...settings,
        slides: settings.slides.map((x) => (x.id === id ? { ...x, path } : x)),
      });
      setPreviews((p) => ({ ...p, [id]: URL.createObjectURL(file) }));
    } catch {
      setMessage(t("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة."));
    } finally {
      setBusy(false);
    }
  }
  function moveSlide(i: number, d: number) {
    const next = [...settings.slides];
    const a = next[i];
    const b = next[i + d];
    if (!a || !b) return;
    next[i] = b;
    next[i + d] = a;
    change({ ...settings, slides: next });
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
          <h2 className="section-label">{t("شرائح الصفحة الرئيسية")}</h2>
          <Button
            variant="outline"
            onClick={() =>
              change({
                ...settings,
                slides: [
                  ...settings.slides,
                  {
                    id: crypto.randomUUID(),
                    path: "",
                    title: { ar: "", fr: "", en: "" },
                    text: { ar: "", fr: "", en: "" },
                  },
                ],
              })
            }
          >
            <Plus />
            {t("إضافة شريحة")}
          </Button>
        </div>
        {settings.slides.map((sl, i) => (
          <section key={sl.id} className="mb-8 p-4 rounded-xl border border-border space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <strong>
                {t("شريحة")} {i + 1}
              </strong>
              {(previews[sl.id] ?? data.slideUrls[sl.id]) && sl.path && (
                <img
                  src={previews[sl.id] ?? data.slideUrls[sl.id]}
                  alt=""
                  className="h-20 rounded-md object-contain"
                />
              )}
              <label className="form-field">
                {t("الصورة")}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => uploadSlide(e.target.files?.[0], sl.id)}
                />
              </label>
              <div className="ms-auto flex gap-1">
                <Button variant="ghost" size="icon" aria-label="Up" disabled={i === 0} onClick={() => moveSlide(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Down"
                  disabled={i === settings.slides.length - 1}
                  onClick={() => moveSlide(i, 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("حذف")}
                  onClick={() =>
                    change({ ...settings, slides: settings.slides.filter((x) => x.id !== sl.id) })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
            <div className="settings-grid">
              {languages.map((l) => (
                <div key={l} className="space-y-2">
                  <label className="form-field">
                    {t("العنوان")} · {languageNames[l]}
                    <input
                      dir={direction(l)}
                      value={sl.title[l]}
                      onChange={(e) =>
                        change({
                          ...settings,
                          slides: settings.slides.map((x) =>
                            x.id === sl.id ? { ...x, title: { ...x.title, [l]: e.target.value } } : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="form-field">
                    {t("النص")} · {languageNames[l]}
                    <textarea
                      dir={direction(l)}
                      rows={3}
                      value={sl.text[l]}
                      onChange={(e) =>
                        change({
                          ...settings,
                          slides: settings.slides.map((x) =>
                            x.id === sl.id ? { ...x, text: { ...x.text, [l]: e.target.value } } : x,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>
        ))}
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
