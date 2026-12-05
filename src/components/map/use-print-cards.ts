import { useEffect, useState } from "react";

/** Prints only the chosen cards, one per page, through a print-only portal. */
export function usePrintCards() {
  const [printing, setPrinting] = useState<string[] | null>(null);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener("afterprint", done);
    const timer = window.setTimeout(() => window.print(), 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);
  return { printing, print: setPrinting };
}
