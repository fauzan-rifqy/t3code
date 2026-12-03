import { describe, expect, it } from "vite-plus/test";

import {
  derivedThreadTagColor,
  resolveThreadTagColor,
  THREAD_TAG_COLORS,
  threadTagPaletteEntry,
} from "./threadTagColors.ts";

type Rgb = readonly [number, number, number];

function parseColor(value: string): { readonly rgb: Rgb; readonly alpha: number } {
  if (value.startsWith("#")) {
    const hex = Number.parseInt(value.slice(1), 16);
    return { rgb: [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], alpha: 1 };
  }
  const [r, g, b, a] = value
    .slice(value.indexOf("(") + 1, -1)
    .split(",")
    .map(Number);
  return { rgb: [r!, g!, b!], alpha: a! };
}

function over(foreground: string, background: string): Rgb {
  const top = parseColor(foreground);
  const bottom = parseColor(background).rgb;
  return [0, 1, 2].map(
    (channel) => top.rgb[channel]! * top.alpha + bottom[channel]! * (1 - top.alpha),
  ) as unknown as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

// The web sidebar's normal, hover and selected row backgrounds.
const SIDEBAR_BACKGROUNDS = {
  light: ["#eeeef1", "#e5e5ee", "#dedee8"],
  dark: ["#232938", "#2f334e", "#393b5e"],
} as const;

describe("thread tag palette", () => {
  it("has seven hues in three shades", () => {
    expect(THREAD_TAG_COLORS).toHaveLength(21);
    expect(
      new Set(THREAD_TAG_COLORS.map((color) => threadTagPaletteEntry(color).swatch)).size,
    ).toBe(21);
  });

  it("draws marks on every swatch at 3:1 or better", () => {
    for (const color of THREAD_TAG_COLORS) {
      const entry = threadTagPaletteEntry(color);
      const ratio = contrast(parseColor(entry.onSwatch).rgb, parseColor(entry.swatch).rgb);
      expect(ratio, color).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(["light", "dark"] as const)("keeps chip text at 4.5:1 in the %s theme", (theme) => {
    for (const color of THREAD_TAG_COLORS) {
      const chip = threadTagPaletteEntry(color)[theme];
      for (const background of SIDEBAR_BACKGROUNDS[theme]) {
        const ratio = contrast(parseColor(chip.text).rgb, over(chip.tint, background));
        expect(ratio, `${color} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("thread tag colours", () => {
  it("derives the same colour for the same name", () => {
    expect(derivedThreadTagColor("legacy")).toBe(derivedThreadTagColor("legacy"));
    expect(THREAD_TAG_COLORS).toContain(derivedThreadTagColor("legacy"));
  });

  it("prefers the recorded colour over the derived one", () => {
    const recorded = new Map([["legacy", "teal-deep" as const]]);
    expect(resolveThreadTagColor("legacy", recorded)).toBe("teal-deep");
    expect(resolveThreadTagColor("other", recorded)).toBe(derivedThreadTagColor("other"));
  });
});
