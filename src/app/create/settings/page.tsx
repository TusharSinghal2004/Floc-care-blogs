import { listSites } from "@/lib/db";
import { getAvailableProviders } from "@/lib/llm";
import { StudioHeader } from "@/components/StudioHeader";
import { StepSettingsClient } from "@/components/StepSettingsClient";

export const dynamic = "force-dynamic";

export default async function CreateSettingsPage() {
  const sites = await listSites();
  const providers = getAvailableProviders();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="create" sitesCount={sites.length} />
      <StepSettingsClient providers={providers} />
    </div>
  );
}
