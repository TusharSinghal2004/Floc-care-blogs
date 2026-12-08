import { marked } from "marked";

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "post";
}

export function countWords(text: string): number {
  const plain = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~`\[\]()!|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").filter(Boolean).length;
}

export function estimateReadingTime(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 210));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders markdown to clean HTML with deterministic heading IDs and extracts a Table of Contents.
 */
export function renderMarkdownWithToc(markdown: string): {
  html: string;
  toc: TocItem[];
} {
  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();

  const uniqueId = (text: string) => {
    const base = slugify(text);
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const renderer = new marked.Renderer();

  renderer.heading = ({ tokens, depth }) => {
    const renderedInline = marked.Parser.parseInline(tokens);
    const plainText = renderedInline.replace(/<[^>]+>/g, "").trim();
    const id = uniqueId(plainText);
    if (depth === 2 || depth === 3) {
      toc.push({ id, text: plainText, level: depth });
    }
    return `<h${depth} id="${escapeHtml(id)}">${renderedInline}</h${depth}>\n`;
  };

  // Strip raw HTML tags from LLM output for XSS safety while keeping markdown formatting crisp.
  renderer.html = ({ text }) => {
    return escapeHtml(text);
  };

  renderer.link = ({ href, title, tokens }) => {
    const label = marked.Parser.parseInline(tokens);
    const safeHref =
      href && /^(https?:\/\/|\/|#)/i.test(href) ? escapeHtml(href) : "#";
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    const external =
      safeHref.startsWith("http")
        ? ' target="_blank" rel="noopener noreferrer"'
        : "";
    return `<a href="${safeHref}"${titleAttr}${external}>${label}</a>`;
  };

  const html = marked.parse(markdown, {
    renderer,
    gfm: true,
    breaks: false,
  }) as string;

  return { html, toc };
}

/**
 * Generates a neat SVG data URI or inline fallback logo from company initials + brand color.
 */
export function generateMonogramLogoDataUri(
  companyName: string,
  brandColor: string
): string {
  const words = companyName.trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : (words[0]?.slice(0, 2) || "BP").toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${brandColor}"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#g)"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="52" font-weight="700" letter-spacing="-1">${escapeHtml(initials)}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
