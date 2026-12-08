import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteBySlug } from "@/lib/db";
import { deriveBrandPalette } from "@/lib/color";
import { HostedBrandHeader } from "@/components/HostedBrandHeader";
import { HostedBrandFooter } from "@/components/HostedBrandFooter";
import { HubFilterClient } from "@/components/HubFilterClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteSlug: string }>;
}): Promise<Metadata> {
  const { siteSlug } = await params;
  const site = await getSiteBySlug(siteSlug);
  if (!site) return { title: "Portal Not Found" };

  return {
    title: `${site.companyName} — Blog`,
    description:
      site.tagline ||
      `Articles and guides published by ${site.companyName}.`,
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
  if (!site) notFound();

  const palette = deriveBrandPalette(site.brandColor);

  return (
    <div
      className="min-h-screen bg-slate-50"
      style={
        {
          "--brand": palette.hex,
          "--brand-dark": palette.darkHex,
          "--brand-tint-50": palette.tint50,
          "--brand-tint-100": palette.tint100,
        } as React.CSSProperties
      }
    >
      <HostedBrandHeader site={site} />

      <section
        className="text-white"
        style={{ background: palette.gradientBg }}
      >
        <div className="w-full px-6 py-14 sm:px-10 sm:py-16 lg:px-14">
          <h1
            className={`max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl ${
              site.layoutVariant === "editorial" ? "font-serif" : ""
            }`}
          >
            {site.companyName} Blog
          </h1>
          {site.tagline && (
            <p className="mt-3 max-w-2xl text-base text-white/90">
              {site.tagline}
            </p>
          )}
        </div>
      </section>

      <main className="w-full px-6 py-10 sm:px-10 lg:px-14">
        <HubFilterClient
          siteSlug={site.slug}
          brandColor={site.brandColor}
          layoutVariant={site.layoutVariant}
          posts={site.posts}
        />
      </main>

      <HostedBrandFooter site={site} />
    </div>
  );
}
