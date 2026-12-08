import { listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { StepBrandClient } from "@/components/StepBrandClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const sites = listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="create" sitesCount={sites.length} />
      <StepBrandClient />
    </div>
  );
}
