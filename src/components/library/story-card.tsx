import { useLanguage, brands } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";
import { BookOpen, Layers } from "lucide-react";
import { type Story } from "@/lib/library";
import { GeometricMark } from "./art";
export function Cover({ story }: { story: Story }) {
  const { locale, t } = useLanguage();
  return story.cover_url ? (
    <div className="story-cover book-cover aspect-[3/4]">
      <img
        className="story-cover-image size-full object-cover"
        src={story.cover_url}
        alt={story.cover_alt || story.title}
        decoding="async"
      />
    </div>
  ) : (
    <div className="story-cover neutral-cover">
      <GeometricMark />
      <h3>{story.title}</h3>
      <small>{story.is_sample ? t("غلاف مؤقت · مسودة تجريبية") : brands[locale]}</small>
    </div>
  );
}
export function StoryCard({ story }: { story: Story }) {
  const { locale, t } = useLanguage();
  return (
    <article className="story-card">
      <Link to="/$lang/stories/$id" params={{ lang: locale, id: story.id }}>
        <Cover story={story} />
        <h3>{story.title}</h3>
      </Link>
      <div className="age-tag">
        <span>{t("٩–١١ سنة")}</span>
        <span>·</span>
        {story.mode === "chapters" ? (
          <BookOpen className="size-3" />
        ) : (
          <Layers className="size-3" />
        )}
        <span>{story.mode === "chapters" ? t("حكاية بفصول") : t("قصة مصوّرة")}</span>
      </div>
      <p>{story.description}</p>
    </article>
  );
}
