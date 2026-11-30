import { Link } from "@tanstack/react-router";
import { BookOpen, Layers } from "lucide-react";
import type { Story } from "@/lib/library";
import { GeometricMark } from "./art";
export function Cover({ story }: { story: Story }) {
  return story.cover_url ? (
    <img className="story-cover" src={story.cover_url} alt={story.cover_alt || story.title} />
  ) : (
    <div className="story-cover neutral-cover">
      <GeometricMark />
      <h3>{story.title}</h3>
      <small>{story.is_sample ? "غلاف مؤقت · مسودة تجريبية" : "حكايات إيدير"}</small>
    </div>
  );
}
export function StoryCard({ story }: { story: Story }) {
  return (
    <article className="story-card">
      <Link to="/stories/$id" params={{ id: story.id }}>
        <Cover story={story} />
        <h3>{story.title}</h3>
      </Link>
      <div className="age-tag">
        <span>٩–١١ سنة</span>
        <span>·</span>
        {story.mode === "chapters" ? (
          <BookOpen className="size-3" />
        ) : (
          <Layers className="size-3" />
        )}
        <span>{story.mode === "chapters" ? "حكاية بفصول" : "قصة مصوّرة"}</span>
      </div>
      <p>{story.description}</p>
    </article>
  );
}
