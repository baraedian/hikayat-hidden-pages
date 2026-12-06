import { useLanguage, languages, languageNames } from "@/lib/i18n";
import { editionsFor } from "@/lib/editions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { lazy, Suspense, useState } from "react";
import { Plus, Pencil, Eye, Trash2, LogOut, BookOpen, Map, FileArchive } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { adminQuery } from "@/lib/story-queries";
import { deleteStory, saveStory } from "@/lib/stories.functions";
import { metadata } from "@/lib/library";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Header, Footer, LoadingState } from "@/components/library/shell";
// The importer (and its zip library) only loads when the admin opens it.
const StoryImporter = lazy(() => import("@/components/library/story-importer"));
export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => metadata("إدارة المكتبة", "إدارة القصص والمسودات والرسوم."),
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery),
  pendingComponent: LoadingState,
  component: Admin,
});
function Admin() {
  const { t, locale } = useLanguage();
  const { data: stories } = useSuspenseQuery(adminQuery);
  const remove = useServerFn(deleteStory);
  const save = useServerFn(saveStory);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  async function create() {
    setBusy(true);
    setError("");
    try {
      const id = crypto.randomUUID();
      await save({
        data: {
          id,
          title: t("حكاية جديدة"),
          description: "",
          age_group: "9-11",
          mode: "chapters",
          author: "",
          illustrator: "",
          cover_path: "",
          cover_alt: "",
          units: [],
          translations: languages.map((l) => ({
            locale: l,
            status: l === "ar" ? ("draft" as const) : ("absent" as const),
            title: l === "ar" ? t("حكاية جديدة") : "",
            description: "",
            cover_path: "",
            cover_alt: "",
            audio_path: "",
            video_path: "",
            seo_title: "",
            seo_description: "",
            units: [],
          })),
          published: false,
          is_sample: false,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-stories"] });
      await navigate({ to: "/admin/edit/$id", params: { id } });
    } catch {
      setError(t("تعذّر إنشاء المسودة. حاول مرة أخرى."));
    } finally {
      setBusy(false);
    }
  }
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await remove({ data: { id: deleting } });
      await queryClient.invalidateQueries({ queryKey: ["admin-stories"] });
      await queryClient.invalidateQueries({ queryKey: ["published-stories"] });
      setDeleting(null);
    } catch {
      setError(t("تعذّر حذف القصة."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="site-width pb-12">
        <div className="flex flex-wrap justify-between items-center gap-5 py-8">
          <div>
            <p className="text-xs text-link mb-2">{t("مساحة صانع الحكايات")}</p>
            <h1 className="section-label">{t("إدارة المكتبة")}</h1>
          </div>
          <div className="flex gap-3 flex-wrap">
            <Button asChild variant="outline">
              <Link to="/admin/map">
                <Map />
                {t("خريطة المغامرات")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/settings">{t("الإعدادات")}</Link>
            </Button>
            <Button variant="outline" onClick={() => setImporting(true)} aria-expanded={importing}>
              <FileArchive />
              {t("استيراد القصص")}
            </Button>
            <Button onClick={create} disabled={busy}>
              <Plus />
              {t("حكاية جديدة")}
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await supabase.auth.signOut();
                queryClient.removeQueries({ queryKey: ["admin-stories"] });
                queryClient.removeQueries({ queryKey: ["admin-story"] });
                await navigate({ to: "/auth" });
              }}
            >
              <LogOut />
              {t("خروج")}
            </Button>
          </div>
        </div>
        <p className="notice mb-6">{t("المسودات والرسوم غير المنشورة خاصة بالإدارة.")}</p>
        {importing && (
          <Suspense fallback={<LoadingState />}>
            <StoryImporter onClose={() => setImporting(false)} />
          </Suspense>
        )}
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        {stories.length ? (
          stories.map((s) => (
            <article key={s.id} className="admin-row">
              <div>
                <h3>{s.title}</h3>
                <div className="translation-status">
                  {editionsFor(s).map((e) => (
                    <span key={e.locale}>
                      {languageNames[e.locale]} ·{" "}
                      {t(
                        e.status === "published"
                          ? t("منشورة")
                          : e.status === "draft"
                            ? t("مسودة")
                            : t("غير مترجمة"),
                      )}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {s.published ? t("منشورة") : t("مسودة خاصة")}
                  {s.is_sample ? t(" · محتوى تجريبي") : ""} ·{" "}
                  {s.mode === "chapters" ? t("حكاية بفصول") : t("قصة مصوّرة")} ·{" "}
                  {s.units.length.toLocaleString(locale)}{" "}
                  {s.mode === "chapters" ? t("فصول") : t("صفحات")}
                </p>
              </div>
              <div className="admin-actions">
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/edit/$id" params={{ id: s.id }}>
                    <Pencil />
                    {t("تحرير")}
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/admin/preview/$id" params={{ id: s.id }}>
                    <Eye />
                    {t("معاينة")}
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t("حذف")} ${s.title}`}
                  title={t("حذف القصة")}
                  onClick={() => setDeleting(s.id)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </div>
            </article>
          ))
        ) : (
          <section className="empty-library">
            <BookOpen />
            <h2>{t("لا توجد حكايات بعد")}</h2>
            <Button onClick={create} disabled={busy}>
              <Plus />
              {t("إضافة الحكاية الأولى")}
            </Button>
          </section>
        )}
      </main>
      <Footer />
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
      >
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("حذف الحكاية نهائيًا؟")}</DialogTitle>
            <DialogDescription>
              {t("ستُحذف الحكاية وصفحاتها ورسومها. لا يمكن التراجع عن هذا الإجراء.")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 flex-wrap">
            <Button asChild variant="outline">
              <Link to="/admin/settings">{t("الإعدادات")}</Link>
            </Button>
            <Button variant="destructive" disabled={busy} onClick={confirmDelete}>
              {t("حذف نهائي")}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>
              {t("إلغاء")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
