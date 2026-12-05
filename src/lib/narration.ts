export type TextMode = "with" | "without";
export const textModeKey = "idir:reading:diacritics";

// The legacy text is the manually entered first version, never transformed.
export function pageText(
  unit: { text: string; text_without_diacritics?: string | undefined },
  mode: TextMode,
) {
  const withText = unit.text;
  const withoutText = unit.text_without_diacritics ?? "";
  const hasWith = Boolean(withText.trim());
  const hasWithout = Boolean(withoutText.trim());
  return {
    text:
      mode === "without" ? (hasWithout ? withoutText : withText) : hasWith ? withText : withoutText,
    hasWith,
    hasWithout,
    active: (mode === "without"
      ? hasWithout
        ? "without"
        : "with"
      : hasWith
        ? "with"
        : "without") as TextMode,
  };
}

export function preferredTextMode(): TextMode {
  try {
    return localStorage.getItem(textModeKey) === "without" ? "without" : "with";
  } catch {
    return "with";
  }
}
export function rememberTextMode(mode: TextMode) {
  try {
    localStorage.setItem(textModeKey, mode);
    return true;
  } catch {
    return false;
  }
}
export function isNarrationFile(file: Pick<File, "name" | "type" | "size">) {
  return (
    /\.mp3$/i.test(file.name) &&
    ["audio/mpeg", "audio/mp3", ""].includes(file.type) &&
    file.size > 0 &&
    file.size <= 100 * 1024 * 1024
  );
}
export function audioTime(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}
