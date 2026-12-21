function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].every((n) => !Number.isNaN(n))) return [r, g, b];
  }
  return null;
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/**
 * Derives rich light-mode atmospheric stops from the active primary color.
 * Keeps upper stops crisp white/off-white and lower stops saturated blue-navy.
 */
export function mixLightAtmosphere(hex: string, weight: number): string {
  const rgb = parseHex(hex) || [16, 28, 61];
  const maxC = Math.max(rgb[0], rgb[1], rgb[2], 1);
  // Boost blue/primary chroma in mid-tones so navy (#101C3D) transitions through
  // luminous atmospheric blue (#6F88B6 / #B9CBE9) rather than dull grey.
  const midTarget: [number, number, number] = [
    Math.min(255, Math.round(rgb[0] + (rgb[0] / maxC) * 48)),
    Math.min(255, Math.round(rgb[1] + (rgb[1] / maxC) * 68)),
    Math.min(255, Math.round(rgb[2] + (rgb[2] / maxC) * 112)),
  ];
  // Deeper anchor for the bottom 75-100%
  const deepTarget: [number, number, number] = [
    Math.min(255, Math.round(rgb[0] * 1.45)),
    Math.min(255, Math.round(rgb[1] * 1.65)),
    Math.min(255, Math.round(rgb[2] * 1.85)),
  ];
  const target =
    weight > 0.45
      ? [
          Math.round(midTarget[0] * (1 - (weight - 0.45) * 1.6) + deepTarget[0] * ((weight - 0.45) * 1.6)),
          Math.round(midTarget[1] * (1 - (weight - 0.45) * 1.6) + deepTarget[1] * ((weight - 0.45) * 1.6)),
          Math.round(midTarget[2] * (1 - (weight - 0.45) * 1.6) + deepTarget[2] * ((weight - 0.45) * 1.6)),
        ]
      : midTarget;

  const base: [number, number, number] = [252, 253, 255];
  const r = Math.max(0, Math.min(255, Math.round(base[0] * (1 - weight) + target[0] * weight)));
  const g = Math.max(0, Math.min(255, Math.round(base[1] * (1 - weight) + target[1] * weight)));
  const b = Math.max(0, Math.min(255, Math.round(base[2] * (1 - weight) + target[2] * weight)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Derives rich dark-mode atmospheric stops from the active dark primary color.
 * Transitions from deep charcoal (#090B0A) through forest green to rich bottom illumination.
 */
export function mixDarkAtmosphere(hex: string, weight: number): string {
  const rgb = parseHex(hex) || [183, 255, 99];
  // Temper neon primary into rich deep forest/emerald illumination at lower stops
  const forestTarget: [number, number, number] = [
    Math.round(rgb[0] * 0.24),
    Math.round(rgb[1] * 0.46),
    Math.round(rgb[2] * 0.34),
  ];
  const base: [number, number, number] = [9, 11, 10];
  const r = Math.max(0, Math.min(255, Math.round(base[0] * (1 - weight) + forestTarget[0] * weight)));
  const g = Math.max(0, Math.min(255, Math.round(base[1] * (1 - weight) + forestTarget[1] * weight)));
  const b = Math.max(0, Math.min(255, Math.round(base[2] * (1 - weight) + forestTarget[2] * weight)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
