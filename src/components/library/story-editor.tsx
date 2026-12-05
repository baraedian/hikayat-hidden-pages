import { useState } from "react";
import { Link, useRouter, useBlocker } from "@tanstack/react-router";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, Eye, Plus, ArrowUp, ArrowDown, Trash2, Send, Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { storySchema, hasStoryContent, type Story, type Edition, type Unit } from "@/lib/library";
import { editionsFor, editionCanPublish, editionStory } from "@/lib/editions";
import { languages, languageNames, useLanguage, direction, type Locale } from "@/lib/i18n";
import { saveStory } from "@/lib/stories.functions";
import { isNarrationFile } from "@/lib/narration";
import { NarrationPlayer } from "./narration-player";
import { settingsQuery } from "@/lib/settings-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
export function StoryEditor({ initial }: { initial: Story }) {
  const { t } = useLanguage();
  const [story, setStory] = useState(initial);
  const [editions, setEditions] = useState(() => editionsFor(initial));
  const [content, setContent] = useState<Locale>("ar");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const save = useServerFn(saveStory);
  const query = useQueryClient();
  const router = useRouter();
  const { data: settings } = useQuery(settingsQuery);
  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm(t("هناك تغييرات غير محفوظة. هل تريد المغادرة؟")),
    enableBeforeUnload: dirty,
  });
  const edition = editions.find((e) => e.locale === content);
  if (!edition) return null;
  const editable = !busy;
  const candidate = editionStory(story, edition);
  const missingTitle = !edition.title.trim();
  const missingContent = !hasStoryContent(candidate);
  const publishLabel =
    content === "ar" ? "نشر النسخة العربية" : `${t("نشر الحكاية")} · ${languageNames[content]}`;
  function validationMessage() {
    return missingTitle
      ? t("أضف عنوان الحكاية لهذه اللغة قبل النشر.")
      : t("أضف نصًا أو صورة أو تسجيلًا صوتيًا أو فيديو واحدًا على الأقل قبل النشر.");
  }
  function requestPublish() {
    setShowValidation(true);
    if (missingTitle || missingContent) {
      setError(validationMessage());
      return;
    }
    setError("");
    setConfirm(true);
  }
  function changed() {
    setDirty(true);
    setMessage("");
  }
  function patchEdition(patch: Partial<Edition>) {
    setEditions((es) =>
      es.map((e) =>
        e.locale === content
          ? { ...e, ...patch, status: e.status === "absent" ? "draft" : e.status }
          : e,
      ),
    );
    changed();
  }
  function patchStory(patch: Partial<Story>) {
    setStory((s) => ({ ...s, ...patch }));
    changed();
  }
  function patchUnit(id: string, patch: Partial<Unit>) {
    if (!edition) return;
    patchEdition({
      units: story.units.map((u) => {
        const existing = edition.units.find((x) => x.id === u.id) ?? {
          id: u.id,
          title: "",
          text: "",
          image_path: "",
          image_portrait_path: "",
          image_alt: "",
        };
        return u.id === id ? { ...existing, ...patch } : existing;
      }),
    });
  }
  function move(index: number, step: number) {
    const units = [...story.units];
    const a = units[index],
      b = units[index + step];
    if (!a || !b) return;
    units[index] = b;
    units[index + step] = a;
    patchStory({ units });
  }
  async function persist(status = edition?.status) {
    if (!edition) return false;
    if (status === "published" && !editionCanPublish(story, edition)) {
      setShowValidation(true);
      setError(validationMessage());
      return false;
    }
    setBusy(true);
    setError("");
    try {
      const all = editions.map((e) => ({
        ...e,
        status: e.locale === content ? (status ?? "draft") : e.status,
        units: story.units.map(
          (u) =>
            e.units.find((x) => x.id === u.id) ?? {
              id: u.id,
              title: "",
              text: "",
              image_path: "",
              image_alt: "",
            },
        ),
      }));
      const ar = all.find((e) => e.locale === "ar");
      const sharedUnits = story.units.map((u) => {
        const a = ar?.units.find((x) => x.id === u.id);
        return {
          ...u,
          title: a?.title ?? u.title,
          text: a?.text ?? u.text,
          text_without_diacritics: a?.text_without_diacritics ?? "",
          image_alt: a?.image_alt ?? u.image_alt,
        };
      });
      const input = storySchema.parse({
        ...story,
        title: ar?.title || story.title,
        description: ar?.description ?? story.description,
        cover_alt: ar?.cover_alt ?? story.cover_alt,
        units: sharedUnits,
        published: ar?.status === "published",
        translations: all,
      });
      await save({ data: input });
      setStory((s) => ({ ...s, ...input }));
      setEditions(all);
      setDirty(false);
      setShowValidation(false);
      setMessage(
        t(status === "published" ? "تم حفظ الحكاية ونشرها في المكتبة." : "تم حفظ المسودة الخاصة."),
      );
      setConfirm(false);
      await query.invalidateQueries({ queryKey: ["admin-stories"] });
      await query.invalidateQueries({ queryKey: ["admin-story", story.id] });
      await query.invalidateQueries({ queryKey: ["published-stories"] });
      await query.invalidateQueries({ queryKey: ["published-story", story.id] });
      await query.invalidateQueries({ queryKey: ["preview-edition", story.id] });
      await query.invalidateQueries({ queryKey: ["story-languages", story.id] });
      return true;
    } catch {
      setError(t("تعذّر الحفظ. لم تُحفظ التغييرات؛ حاول مرة أخرى."));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function preview(device: "desktop" | "mobile") {
    if (dirty && !(await persist())) return;
    await router.navigate({
      to: "/admin/preview/$id",
      params: { id: story.id },
      search: { locale: content, device, view: "read" },
    });
  }
  async function upload(
    file: File | undefined,
    kind: "cover" | "image" | "portrait" | "audio" | "video" | "shared",
    id?: string,
  ) {
    if (!file) return;
    const allowed =
      kind === "audio"
        ? ["audio/mpeg", "audio/mp3", ""]
        : kind === "video"
          ? ["video/mp4", "video/webm"]
          : ["image/png", "image/jpeg", "image/webp"];
    if (
      (kind === "audio" ? !isNarrationFile(file) : !allowed.includes(file.type)) ||
      file.size > (kind === "audio" || kind === "video" ? 100 : 10) * 1024 * 1024
    ) {
      setError(
        kind === "audio"
          ? "يرجى اختيار ملف MP3 لا يتجاوز 100 MB. لم يُغيّر التسجيل السابق."
          : `${t("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة.")} (${kind === "video" ? "100" : "10"} MB)`,
      );
      return;
    }
    setBusy(true);
    try {
      const ext =
        file.name
          .split(".")
          .pop()
          ?.replace(/[^a-z0-9]/gi, "") || "bin";
      const path = `${story.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("story-media").upload(path, file, {
        contentType: kind === "audio" ? "audio/mpeg" : file.type,
        ...(kind === "cover" ? { cacheControl: "0" } : {}),
      });
      if (error) throw error;
      if ((kind === "shared" || kind === "portrait") && id)
        patchStory({
          units: story.units.map((u) =>
            u.id === id
              ? kind === "portrait"
                ? { ...u, image_portrait_path: path }
                : { ...u, image_path: path }
              : u,
          ),
        });
      else if (kind === "image" && id) patchUnit(id, { image_path: path });
      else patchEdition({ [`${kind}_path`]: path });
      setMessage(
        kind === "audio"
          ? "تم رفع التسجيل. احفظ التغييرات لربطه بالقصة."
          : t("تم رفع الصورة. احفظ الحكاية لربطها بالمحتوى."),
      );
    } catch {
      setError(
        kind === "audio"
          ? "تعذّر رفع التسجيل. لم يُغيّر التسجيل السابق."
          : t("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة."),
      );
    } finally {
      setBusy(false);
    }
  }
  function field(label: string, value: string, onChange: (v: string) => void, area = false) {
    return (
      <label className="form-field">
        {t(label)}
        {area ? (
          <textarea
            aria-label={t(label)}
            dir={direction(content)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={!editable}
          />
        ) : (
          <input
            aria-label={t(label)}
            dir={direction(content)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={!editable}
          />
        )}
      </label>
    );
  }
  return (
    <main className="site-width pb-12">
      <Button asChild variant="ghost">
        <Link to="/admin">{t("إدارة المكتبة")}</Link>
      </Button>
      <div className="flex justify-between flex-wrap gap-4 py-6">
        <div>
          <h1 className="section-label">{t("تحرير الحكاية")}</h1>
          <p className="text-sm text-muted-foreground">
            {dirty ? t("تغييرات غير محفوظة") : t("نشر مستقل لكل لغة")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!editable} onClick={() => preview("desktop")}>
            <Eye />
            {t("معاينة")} · {t("حاسوب")}
          </Button>
          <Button variant="outline" disabled={!editable} onClick={() => preview("mobile")}>
            <Eye />
            {t("هاتف")}
          </Button>
          <Button disabled={!editable} onClick={() => persist()}>
            <Save />
            {t(busy ? "جارٍ الحفظ…" : "حفظ التغييرات")} · {languageNames[content]}
          </Button>
          {edition.status === "published" ? (
            <Button variant="outline" disabled={!editable} onClick={() => persist("draft")}>
              <Undo2 />
              {t("إلغاء النشر")}
            </Button>
          ) : (
            <Button variant="secondary" disabled={!editable} onClick={requestPublish}>
              <Send />
              {publishLabel}
            </Button>
          )}
        </div>
      </div>
      <h2 className="content-tabs-label">{t("لغة محتوى القصة")}</h2>
      <div className="content-tabs" role="tablist" aria-label={t("لغة محتوى القصة")}>
        {languages.map((l) => (
          <Button
            key={l}
            role="tab"
            aria-selected={content === l}
            variant={content === l ? "secondary" : "outline"}
            onClick={() => setContent(l)}
          >
            {languageNames[l]} ·{" "}
            {t(
              editions.find((e) => e.locale === l)?.status === "published"
                ? "منشورة"
                : editions.find((e) => e.locale === l)?.status === "draft"
                  ? "مسودة"
                  : "غير مترجمة",
            )}
          </Button>
        ))}
      </div>
      {message && (
        <p role="status" className="notice my-4">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error-message my-4">
          {error}
        </p>
      )}
      <div className="editor-layout">
        <div>
          <div className="form-grid">
            <div>
              {field("عنوان الحكاية", edition.title, (v) => patchEdition({ title: v }))}
              {showValidation && missingTitle && (
                <p className="error-message mt-2" role="alert">
                  {validationMessage()}
                </p>
              )}
            </div>
            {field("وصف قصير", edition.description, (v) => patchEdition({ description: v }), true)}
            {field("عنوان البحث", edition.seo_title, (v) => patchEdition({ seo_title: v }))}
            {field(
              "وصف البحث",
              edition.seo_description,
              (v) => patchEdition({ seo_description: v }),
              true,
            )}
          </div>
          <section className="editor-section">
            {showValidation && missingContent && (
              <p className="error-message mb-4" role="alert">
                {t("أضف نصًا أو صورة أو تسجيلًا صوتيًا أو فيديو واحدًا على الأقل قبل النشر.")}
              </p>
            )}
            <div className="flex justify-between gap-4">
              <h2 className="section-label">
                {t(story.mode === "chapters" ? "الفصول" : "الصفحات")}
              </h2>
              <Button
                variant="outline"
                disabled={!editable}
                onClick={() => {
                  const u = {
                    id: crypto.randomUUID(),
                    title: "",
                    text: "",
                    image_path: "",
                    image_alt: "",
                  };
                  patchStory({ units: [...story.units, u] });
                  setEditions((es) => es.map((e) => ({ ...e, units: [...e.units, u] })));
                }}
              >
                <Plus />
                {t(story.mode === "chapters" ? "إضافة فصل" : "إضافة صفحة")}
              </Button>
            </div>
            {story.units.map((shared, i) => {
              const u = edition.units.find((x) => x.id === shared.id) ?? {
                id: shared.id,
                title: "",
                text: "",
                image_path: "",
                image_alt: "",
              };
              return (
                <div className="unit-editor" key={shared.id}>
                  <div className="unit-actions">
                    <h3>
                      {t("الصفحة")} {(i + 1).toLocaleString(content)}
                    </h3>
                    <div className="flex">
                      <Button
                        variant="ghost"
                        size="icon"
                        title={t("تحريك إلى الأعلى")}
                        aria-label={t("تحريك إلى الأعلى")}
                        disabled={!editable || i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={t("تحريك إلى الأسفل")}
                        aria-label={t("تحريك إلى الأسفل")}
                        disabled={!editable || i === story.units.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={t("حذف")}
                        aria-label={t("حذف")}
                        disabled={!editable}
                        onClick={() => {
                          if (
                            !window.confirm(
                              t("حذف هذه الصفحة أو الفصل؟ لا يمكن التراجع عن ذلك بعد الحفظ."),
                            )
                          )
                            return;
                          patchStory({ units: story.units.filter((x) => x.id !== shared.id) });
                          setEditions((es) =>
                            es.map((e) => ({
                              ...e,
                              units: e.units.filter((x) => x.id !== shared.id),
                            })),
                          );
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {field("عنوان الصفحة", u.title, (v) => patchUnit(u.id, { title: v }))}
                    {field(
                      content === "ar" ? "النص بالتشكيل" : "النص",
                      u.text,
                      (v) => patchUnit(u.id, { text: v }),
                      true,
                    )}
                    {content === "ar" &&
                      field(
                        "النص بدون تشكيل",
                        u.text_without_diacritics ?? "",
                        (v) => patchUnit(u.id, { text_without_diacritics: v }),
                        true,
                      )}
                    {story.mode === "illustrated" && (
                      <>
                        <div className="page-picture-uploads">
                          <label className="form-field">
                            {t("رسم الصفحة")} · {languageNames[content]}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={!editable}
                              onChange={(e) => upload(e.target.files?.[0], "image", u.id)}
                            />
                          </label>
                          <label className="form-field">
                            Portrait picture (3:4)
                            <input
                              type="file"
                              aria-label="Portrait picture (3:4)"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={!editable}
                              onChange={(e) => upload(e.target.files?.[0], "portrait", shared.id)}
                            />
                          </label>
                        </div>
                        {shared.image_portrait_path && (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              patchStory({
                                units: story.units.map((item) =>
                                  item.id === shared.id
                                    ? { ...item, image_portrait_path: "" }
                                    : item,
                                ),
                              })
                            }
                          >
                            <Trash2 />
                            Remove portrait picture
                          </Button>
                        )}
                        {field("وصف بديل للرسم", u.image_alt, (v) =>
                          patchUnit(u.id, { image_alt: v }),
                        )}
                        {u.image_path && (
                          <Button
                            variant="ghost"
                            onClick={() => patchUnit(u.id, { image_path: "" })}
                          >
                            <Trash2 />
                            {t("إزالة الرسم من الصفحة")}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
        <aside className="editor-aside space-y-5">
          <h2 className="section-label">{languageNames[content]}</h2>
          <label className="form-field">
            {t("غلاف الحكاية")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!editable}
              onChange={(e) => upload(e.target.files?.[0], "cover")}
            />
          </label>
          {field("وصف بديل للغلاف", edition.cover_alt, (v) => patchEdition({ cover_alt: v }))}
          {edition.cover_path && (
            <Button variant="ghost" onClick={() => patchEdition({ cover_path: "" })}>
              <Trash2 />
              {t("إزالة الغلاف")}
            </Button>
          )}
          <label className="form-field">
            {t("التسجيل الصوتي")} · MP3
            <input
              type="file"
              accept=".mp3,audio/mpeg"
              disabled={!editable}
              onChange={(e) => {
                void upload(e.target.files?.[0], "audio");
                e.target.value = "";
              }}
            />
          </label>
          {edition.audio_path && (
            <NarrationPlayer key={edition.audio_path} path={edition.audio_path} />
          )}
          {edition.audio_path && (
            <Button variant="ghost" onClick={() => patchEdition({ audio_path: "" })}>
              <Trash2 />
              {t("حذف")}
            </Button>
          )}
          <label className="form-field">
            {t("الفيديو")}
            <input
              type="file"
              accept="video/mp4,video/webm"
              disabled={!editable}
              onChange={(e) => upload(e.target.files?.[0], "video")}
            />
          </label>
          {edition.video_path && (
            <Button variant="ghost" onClick={() => patchEdition({ video_path: "" })}>
              <Trash2 />
              {t("حذف")}
            </Button>
          )}
          <h2 className="section-label pt-6">{t("المحتوى المشترك")}</h2>
          <label className="form-field">
            {t("نوع القراءة")}
            <select
              value={story.mode}
              disabled={!editable}
              onChange={(e) =>
                patchStory({ mode: e.target.value === "chapters" ? "chapters" : "illustrated" })
              }
            >
              <option value="chapters">{t("حكاية بفصول")}</option>
              <option value="illustrated">{t("قصة مصوّرة")}</option>
            </select>
          </label>
          {field("الكاتب / الكاتبة", story.author, (v) => patchStory({ author: v }))}
          {field("الرسام / الرسامة", story.illustrator, (v) => patchStory({ illustrator: v }))}
          <label className="form-field">
            {t("الفئات")}
            <select
              value={story.category_id ?? ""}
              onChange={(e) => patchStory({ category_id: e.target.value })}
            >
              <option value="">{t("بلا فئة")}</option>
              {settings?.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c[content] || c.ar}
                </option>
              ))}
            </select>
          </label>
          <label className="flex gap-3 items-start text-sm">
            <input
              type="checkbox"
              className="size-5 min-h-0 shrink-0"
              checked={story.is_sample}
              onChange={(e) => patchStory({ is_sample: e.target.checked })}
            />
            {t("محتوى تجريبي")}
          </label>
          <label className="form-field">
            {t("غلاف الحكاية")} · {t("المحتوى المشترك")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!editable}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                try {
                  const ext =
                    file.type === "image/webp"
                      ? "webp"
                      : file.type === "image/jpeg"
                        ? "jpg"
                        : "png";
                  const path = `${story.id}/${crypto.randomUUID()}.${ext}`;
                  const { error } = await supabase.storage
                    .from("story-media")
                    .upload(path, file, { contentType: file.type, cacheControl: "0" });
                  if (error) throw error;
                  patchStory({ cover_path: path });
                } catch {
                  setError(t("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة."));
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {story.mode === "illustrated" &&
            story.units.map((u, i) => (
              <label className="form-field" key={u.id}>
                {t("رسم الصفحة")} {i + 1} · {t("المحتوى المشترك")}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={!editable}
                  onChange={(e) => upload(e.target.files?.[0], "shared", u.id)}
                />
              </label>
            ))}
        </aside>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{publishLabel}؟</DialogTitle>
            <DialogDescription>
              {t(
                "سيصبح النص والرسوم متاحين للزوّار. تأكد من أن المخطوط والرسوم نهائيان، وأن لديك حق نشرهما.",
              )}
            </DialogDescription>
          </DialogHeader>
          <Button disabled={busy} onClick={() => persist("published")}>
            <Send />
            {publishLabel}
          </Button>
          <Button variant="outline" onClick={() => setConfirm(false)}>
            {t("إلغاء")}
          </Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}
