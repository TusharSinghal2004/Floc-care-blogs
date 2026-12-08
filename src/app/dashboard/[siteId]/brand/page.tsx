import { notFound } from "next/navigation";
import { getSiteById, listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { BrandSettingsClient } from "@/components/BrandSettingsClient";

export const dynamic = "force-dynamic";

export default async function BrandSettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSiteById(siteId);
  if (!site) notFound();
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="portals" sitesCount={sites.length} />
      <BrandSettingsClient initialSite={site} />
    </div>
  );
}
