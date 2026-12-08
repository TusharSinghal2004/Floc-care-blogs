import { listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { StepTopicsClient } from "@/components/StepTopicsClient";

export const dynamic = "force-dynamic";

export default async function CreateTopicsPage() {
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="create" sitesCount={sites.length} />
      <StepTopicsClient />
    </div>
  );
}
