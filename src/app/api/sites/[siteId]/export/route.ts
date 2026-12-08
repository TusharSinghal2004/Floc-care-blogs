import { NextResponse } from "next/server";
import { getSiteById } from "@/lib/db";
import { buildStaticSiteZip } from "@/lib/static-export";
import type { SiteWithPosts } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await context.params;
  const site = await getSiteById(siteId);
  if (!site) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  const zipBuffer = await buildStaticSiteZip(site);
  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${site.slug}-blog-portal.zip"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { site?: SiteWithPosts };
    if (!body?.site || !Array.isArray(body.site.posts)) {
      return NextResponse.json({ error: "Missing site payload" }, { status: 400 });
    }
    const zipBuffer = await buildStaticSiteZip(body.site);
    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${body.site.slug}-blog-portal.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
