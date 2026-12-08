import type { Metadata } from "next";
import { getSiteBySlug } from "@/lib/db";
import { HostedHubView } from "@/components/HostedHubView";
import { ClientHostedHub } from "@/components/ClientHostedHub";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteSlug: string }>;
}): Promise<Metadata> {
  const { siteSlug } = await params;
  const site = await getSiteBySlug(siteSlug);
  if (!site) return { title: "Blog Hub" };

  return {
    title: `${site.companyName} — Blog`,
    description:
      site.tagline || `Articles and guides published by ${site.companyName}.`,
    icons: {
      icon: site.logoUrl,
    },
    openGraph: {
      title: `${site.companyName} — Blog`,
      description:
        site.tagline || `Articles published by ${site.companyName}.`,
      type: "website",
    },
  };
}

export default async function HostedSiteHubPage({
  params,
}: {
  params: Promise<{ siteSlug: string }>;
}) {
  const { siteSlug } = await params;
  const site = await getSiteBySlug(siteSlug);
  const allDone =
    site && site.posts.length > 0 && site.posts.every((p) => p.status === "completed");

  if (!allDone) {
    return <ClientHostedHub siteSlug={siteSlug} serverSite={site} />;
  }
  return <HostedHubView site={site} />;
}
