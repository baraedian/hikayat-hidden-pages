/** Display progress is independent of saved completion history. */
export function pageProgress(index: number, total: number): number {
  if (total <= 1 || !Number.isFinite(index) || !Number.isFinite(total)) return 0;
  return Math.round((100 * Math.max(0, Math.min(index, total - 1))) / (total - 1));
}

/** Ignore transparent pixels; sample a small strip of the illustration's bottom edge. */
export function edgePalette(pixels: Uint8ClampedArray) {
  const channels: number[][] = [[], [], []];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 0) < 128) continue;
    channels.forEach((channel, offset) => channel.push(pixels[i + offset] ?? 0));
  }
  if (!channels[0]?.length) return null;
  const rgb = channels.map((channel) => {
    channel.sort((a, b) => a - b);
    return channel[Math.floor(channel.length / 2)] ?? 0;
  });
  const luminance = rgb.reduce((sum, value, i) => {
    const s = value / 255;
    const linear = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    return sum + linear * ([0.2126, 0.7152, 0.0722][i] ?? 0);
  }, 0);
  return {
    background: `rgb(${rgb.join(" ")})`,
    foreground:
      luminance > 0.179 ? "var(--illustration-ink-dark)" : "var(--illustration-ink-light)",
  };
}

export function swipeStep(dx: number, dy: number, direction: "rtl" | "ltr" = "rtl"): number {
  // RTL: a leftward swipe follows the leftward Next arrow.
  return Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5
    ? (dx < 0 ? 1 : -1) * (direction === "rtl" ? 1 : -1)
    : 0;
}

export function arrowKeyStep(key: string, direction: "rtl" | "ltr"): number {
  if (key === "ArrowLeft") return direction === "rtl" ? 1 : -1;
  if (key === "ArrowRight") return direction === "rtl" ? -1 : 1;
  return 0;
}
