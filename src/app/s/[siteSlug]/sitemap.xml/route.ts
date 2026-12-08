import { getSiteBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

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

  const urls = [
    `  <url><loc>${origin}/s/${site.slug}</loc><lastmod>${site.updatedAt}</lastmod></url>`,
    ...site.posts.map(
      (p) =>
        `  <url><loc>${origin}/s/${site.slug}/${p.slug}</loc><lastmod>${p.updatedAt}</lastmod></url>`
    ),
  ].join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
