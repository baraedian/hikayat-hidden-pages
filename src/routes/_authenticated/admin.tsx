import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LanguageSelector } from "@/components/library/language-selector";
export const Route = createFileRoute("/_authenticated/admin")({
  component: () => (
    <>
      <div className="site-width admin-language">
        <LanguageSelector admin />
      </div>
      <Outlet />
    </>
  ),
});
