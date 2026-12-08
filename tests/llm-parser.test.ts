import { describe, expect, it } from "vitest";
import { parseGeneratedArticle } from "@/lib/llm";

describe("LLM article parser", () => {
  it("extracts TITLE, META, and strips outer fences or duplicate H1", () => {
    const raw = `\`\`\`markdown
TITLE: Preventive Care That Scales
META: A practical guide to modern preventive healthcare routines.
---
# Preventive Care That Scales

## Why Prevention Matters
Preventive medicine saves lives and reduces costs.
\`\`\``;

    const parsed = parseGeneratedArticle(raw, "Fallback Topic");
    expect(parsed.title).toBe("Preventive Care That Scales");
    expect(parsed.metaDescription).toBe(
      "A practical guide to modern preventive healthcare routines."
    );
    expect(parsed.contentMarkdown).toMatch(/^## Why Prevention Matters/);
  });

  it("falls back gracefully when headers are omitted", () => {
    const parsed = parseGeneratedArticle(
      "## Section One\n\nBody text here.",
      "My Fallback Topic"
    );
    expect(parsed.title).toBe("My Fallback Topic");
    expect(parsed.contentMarkdown).toContain("## Section One");
  });
});
