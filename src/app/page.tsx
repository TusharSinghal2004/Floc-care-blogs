import { listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { StepBrandClient } from "@/components/StepBrandClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="create" sitesCount={sites.length} />
      <StepBrandClient />
    </div>
  );
}
