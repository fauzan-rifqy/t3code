import { describe, expect, it } from "vite-plus/test";

import {
  BUILT_IN_THEME_IDS,
  RESERVED_THEME_IDS,
  STANDARD_DARK_THEME_COLORS,
  STANDARD_LIGHT_THEME_COLORS,
  THEME_COLOR_ROLES,
  type ThemeColorRole,
  type ThemeColors,
} from "./themePalettes.ts";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].toSorted(
    (left, right) => right - left,
  );
  return (lighter! + 0.05) / (darker! + 0.05);
}

const palettes: ReadonlyArray<readonly [string, ThemeColors]> = [
  ["light", STANDARD_LIGHT_THEME_COLORS],
  ["dark", STANDARD_DARK_THEME_COLORS],
];

// Text roles and the surfaces they are drawn on.
const TEXT_ON_SURFACES: ReadonlyArray<readonly [ThemeColorRole, ReadonlyArray<ThemeColorRole>]> = [
  ["text", ["canvas", "surface", "surfaceOverlay", "secondary", "accentSurface"]],
  ["textMuted", ["canvas", "surface", "surfaceOverlay"]],
  ["mutedForeground", ["muted", "canvas", "surface"]],
  ["secondaryLabel", ["canvas", "surface"]],
  ["sidebarForeground", ["sidebar", "sidebarRowSelected", "sidebarRowHover"]],
  ["sidebarMutedForeground", ["sidebar"]],
  ["accentForeground", ["accent"]],
  ["messageForeground", ["messageSurface"]],
  ["errorForeground", ["canvas", "surface"]],
  ["warningForeground", ["canvas", "surface"]],
  ["updateForeground", ["canvas", "updateSurface"]],
  ["codeForeground", ["codeBackground"]],
  ["toolbarForeground", ["toolbar"]],
];

describe("standard Ofiniti palettes", () => {
  it.each(palettes)("sets every color role in %s as a hex color", (_name, colors) => {
    for (const role of THEME_COLOR_ROLES) {
      expect(colors[role], role).toMatch(/^#[0-9a-f]{6}$/u);
    }
  });

  it.each(palettes)("keeps text readable on the surfaces it sits on in %s", (_name, colors) => {
    for (const [text, surfaces] of TEXT_ON_SURFACES) {
      for (const surface of surfaces) {
        expect(
          contrast(colors[text], colors[surface]),
          `${text} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(palettes)(
    "keeps the focus ring visible and button labels readable in %s",
    (_n, colors) => {
      expect(contrast(colors.focus, colors.canvas)).toBeGreaterThanOrEqual(3);
      expect(contrast(colors.messageAction, colors.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(colors.messageActionForeground, colors.messageAction)).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );

  it("uses Ofiniti's brand purple and navy canvas", () => {
    expect(STANDARD_LIGHT_THEME_COLORS.focus).toBe("#7772f1");
    expect(STANDARD_LIGHT_THEME_COLORS.messageAction).toBe("#645eef");
    expect(STANDARD_DARK_THEME_COLORS.canvas).toBe("#171e22");
    expect(STANDARD_DARK_THEME_COLORS.sidebar).toBe("#232938");
  });
});

describe("retired T3 Chat theme", () => {
  it("is no longer built in but stays reserved", () => {
    expect((BUILT_IN_THEME_IDS as ReadonlyArray<string>).includes("t3-chat")).toBe(false);
    expect(RESERVED_THEME_IDS.has("t3-chat")).toBe(true);
    expect(RESERVED_THEME_IDS.has("t3-chat-dark")).toBe(true);
  });
});
