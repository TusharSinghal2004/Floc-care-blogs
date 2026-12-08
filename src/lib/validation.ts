import { z } from "zod";
import { isValidHex } from "./color";

export const createSiteSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters.")
    .max(80, "Company name must be under 80 characters."),
  tagline: z.string().trim().max(200).optional().default(""),
  logoUrl: z
    .string()
    .trim()
    .min(1, "Please upload a logo or enter a logo URL.")
    .refine(
      (val) =>
        val.startsWith("data:image/") ||
        val.startsWith("https://") ||
        val.startsWith("http://") ||
        val.startsWith("/"),
      "Logo must be an uploaded image, http(s) URL, or local asset path."
    ),
  brandColor: z
    .string()
    .trim()
    .refine((val) => isValidHex(val), "Brand color must be a valid hex code like #5746E3."),
  useCase: z.enum([
    "thought-leadership",
    "healthcare-wellness",
    "ecommerce-guides",
    "developer-docs",
    "agency-microsite",
    "newsletter-media",
  ]),
  layoutVariant: z.enum(["editorial", "modern", "minimal"]).default("modern"),
  tone: z
    .enum(["authoritative", "conversational", "technical", "empathetic", "executive"])
    .default("authoritative"),
  targetAudience: z.string().trim().max(200).optional().default(""),
  ctaLabel: z.string().trim().max(60).optional().default(""),
  ctaUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default("")
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "CTA URL must start with http:// or https://"
    ),
  provider: z
    .enum(["auto", "pollinations", "gemini", "groq", "openrouter", "custom"])
    .default("auto"),
  topics: z
    .array(z.string().trim().min(3, "Topic must be at least 3 characters.").max(180))
    .min(1, "Enter at least 1 blog topic.")
    .max(10, "Maximum 10 blog topics allowed per portal."),
});

export const updateSiteSchema = z.object({
  companyName: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().max(200).optional(),
  logoUrl: z.string().trim().min(1).optional(),
  brandColor: z
    .string()
    .trim()
    .refine((val) => isValidHex(val), "Invalid hex color.")
    .optional(),
  layoutVariant: z.enum(["editorial", "modern", "minimal"]).optional(),
  tone: z
    .enum(["authoritative", "conversational", "technical", "empathetic", "executive"])
    .optional(),
  targetAudience: z.string().trim().max(200).optional(),
  ctaLabel: z.string().trim().max(60).optional(),
  ctaUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "CTA URL must start with http:// or https://"
    ),
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  contentMarkdown: z.string().min(10).optional(),
});
