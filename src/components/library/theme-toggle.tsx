import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyTheme, preferredTheme } from "@/lib/theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const isDark = preferredTheme() === "dark";
    setDark(isDark);
    applyTheme(isDark ? "dark" : "light");
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    applyTheme(next ? "dark" : "light");
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={dark ? "استخدام المظهر الفاتح" : "استخدام المظهر الداكن"}
      aria-pressed={dark}
      title={dark ? "المظهر الفاتح" : "المظهر الداكن"}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
