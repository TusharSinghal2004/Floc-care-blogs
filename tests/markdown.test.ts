import { describe, expect, it } from "vitest";
import {
  countWords,
  estimateReadingTime,
  renderMarkdownWithToc,
  slugify,
} from "@/lib/markdown";

describe("Markdown and slug utilities", () => {
  it("slugifies arbitrary topic titles cleanly", () => {
    expect(slugify("How AI Workflows Are Redefining 2026!")).toBe(
      "how-ai-workflows-are-redefining-2026"
    );
  });

  it("counts words accurately while ignoring markdown symbols", () => {
    const sample =
      "## Heading Here\n\nThis is a **bold** statement with [a link](https://example.com) and `code` inside.";
    expect(countWords(sample)).toBe(13);
    expect(estimateReadingTime(1050)).toBe(5);
  });

  it("renders markdown with TOC and escapes raw HTML scripts", () => {
    const md = [
      "## First Section",
      "Paragraph with <script>alert(1)</script> inside.",
      "### Sub Point",
      "More text.",
    ].join("\n\n");

    const { html, toc } = renderMarkdownWithToc(md);
    expect(toc).toEqual([
      { id: "first-section", text: "First Section", level: 2 },
      { id: "sub-point", text: "Sub Point", level: 3 },
    ]);
    expect(html).toContain('id="first-section"');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
