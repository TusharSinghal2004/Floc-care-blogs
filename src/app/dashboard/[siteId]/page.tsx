import { notFound } from "next/navigation";
import { getSiteById, listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { MissionControlClient } from "@/components/MissionControlClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ autostart?: string }>;
}) {
  const { siteId } = await params;
  const { autostart } = await searchParams;
  const site = await getSiteById(siteId);
  if (!site) notFound();
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="portals" sitesCount={sites.length} />
      <MissionControlClient
        initialSite={site}
        autostart={autostart === "1"}
      />
    </div>
  );
}
