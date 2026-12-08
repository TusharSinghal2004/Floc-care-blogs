import { listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { PortalsListClient } from "@/components/PortalsListClient";

export const dynamic = "force-dynamic";

export default async function PortalsPage() {
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="portals" sitesCount={sites.length} />
      <PortalsListClient initialSites={sites} />
    </div>
  );
}
