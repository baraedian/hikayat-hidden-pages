import { paragraphs, type Story, type Unit } from "./library";
export interface ReadingPosition {
  version: 1;
  unitId: string;
  paragraph: number;
  fraction: number;
  completed: string[];
  updatedAt: number;
}
const prefix = "idir:reading:v1:";
export const initialPosition = (unitId: string): ReadingPosition => ({
  version: 1,
  unitId,
  paragraph: 0,
  fraction: 0,
  completed: [],
  updatedAt: Date.now(),
});
export function readPosition(id: string): ReadingPosition | null {
  try {
    const raw = localStorage.getItem(prefix + id);
    if (!raw) return null;
    const p: unknown = JSON.parse(raw);
    if (
      !p ||
      typeof p !== "object" ||
      !("version" in p) ||
      p.version !== 1 ||
      !("unitId" in p) ||
      typeof p.unitId !== "string" ||
      !("paragraph" in p) ||
      typeof p.paragraph !== "number" ||
      !Number.isFinite(p.paragraph) ||
      p.paragraph < 0 ||
      !("fraction" in p) ||
      typeof p.fraction !== "number" ||
      !Number.isFinite(p.fraction) ||
      !("completed" in p) ||
      !Array.isArray(p.completed) ||
      p.completed.some((v) => typeof v !== "string") ||
      !("updatedAt" in p) ||
      typeof p.updatedAt !== "number"
    )
      return null;
    return {
      version: 1,
      unitId: p.unitId,
      paragraph: Math.floor(p.paragraph),
      fraction: Math.max(0, Math.min(1, p.fraction)),
      completed: p.completed,
      updatedAt: p.updatedAt,
    };
  } catch {
    return null;
  }
}
export function savePosition(id: string, p: ReadingPosition): boolean {
  try {
    localStorage.setItem(prefix + id, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function unitFraction(unit: Unit, position: ReadingPosition) {
  const parts = paragraphs(unit.text);
  const total = parts.reduce((n, p) => n + p.length, 0);
  if (!total) return 0;
  const index = Math.min(position.paragraph, Math.max(0, parts.length - 1));
  const before = parts.slice(0, index).reduce((n, p) => n + p.length, 0);
  return (
    (before + (parts[index]?.length ?? 0) * Math.max(0, Math.min(1, position.fraction))) / total
  );
}
export function readingProgress(
  story: Pick<Story, "units" | "mode">,
  position: ReadingPosition | null,
): number {
  if (!position || !story.units.length) return 0;
  if (story.mode === "illustrated")
    return Math.round(
      (story.units.filter((u) => position.completed.includes(u.id)).length / story.units.length) *
        100,
    );
  const weights = story.units.map((u) => paragraphs(u.text).reduce((n, p) => n + p.length, 0));
  const total = weights.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  const index = story.units.findIndex((u) => u.id === position.unitId);
  if (index < 0) return 0;
  const current = story.units[index];
  const before = weights.slice(0, index).reduce((a, b) => a + b, 0);
  const within = current
    ? position.completed.includes(current.id)
      ? 1
      : unitFraction(current, position)
    : 0;
  return Math.min(100, Math.round(((before + (weights[index] ?? 0) * within) / total) * 100));
}
