import { useLanguage } from "@/lib/i18n";
import { progressKey } from "@/lib/editions";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Story } from "@/lib/library";
import { readPosition, readingProgress } from "@/lib/progress";
import { Cover } from "./story-card";
export function StoryDetail({ story, preview = false }: { story: Story; preview?: boolean }) {
  const { locale, t } = useLanguage();
  const [progress, setProgress] = useState(0);
  useEffect(
    () => setProgress(readingProgress(story, readPosition(progressKey(story.id, locale)))),
    [story, locale],
  );
  return (
    <main className="site-width">
      <Button asChild variant="ghost">
        <Link to={preview ? "/admin" : "/$lang"} params={{ lang: locale }}>
          <ArrowRight />
          {preview ? t("العودة إلى الإدارة") : t("المكتبة")}
        </Link>
      </Button>
      {preview && (
        <p className="notice mt-5">
          {t("معاينة خاصة")} · {t(story.published ? t("منشورة") : t("غير منشورة"))}
        </p>
      )}
      <div className="detail-layout">
        <Cover story={story} />
        <div className="detail-copy">
          <div className="age-tag">
            {t("٩–١١ سنة")} · {story.mode === "chapters" ? t("حكاية بفصول") : t("قصة مصوّرة")}
          </div>
          <h1>{story.title}</h1>
          <p className="text-muted-foreground">{story.description}</p>
          {story.author && (
            <p className="text-sm">
              {t("كتابة:")} {story.author}
            </p>
          )}
          {story.illustrator && (
            <p className="text-sm">
              {t("رسوم:")} {story.illustrator}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {preview ? (
              <Button asChild size="lg">
                <Link
                  to="/admin/preview/$id"
                  params={{ id: story.id }}
                  search={{ view: "read", locale }}
                >
                  <BookOpen />
                  {progress > 0 ? t("تابع القراءة") : t("ابدأ القراءة")}
                </Link>
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link to="/$lang/read/$id" params={{ lang: locale, id: story.id }}>
                  <BookOpen />
                  {progress > 0 ? t("تابع القراءة") : t("ابدأ القراءة")}
                </Link>
              </Button>
            )}
            {progress > 0 && (
              <span className="text-sm text-progress font-medium self-center">
                {progress.toLocaleString(locale)}% {t("من الحكاية")}
              </span>
            )}
          </div>
          {story.units.length > 0 && (
            <section className="chapter-list">
              <h2 className="section-label pt-6">
                {story.mode === "chapters" ? t("فصول الحكاية") : t("صفحات الحكاية")}
                <span className="chapter-count">
                  {" "}
                  · {story.units.length.toLocaleString(locale)}
                </span>
              </h2>
              <div className="chapter-scroll">
                {story.units.map((u, index) =>
                  preview ? (
                    <Link
                      key={u.id}
                      to="/admin/preview/$id"
                      params={{ id: story.id }}
                      search={{ view: "read", unit: u.id, locale }}
                    >
                      <span>
                        <span className="text-muted-foreground me-4">
                          {(index + 1).toLocaleString(locale)}
                        </span>
                        {u.title || `${t("الصفحة")} ${(index + 1).toLocaleString(locale)}`}
                      </span>
                      <ArrowLeft className="size-4 text-link" />
                    </Link>
                  ) : (
                    <Link
                      key={u.id}
                      to="/$lang/read/$id"
                      params={{ lang: locale, id: story.id }}
                      search={{ unit: u.id }}
                    >
                      <span>
                        <span className="text-muted-foreground me-4">
                          {(index + 1).toLocaleString(locale)}
                        </span>
                        {u.title || `${t("الصفحة")} ${(index + 1).toLocaleString(locale)}`}
                      </span>
                      <ArrowLeft className="size-4 text-link" />
                    </Link>
                  ),
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
