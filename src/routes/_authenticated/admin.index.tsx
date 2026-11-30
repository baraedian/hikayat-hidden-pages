import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, Pencil, Eye, Trash2, LogOut, BookOpen } from "lucide-react";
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
export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => metadata("إدارة المكتبة", "إدارة القصص والمسودات والرسوم."),
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery),
  pendingComponent: LoadingState,
  component: Admin,
});
function Admin() {
  const { data: stories } = useSuspenseQuery(adminQuery);
  const remove = useServerFn(deleteStory);
  const save = useServerFn(saveStory);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true);
    setError("");
    try {
      const id = crypto.randomUUID();
      await save({
        data: {
          id,
          title: "حكاية جديدة",
          description: "",
          age_group: "9-11",
          mode: "chapters",
          author: "",
          illustrator: "",
          cover_path: "",
          cover_alt: "",
          units: [],
          published: false,
          is_sample: false,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-stories"] });
      await navigate({ to: "/admin/edit/$id", params: { id } });
    } catch {
      setError("تعذّر إنشاء المسودة. حاول مرة أخرى.");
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
      setError("تعذّر حذف القصة.");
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
            <p className="text-xs text-primary mb-2">مساحة صانع الحكايات</p>
            <h1 className="section-label">إدارة المكتبة</h1>
          </div>
          <div className="flex gap-3">
            <Button onClick={create} disabled={busy}>
              <Plus />
              حكاية جديدة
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
              خروج
            </Button>
          </div>
        </div>
        <p className="notice mb-6">
          المسودات والرسوم غير المنشورة خاصة بالإدارة. القصص التجريبية لا تُنشر قبل استبدالها
          بالمخطوط النهائي.
        </p>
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
                <p className="text-xs text-muted-foreground mt-2">
                  {s.published ? "منشورة" : "مسودة خاصة"}
                  {s.is_sample ? " · محتوى تجريبي" : ""} ·{" "}
                  {s.mode === "chapters" ? "حكاية بفصول" : "قصة مصوّرة"} ·{" "}
                  {s.units.length.toLocaleString("ar")} {s.mode === "chapters" ? "فصول" : "صفحات"}
                </p>
              </div>
              <div className="admin-actions">
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/edit/$id" params={{ id: s.id }}>
                    <Pencil />
                    تحرير
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/admin/preview/$id" params={{ id: s.id }}>
                    <Eye />
                    معاينة
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`حذف ${s.title}`}
                  title="حذف القصة"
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
            <h2>لا توجد حكايات بعد</h2>
            <Button onClick={create} disabled={busy}>
              <Plus />
              إضافة الحكاية الأولى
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
            <DialogTitle>حذف الحكاية نهائيًا؟</DialogTitle>
            <DialogDescription>
              ستُحذف الحكاية وصفحاتها ورسومها. لا يمكن التراجع عن هذا الإجراء.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3">
            <Button variant="destructive" disabled={busy} onClick={confirmDelete}>
              حذف نهائي
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>
              إلغاء
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
