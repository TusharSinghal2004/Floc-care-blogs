import { describe, expect, it } from "vitest";
import {
  deriveBrandPalette,
  getContrastText,
  isValidHex,
  normalizeHex,
} from "@/lib/color";

describe("Brand color engine", () => {
  it("normalizes 3-digit and lowercase hex codes", () => {
    expect(normalizeHex("abc")).toBe("#AABBCC");
    expect(normalizeHex("#5746e3")).toBe("#5746E3");
    expect(isValidHex("#059669")).toBe(true);
    expect(isValidHex("not-a-color")).toBe(false);
  });

  it("picks WCAG-readable contrast text for dark and light hex colors", () => {
    expect(getContrastText("#5746E3")).toBe("#ffffff");
    expect(getContrastText("#0F172A")).toBe("#ffffff");
    expect(getContrastText("#FDE047")).toBe("#0f172a");
    expect(getContrastText("#FFFFFF")).toBe("#0f172a");
  });

  it("derives full palette tints and gradient from a hex color", () => {
    const palette = deriveBrandPalette("#5746e3");
    expect(palette.hex).toBe("#5746E3");
    expect(palette.tint50).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.darkHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.gradientBg).toContain("#5746E3");
  });
});
