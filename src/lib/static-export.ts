import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import type { PostRecord, SiteWithPosts } from "./types";
import { deriveBrandPalette } from "./color";
import { renderMarkdownWithToc } from "./markdown";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveLogoForStaticBundle(logoUrl: string): string {
  if (logoUrl.startsWith("/")) {
    const localPath = path.join(process.cwd(), "public", logoUrl.replace(/^\/+/, ""));
    if (fs.existsSync(localPath)) {
      const ext = path.extname(localPath).toLowerCase();
      const mime =
        ext === ".svg"
          ? "image/svg+xml"
          : ext === ".png"
            ? "image/png"
            : ext === ".webp"
              ? "image/webp"
              : "image/jpeg";
      const b64 = fs.readFileSync(localPath).toString("base64");
      return `data:${mime};base64,${b64}`;
    }
  }
  return logoUrl;
}

function buildStaticCss(brandColor: string, layout: SiteWithPosts["layoutVariant"]): string {
  const palette = deriveBrandPalette(brandColor);
  const headingFont =
    layout === "editorial"
      ? "'Georgia', 'Times New Roman', serif"
      : "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

  return `:root {
  --brand: ${palette.hex};
  --brand-hover: ${palette.hoverHex};
  --brand-dark: ${palette.darkHex};
  --brand-tint-50: ${palette.tint50};
  --brand-tint-100: ${palette.tint100};
  --brand-tint-200: ${palette.tint200};
  --brand-contrast: ${palette.contrastText};
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: #0f172a;
  background: #f8fafc;
  line-height: 1.7;
}
a { color: var(--brand); text-decoration: none; }
a:hover { text-decoration: underline; }
.site-header {
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  position: sticky;
  top: 0;
  z-index: 20;
}
.header-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 14px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand-link {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #0f172a;
  font-weight: 700;
  font-size: 1.125rem;
}
.brand-link:hover { text-decoration: none; }
.brand-logo {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  object-fit: cover;
  border: 1px solid #e2e8f0;
}
.cta-btn {
  display: inline-block;
  padding: 9px 18px;
  border-radius: 10px;
  background: var(--brand);
  color: var(--brand-contrast);
  font-weight: 600;
  font-size: 0.875rem;
}
.cta-btn:hover { background: var(--brand-hover); text-decoration: none; }
.hero {
  background: ${palette.gradientBg};
  color: #ffffff;
  padding: 56px 24px;
}
.hero-inner { max-width: 1120px; margin: 0 auto; }
.hero h1 {
  font-family: ${headingFont};
  font-size: clamp(1.9rem, 4vw, 3rem);
  margin: 0 0 12px;
  line-height: 1.15;
}
.hero p { max-width: 680px; opacity: 0.92; margin: 0; font-size: 1.1rem; }
.container { max-width: 1120px; margin: 0 auto; padding: 40px 24px; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 24px;
}
.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.card:hover { transform: translateY(-2px); border-color: var(--brand); }
.badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--brand-tint-100);
  color: var(--brand-dark);
  font-size: 0.75rem;
  font-weight: 600;
}
.card h2 {
  font-family: ${headingFont};
  font-size: 1.25rem;
  line-height: 1.35;
  margin: 12px 0 8px;
  color: #0f172a;
}
.card p { color: #475569; font-size: 0.94rem; margin: 0 0 16px; }
.article-wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 36px 24px 64px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 290px;
  gap: 40px;
}
@media (max-width: 900px) {
  .article-wrap { grid-template-columns: 1fr; }
}
.article-main {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: clamp(24px, 4vw, 48px);
}
.article-main h1 {
  font-family: ${headingFont};
  font-size: clamp(1.85rem, 3.5vw, 2.65rem);
  line-height: 1.18;
  margin: 14px 0 16px;
}
.article-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  color: #64748b;
  font-size: 0.875rem;
  padding-bottom: 24px;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 28px;
}
.prose h2 {
  font-family: ${headingFont};
  font-size: 1.55rem;
  margin: 2rem 0 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid #f1f5f9;
}
.prose h3 { font-size: 1.2rem; margin: 1.4rem 0 0.5rem; color: #1e293b; }
.prose p { margin: 0 0 1.15rem; color: #334155; }
.prose ul, .prose ol { margin: 0 0 1.25rem; padding-left: 1.4rem; color: #334155; }
.prose li { margin-bottom: 0.45rem; }
.prose blockquote {
  margin: 1.5rem 0;
  padding: 16px 20px;
  border-left: 4px solid var(--brand);
  background: var(--brand-tint-50);
  border-radius: 0 12px 12px 0;
  color: #1e293b;
  font-style: italic;
}
.prose pre {
  background: #0f172a;
  color: #e2e8f0;
  padding: 16px;
  border-radius: 12px;
  overflow-x: auto;
}
.sidebar-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
}
.sidebar-box h3 { margin: 0 0 12px; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
.toc-list { list-style: none; padding: 0; margin: 0; font-size: 0.88rem; }
.toc-list li { margin-bottom: 8px; }
.toc-list li.sub { padding-left: 14px; font-size: 0.83rem; }
.site-footer {
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 28px 24px;
  text-align: center;
  color: #64748b;
  font-size: 0.875rem;
}`;
}

