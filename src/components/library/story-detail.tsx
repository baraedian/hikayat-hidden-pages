import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Story } from "@/lib/library";
import { readPosition, readingProgress } from "@/lib/progress";
import { Cover } from "./story-card";
export function StoryDetail({ story, preview = false }: { story: Story; preview?: boolean }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => setProgress(readingProgress(story, readPosition(story.id))), [story]);
  return (
    <main className="site-width">
      <Button asChild variant="ghost">
        <Link to={preview ? "/admin" : "/"}>
          <ArrowRight />
          {preview ? "العودة إلى الإدارة" : "المكتبة"}
        </Link>
      </Button>
      {preview && (
        <p className="notice mt-5">
          معاينة خاصة · هذه القصة {story.published ? "منشورة" : "غير منشورة"}
          {story.is_sample ? "، والنص والغلاف تجريبيان." : "."}
        </p>
      )}
      <div className="detail-layout">
        <Cover story={story} />
        <div className="detail-copy">
          <div className="age-tag">
            ٩–١١ سنة · {story.mode === "chapters" ? "حكاية بفصول" : "قصة مصوّرة"}
          </div>
          <h1>{story.title}</h1>
          <p className="text-muted-foreground">{story.description}</p>
          {story.author && <p className="text-sm">كتابة: {story.author}</p>}
          {story.illustrator && <p className="text-sm">رسوم: {story.illustrator}</p>}
          <div className="flex flex-wrap gap-3">
            {preview ? (
              <Button asChild size="lg">
                <Link to="/admin/preview/$id" params={{ id: story.id }} search={{ view: "read" }}>
                  <BookOpen />
                  {progress > 0 ? "تابع القراءة" : "ابدأ القراءة"}
                </Link>
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link to="/read/$id" params={{ id: story.id }}>
                  <BookOpen />
                  {progress > 0 ? "تابع القراءة" : "ابدأ القراءة"}
                </Link>
              </Button>
            )}
            {progress > 0 && (
              <span className="text-sm text-muted-foreground self-center">
                {progress.toLocaleString("ar")}٪ من الحكاية
              </span>
            )}
          </div>
          {story.units.length > 0 && (
            <section className="chapter-list">
              <h2 className="section-label pt-6">
                {story.mode === "chapters" ? "فصول الحكاية" : "صفحات الحكاية"}
              </h2>
              {story.units.map((u, index) =>
                preview ? (
                  <Link
                    key={u.id}
                    to="/admin/preview/$id"
                    params={{ id: story.id }}
                    search={{ view: "read", unit: u.id }}
                  >
                    <span>
                      <span className="text-muted-foreground me-4">
                        {(index + 1).toLocaleString("ar")}
                      </span>
                      {u.title || `الصفحة ${(index + 1).toLocaleString("ar")}`}
                    </span>
                    <ArrowLeft className="size-4 text-primary" />
                  </Link>
                ) : (
                  <Link key={u.id} to="/read/$id" params={{ id: story.id }} search={{ unit: u.id }}>
                    <span>
                      <span className="text-muted-foreground me-4">
                        {(index + 1).toLocaleString("ar")}
                      </span>
                      {u.title || `الصفحة ${(index + 1).toLocaleString("ar")}`}
                    </span>
                    <ArrowLeft className="size-4 text-primary" />
                  </Link>
                ),
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
