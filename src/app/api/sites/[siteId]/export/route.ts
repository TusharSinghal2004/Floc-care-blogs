import { NextResponse } from "next/server";
import { getSiteById } from "@/lib/db";
import { buildStaticSiteZip } from "@/lib/static-export";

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
