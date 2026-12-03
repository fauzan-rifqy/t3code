import { ThreadTagColor } from "@t3tools/contracts";

export const THREAD_TAG_HUES = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
] as const;
export type ThreadTagHue = (typeof THREAD_TAG_HUES)[number];
export const THREAD_TAG_SHADES = ["light", "mid", "deep"] as const;
export type ThreadTagShade = (typeof THREAD_TAG_SHADES)[number];

export const THREAD_TAG_COLORS: ReadonlyArray<ThreadTagColor> = ThreadTagColor.literals;

export interface ThreadTagChipColors {
  /** Translucent, so the chip follows the row's hover and selected backgrounds. */
  readonly tint: string;
  readonly text: string;
}

export interface ThreadTagPaletteEntry {
  readonly hue: ThreadTagHue;
  readonly shade: ThreadTagShade;
  readonly swatch: string;
  /** A mark drawn on the swatch itself, such as the picker's tick. */
  readonly onSwatch: string;
  readonly light: ThreadTagChipColors;
  readonly dark: ThreadTagChipColors;
}

// Tailwind 300/500/700 swatches; chip text is the hue's 900 on light and 100 on dark.
const HUE_VALUES: Record<
  ThreadTagHue,
  {
    readonly swatches: readonly [string, string, string];
    readonly darkest: string;
    readonly lightest: string;
  }
> = {
  red: { swatches: ["#fca5a5", "#ef4444", "#b91c1c"], darkest: "#7f1d1d", lightest: "#fee2e2" },
  orange: { swatches: ["#fdba74", "#f97316", "#c2410c"], darkest: "#7c2d12", lightest: "#ffedd5" },
  yellow: { swatches: ["#fde047", "#eab308", "#a16207"], darkest: "#713f12", lightest: "#fef9c3" },
  green: { swatches: ["#86efac", "#22c55e", "#15803d"], darkest: "#14532d", lightest: "#dcfce7" },
  teal: { swatches: ["#5eead4", "#14b8a6", "#0f766e"], darkest: "#134e4a", lightest: "#ccfbf1" },
  blue: { swatches: ["#93c5fd", "#3b82f6", "#1d4ed8"], darkest: "#1e3a8a", lightest: "#dbeafe" },
  purple: { swatches: ["#c4b5fd", "#8b5cf6", "#6d28d9"], darkest: "#4c1d95", lightest: "#ede9fe" },
};
// Pale swatches need more tint to read as their colour; the contrast test bounds all of these.
const LIGHT_TINT_ALPHA: Record<ThreadTagShade, number> = { light: 0.5, mid: 0.2, deep: 0.16 };
const DARK_TINT_ALPHA: Record<ThreadTagShade, number> = { light: 0.24, mid: 0.28, deep: 0.4 };

function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const linear = channel / 255;
    return linear <= 0.03928 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

function paletteEntry(color: ThreadTagColor): ThreadTagPaletteEntry {
  const [hue, shade] = color.split("-") as [ThreadTagHue, ThreadTagShade];
  const values = HUE_VALUES[hue];
  const swatch = values.swatches[THREAD_TAG_SHADES.indexOf(shade)]!;
  return {
    hue,
    shade,
    swatch,
    onSwatch:
      contrast("#ffffff", swatch) >= contrast(values.darkest, swatch) ? "#ffffff" : values.darkest,
    light: { tint: rgba(swatch, LIGHT_TINT_ALPHA[shade]), text: values.darkest },
    dark: { tint: rgba(swatch, DARK_TINT_ALPHA[shade]), text: values.lightest },
  };
}

const PALETTE = new Map(THREAD_TAG_COLORS.map((color) => [color, paletteEntry(color)]));

export function threadTagPaletteEntry(color: ThreadTagColor): ThreadTagPaletteEntry {
  return PALETTE.get(color)!;
}

/** FNV-1a over UTF-16 code units, so every client derives the same colour for a name. */
export function derivedThreadTagColor(tag: string): ThreadTagColor {
  let hash = 0x811c9dc5;
  for (let index = 0; index < tag.length; index += 1) {
    hash ^= tag.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return THREAD_TAG_COLORS[hash % THREAD_TAG_COLORS.length]!;
}

export function resolveThreadTagColor(
  tag: string,
  recorded: ReadonlyMap<string, ThreadTagColor>,
): ThreadTagColor {
  return recorded.get(tag) ?? derivedThreadTagColor(tag);
}
