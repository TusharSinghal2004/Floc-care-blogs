export interface BrandPalette {
  hex: string;
  rgb: string;
  contrastText: "#ffffff" | "#0f172a";
  hoverHex: string;
  darkHex: string;
  tint50: string;
  tint100: string;
  tint200: string;
  gradientBg: string;
}

const HEX_REGEX = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

/**
 * Validates and normalizes a hex color string to uppercase #RRGGBB format.
 */
export function normalizeHex(input: string): string {
  const trimmed = input.trim();
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (!HEX_REGEX.test(withHash)) {
    throw new Error(`Invalid hex color: "${input}". Expected #RRGGBB format.`);
  }
  if (withHash.length === 4) {
    const r = withHash[1];
    const g = withHash[2];
    const b = withHash[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return withHash.toUpperCase();
}

export function isValidHex(input: string): boolean {
  try {
    normalizeHex(input);
    return true;
  } catch {
    return false;
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  const int = parseInt(norm.slice(1), 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function mixColors(
  base: { r: number; g: number; b: number },
  target: { r: number; g: number; b: number },
  weight: number
): string {
  return rgbToHex(
    base.r * (1 - weight) + target.r * weight,
    base.g * (1 - weight) + target.g * weight,
    base.b * (1 - weight) + target.b * weight
  );
}

/**
 * Computes WCAG 2.1 relative luminance and picks white or slate-900 for crisp legibility.
 */
export function getContrastText(hex: string): "#ffffff" | "#0f172a" {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.38 ? "#0f172a" : "#ffffff";
}

/**
 * Generates a cohesive, WCAG-aware UI palette from a single user-provided brand hex color.
 */
export function deriveBrandPalette(inputHex: string): BrandPalette {
  const hex = isValidHex(inputHex) ? normalizeHex(inputHex) : "#5746E3";
  const rgbObj = hexToRgb(hex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 10, g: 15, b: 28 };

  const darkHex = mixColors(rgbObj, black, 0.24);
  const hoverHex = mixColors(rgbObj, black, 0.14);
  const tint50 = mixColors(rgbObj, white, 0.94);
  const tint100 = mixColors(rgbObj, white, 0.87);
  const tint200 = mixColors(rgbObj, white, 0.74);

  return {
    hex,
    rgb: `${rgbObj.r}, ${rgbObj.g}, ${rgbObj.b}`,
    contrastText: getContrastText(hex),
    hoverHex,
    darkHex,
    tint50,
    tint100,
    tint200,
    gradientBg: `linear-gradient(135deg, ${hex} 0%, ${darkHex} 100%)`,
  };
}

export const COLOR_SWATCHES = [
  { name: "FlocCare Indigo", hex: "#5746E3" },
  { name: "Emerald Pulse", hex: "#059669" },
  { name: "Ocean Cobalt", hex: "#0284C7" },
  { name: "Crimson Editorial", hex: "#DC2626" },
  { name: "Amber Craft", hex: "#D97706" },
  { name: "Obsidian Violet", hex: "#7C3AED" },
  { name: "Teal Clinical", hex: "#0D9488" },
  { name: "Midnight Slate", hex: "#1E293B" },
];
