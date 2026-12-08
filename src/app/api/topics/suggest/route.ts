import { NextResponse } from "next/server";
import { z } from "zod";
import { suggestTopicsWithLlm } from "@/lib/llm";

export const dynamic = "force-dynamic";

const suggestSchema = z.object({
  companyName: z.string().trim().min(1).max(80),
  useCase: z.enum([
    "thought-leadership",
    "healthcare-wellness",
    "ecommerce-guides",
    "developer-docs",
    "agency-microsite",
    "newsletter-media",
  ]),
  industryHint: z.string().trim().max(180).optional(),
  count: z.number().int().min(1).max(10).optional().default(10),
  provider: z
    .enum(["auto", "pollinations", "gemini", "groq", "openrouter", "custom"])
    .optional()
    .default("auto"),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = suggestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const result = await suggestTopicsWithLlm(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to suggest topics" },
      { status: 500 }
    );
  }
}
