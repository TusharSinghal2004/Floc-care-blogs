import { getSiteBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  req: Request,
  context: { params: Promise<{ siteSlug: string }> }
) {
  const { siteSlug } = await context.params;
  const site = await getSiteBySlug(siteSlug);
  if (!site) {
    return new Response("Not found", { status: 404 });
  }

  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;

  const items = site.posts
    .filter((p) => p.status === "completed")
    .map(
      (p) => `    <item>
      <title>${escXml(p.title)}</title>
      <link>${origin}/s/${site.slug}/${p.slug}</link>
      <guid>${origin}/s/${site.slug}/${p.slug}</guid>
      <description>${escXml(p.metaDescription)}</description>
      <pubDate>${new Date(p.updatedAt).toUTCString()}</pubDate>
    </item>`
    )
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escXml(site.companyName)} Blog</title>
    <link>${origin}/s/${site.slug}</link>
    <description>${escXml(site.tagline || `Editorial hub for ${site.companyName}`)}</description>
${items}
  </channel>
</rss>`;

  return new Response(rss, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