function buildHeader(site: SiteWithPosts, logoSrc: string, homeHref: string): string {
  const ctaHtml =
    site.ctaLabel && site.ctaUrl
      ? `<a class="cta-btn" href="${esc(site.ctaUrl)}" target="_blank" rel="noopener noreferrer">${esc(site.ctaLabel)}</a>`
      : `<a class="cta-btn" href="${homeHref}">All Articles (${site.posts.length})</a>`;

  return `<header class="site-header">
  <div class="header-inner">
    <a class="brand-link" href="${homeHref}">
      <img class="brand-logo" src="${esc(logoSrc)}" alt="${esc(site.companyName)} logo" />
      <span>${esc(site.companyName)}</span>
    </a>
    ${ctaHtml}
  </div>
</header>`;
}

export async function buildStaticSiteZip(site: SiteWithPosts): Promise<Buffer> {
  const zip = new JSZip();
  const logoSrc = resolveLogoForStaticBundle(site.logoUrl);
  const css = buildStaticCss(site.brandColor, site.layoutVariant);
  zip.file("styles.css", css);

  const completedPosts = site.posts.filter((p) => p.contentMarkdown.trim().length > 0);
  const cardsHtml = site.posts
    .map(
      (post) => `<article class="card">
  <div>
    <span class="badge">Article ${post.position} · ${post.wordCount} words</span>
    <h2><a href="${esc(post.slug)}.html">${esc(post.title)}</a></h2>
    <p>${esc(post.metaDescription || `Comprehensive article exploring ${post.topic}.`)}</p>
  </div>
  <a href="${esc(post.slug)}.html" style="font-weight:600;font-size:0.9rem;">Read article →</a>
</article>`
    )
    .join("\n");

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(site.companyName)} — Editorial Hub</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  ${buildHeader(site, logoSrc, "index.html")}
  <section class="hero">
    <div class="hero-inner">
      <h1>${esc(site.companyName)} Knowledge Hub</h1>
      <p>${esc(site.tagline || `Explore ${site.posts.length} in-depth articles curated for ${site.targetAudience || "our readers"}.`)}</p>
    </div>
  </section>
  <main class="container">
    <div class="grid">${cardsHtml}</div>
  </main>
  <footer class="site-footer">
    © ${new Date().getFullYear()} ${esc(site.companyName)} · ${completedPosts.length} Published Articles
  </footer>
</body>
</html>`;

  zip.file("index.html", indexHtml);

  for (const post of site.posts) {
    zip.file(`${post.slug}.html`, buildStaticPostHtml(site, post, logoSrc));
  }

  const sitemapUrls = [
    `  <url><loc>index.html</loc></url>`,
    ...site.posts.map((p) => `  <url><loc>${esc(p.slug)}.html</loc></url>`),
  ].join("\n");

  zip.file(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>`
  );

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

function buildStaticPostHtml(
  site: SiteWithPosts,
  post: PostRecord,
  logoSrc: string
): string {
  const { html, toc } = renderMarkdownWithToc(
    post.contentMarkdown || "_Article content pending generation._"
  );
  const tocHtml =
    toc.length > 0
      ? `<div class="sidebar-box">
  <h3>Table of Contents</h3>
  <ul class="toc-list">
    ${toc
      .map(
        (item) =>
          `<li class="${item.level === 3 ? "sub" : ""}"><a href="#${esc(item.id)}">${esc(item.text)}</a></li>`
      )
      .join("\n    ")}
  </ul>
</div>`
      : "";

  const otherLinks = site.posts
    .filter((p) => p.id !== post.id)
    .map((p) => `<li><a href="${esc(p.slug)}.html">${esc(p.title)}</a></li>`)
    .join("\n    ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(post.title)} | ${esc(site.companyName)}</title>
  <meta name="description" content="${esc(post.metaDescription)}" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  ${buildHeader(site, logoSrc, "index.html")}
  <div class="article-wrap">
    <main class="article-main">
      <a href="index.html" style="font-size:0.88rem;font-weight:600;">← Back to ${esc(site.companyName)} Hub</a>
      <h1>${esc(post.title)}</h1>
      <div class="article-meta">
        <span>${post.wordCount} words</span>
        <span>·</span>
        <span>${post.readingTimeMinutes} min read</span>
        <span>·</span>
        <span>Topic: ${esc(post.topic)}</span>
      </div>
      <div class="prose">${html}</div>
    </main>
    <aside>
      ${tocHtml}
      <div class="sidebar-box">
        <h3>More from ${esc(site.companyName)}</h3>
        <ul class="toc-list">${otherLinks}</ul>
      </div>
    </aside>
  </div>
  <footer class="site-footer">
    © ${new Date().getFullYear()} ${esc(site.companyName)} · Powered by BrandPress AI
  </footer>
</body>
</html>`;
}
