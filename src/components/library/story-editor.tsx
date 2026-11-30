import { useEffect, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Save,
  Eye,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Upload,
  ArrowRight,
  Send,
  Undo2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canPublish, storySchema, type Story, type Unit } from "@/lib/library";
import { saveStory } from "@/lib/stories.functions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Cover } from "./story-card";
export function StoryEditor({ initial }: { initial: Story }) {
  const [story, setStory] = useState<Story>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const save = useServerFn(saveStory);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function change<K extends keyof Story>(key: K, value: Story[K]) {
    setStory((s) => ({ ...s, [key]: value }));
    setDirty(true);
    setMessage("");
  }
  function updateUnit(id: string, patch: Partial<Unit>) {
    setStory((s) => ({ ...s, units: s.units.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
    setDirty(true);
    setMessage("");
  }
  function move(index: number, direction: number) {
    const units = [...story.units];
    const target = units[index + direction];
    const current = units[index];
    if (!target || !current) return;
    units[index] = target;
    units[index + direction] = current;
    change("units", units);
  }
  async function persist(published = story.published) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = storySchema.parse({ ...story, published });
      await save({ data });
      setStory((s) => ({ ...s, published }));
      setDirty(false);
      setMessage(published ? "تم حفظ الحكاية ونشرها في المكتبة." : "تم حفظ المسودة الخاصة.");
      await queryClient.invalidateQueries({ queryKey: ["admin-stories"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-story", story.id] });
      await queryClient.invalidateQueries({ queryKey: ["published-stories"] });
      await queryClient.invalidateQueries({ queryKey: ["published-story", story.id] });
      setConfirmPublish(false);
      return true;
    } catch {
      setError("تعذّر الحفظ. تأكد من العنوان واكتمال النص قبل النشر.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function preview() {
    if (dirty && !(await persist())) return;
    await router.navigate({ to: "/admin/preview/$id", params: { id: story.id } });
  }
  async function upload(file: File | undefined, unitId?: string) {
    if (!file) return;
    setError("");
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("اختر صورة بصيغة PNG أو JPEG أو WebP، لا تتجاوز ١٠ ميغابايت.");
      return;
    }
    setUploading(true);
    try {
      const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const path = `${story.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("story-media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data } = await supabase.storage.from("story-media").createSignedUrl(path, 3600);
      if (unitId) updateUnit(unitId, { image_path: path, image_url: data?.signedUrl ?? "" });
      else {
        setStory((s) => ({ ...s, cover_path: path, cover_url: data?.signedUrl ?? "" }));
        setDirty(true);
      }
      setMessage("تم رفع الصورة. احفظ الحكاية لربطها بالمحتوى.");
    } catch {
      setError("تعذّر رفع الصورة. لم تُغيّر الصورة السابقة.");
    } finally {
      setUploading(false);
    }
  }
  const editable = !busy && !uploading;
  return (
    <main className="site-width">
      <Button asChild variant="ghost">
        <Link
          to="/admin"
          onClick={(e) => {
            if (dirty && !window.confirm("هناك تغييرات غير محفوظة. هل تريد المغادرة؟"))
              e.preventDefault();
          }}
        >
          <ArrowRight />
          إدارة المكتبة
        </Link>
      </Button>
      <div className="flex justify-between items-start flex-wrap gap-5 mt-6">
        <div>
          <p className="text-xs text-muted-foreground mb-2">
            {story.published ? "حكاية منشورة" : "مسودة خاصة"}
            {dirty ? " · تغييرات غير محفوظة" : ""}
          </p>
          <h1 className="section-label">تحرير الحكاية</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={preview} disabled={!editable}>
            <Eye />
            معاينة
          </Button>
          <Button onClick={() => persist()} disabled={!editable}>
            <Save />
            {busy ? "جارٍ الحفظ…" : "حفظ التغييرات"}
          </Button>
          {story.published ? (
            <Button variant="outline" onClick={() => persist(false)} disabled={!editable}>
              <Undo2 />
              إلغاء النشر
            </Button>
          ) : (
            <Button
              variant="secondary"
              disabled={!editable || !canPublish(story)}
              onClick={() => setConfirmPublish(true)}
            >
              <Send />
              نشر الحكاية
            </Button>
          )}
        </div>
      </div>
      {message && (
        <p role="status" className="notice mt-5">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error-message mt-5">
          {error}
        </p>
      )}
      <div className="editor-layout">
        <div>
          <div className="form-grid">
            <label className="form-field col-span-full">
              عنوان الحكاية
              <input value={story.title} onChange={(e) => change("title", e.target.value)} />
            </label>
            <label className="form-field col-span-full">
              وصف قصير
              <textarea
                value={story.description}
                onChange={(e) => change("description", e.target.value)}
              />
            </label>
            <label className="form-field">
              الفئة العمرية
              <select value={story.age_group} onChange={() => change("age_group", "9-11")}>
                <option value="9-11">٩–١١ سنة</option>
              </select>
            </label>
            <label className="form-field">
              نوع القراءة
              <select
                value={story.mode}
                onChange={(e) =>
                  change("mode", e.target.value === "chapters" ? "chapters" : "illustrated")
                }
              >
                <option value="chapters">حكاية بفصول</option>
                <option value="illustrated">قصة مصوّرة</option>
              </select>
            </label>
            <label className="form-field">
              الكاتب / الكاتبة
              <input value={story.author} onChange={(e) => change("author", e.target.value)} />
            </label>
            <label className="form-field">
              الرسام / الرسامة
              <input
                value={story.illustrator}
                onChange={(e) => change("illustrator", e.target.value)}
              />
            </label>
          </div>
          <label className="flex items-start gap-3 mt-6 text-sm leading-7">
            <input
              className="size-5 min-h-0 mt-1 shrink-0"
              type="checkbox"
              checked={story.is_sample}
              onChange={(e) => change("is_sample", e.target.checked)}
            />
            <span>محتوى تجريبي، غير جاهز للنشر</span>
          </label>
          {story.is_sample && (
            <p className="notice mt-4">
              استبدل النص والرسوم بالمحتوى المعتمد، ثم أزل علامة المحتوى التجريبي لتفعيل النشر.
            </p>
          )}
          <section className="editor-section">
            <div className="flex justify-between items-center gap-5">
              <h2 className="section-label">{story.mode === "chapters" ? "الفصول" : "الصفحات"}</h2>
              <Button
                variant="outline"
                onClick={() =>
                  change("units", [
                    ...story.units,
                    { id: crypto.randomUUID(), title: "", text: "", image_path: "", image_alt: "" },
                  ])
                }
                disabled={!editable}
              >
                <Plus />
                {story.mode === "chapters" ? "إضافة فصل" : "إضافة صفحة"}
              </Button>
            </div>
            {story.units.map((u, i) => (
              <div key={u.id} className="unit-editor">
                <div className="unit-actions">
                  <h3 className="font-medium text-sm">
                    {story.mode === "chapters" ? "الفصل" : "الصفحة"} {(i + 1).toLocaleString("ar")}
                  </h3>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`رفع ${i + 1}`}
                      title="تحريك إلى الأعلى"
                      onClick={() => move(i, -1)}
                      disabled={i === 0 || !editable}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`خفض ${i + 1}`}
                      title="تحريك إلى الأسفل"
                      onClick={() => move(i, 1)}
                      disabled={i === story.units.length - 1 || !editable}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`حذف الوحدة ${i + 1}`}
                      title="حذف"
                      disabled={!editable}
                      onClick={() => {
                        if (
                          window.confirm(
                            "حذف هذه الصفحة أو الفصل؟ لا يمكن التراجع عن ذلك بعد الحفظ.",
                          )
                        )
                          change(
                            "units",
                            story.units.filter((v) => v.id !== u.id),
                          );
                      }}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="form-field">
                    عنوان {story.mode === "chapters" ? "الفصل" : "الصفحة"}
                    <input
                      value={u.title}
                      onChange={(e) => updateUnit(u.id, { title: e.target.value })}
                    />
                  </label>
                  <label className="form-field">
                    النص العربي
                    <textarea
                      aria-label="النص العربي"
                      className="min-h-60 font-story text-xl"
                      dir="auto"
                      value={u.text}
                      onChange={(e) => updateUnit(u.id, { text: e.target.value })}
                    />
                  </label>
                  {story.mode === "illustrated" && (
                    <>
                      {u.image_url && (
                        <img
                          className="max-h-52 object-contain"
                          src={u.image_url}
                          alt={u.image_alt}
                        />
                      )}
                      <label className="form-field">
                        <span className="flex gap-2 items-center">
                          <Upload className="size-4" />
                          رسم الصفحة
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={!editable}
                          onChange={(e) => upload(e.target.files?.[0], u.id)}
                        />
                      </label>
                      <label className="form-field">
                        وصف بديل للرسم
                        <input
                          value={u.image_alt}
                          onChange={(e) => updateUnit(u.id, { image_alt: e.target.value })}
                        />
                      </label>
                      {u.image_path && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            updateUnit(u.id, { image_path: "", image_url: "", image_alt: "" })
                          }
                          disabled={!editable}
                        >
                          <Trash2 />
                          إزالة الرسم من الصفحة
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </section>
        </div>
        <aside className="editor-aside">
          <Cover story={story} />
          <div className="space-y-5 mt-7">
            <label className="form-field">
              <span className="flex gap-2 items-center">
                <Upload className="size-4" />
                غلاف الحكاية
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={!editable}
                onChange={(e) => upload(e.target.files?.[0])}
              />
            </label>
            <label className="form-field">
              وصف بديل للغلاف
              <input
                value={story.cover_alt}
                onChange={(e) => change("cover_alt", e.target.value)}
              />
            </label>
            {story.cover_path && (
              <Button
                variant="ghost"
                onClick={() => {
                  change("cover_path", "");
                  change("cover_url", "");
                }}
                disabled={!editable}
              >
                <Trash2 />
                إزالة الغلاف
              </Button>
            )}
            <p className="text-xs text-muted-foreground leading-7">
              صور PNG أو JPEG أو WebP، حتى ١٠ ميغابايت. الرسوم غير المنشورة خاصة بالإدارة.
            </p>
          </div>
        </aside>
      </div>
      <Dialog open={confirmPublish} onOpenChange={setConfirmPublish}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>نشر الحكاية في المكتبة؟</DialogTitle>
            <DialogDescription>
              سيصبح النص والرسوم متاحين للزوّار. تأكد من أن المخطوط والرسوم نهائيان، وأن لديك حق
              نشرهما.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3">
            <Button onClick={() => persist(true)} disabled={busy}>
              <Send />
              تأكيد النشر
            </Button>
            <Button variant="outline" onClick={() => setConfirmPublish(false)} disabled={busy}>
              إلغاء
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
