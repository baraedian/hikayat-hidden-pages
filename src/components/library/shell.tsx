import { Link } from "@tanstack/react-router";
import { BookOpen, ArrowRight } from "lucide-react";
import { BRAND } from "@/lib/library";
import { Button } from "@/components/ui/button";
import { GeometricMark } from "./art";
export function Header() {
  return (
    <header className="site-width site-header">
      <Link to="/" className="brand">
        <GeometricMark className="brand-mark" />
        <span>{BRAND}</span>
      </Link>
      <nav className="header-nav flex items-center gap-8" aria-label="التنقل الرئيسي">
        <Link to="/" className="nav-link active">
          المكتبة
        </Link>
        <span className="header-caption text-xs text-muted-foreground">
          حكايات صغيرة، آفاق واسعة
        </span>
      </nav>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-width site-footer">
      <span>{BRAND} · حكايات أصلية من المغرب</span>
      <div className="flex items-center gap-6">
        <span>كل حكاية، بداية جديدة</span>
        <Link to="/admin" className="nav-link">
          إدارة المكتبة
        </Link>
      </div>
    </footer>
  );
}
export function LoadingState() {
  return (
    <div role="status" className="empty-library">
      <BookOpen className="size-8 animate-pulse text-primary" />
      <p>جارٍ تحميل الحكايات…</p>
    </div>
  );
}
export function Unavailable() {
  return (
    <main className="site-width empty-library">
      <h1 className="section-label">هذه الحكاية غير متاحة</h1>
      <p>قد تكون مسودة خاصة أو لم تُنشر بعد.</p>
      <Button asChild variant="outline">
        <Link to="/">
          <ArrowRight />
          العودة إلى المكتبة
        </Link>
      </Button>
    </main>
  );
}
