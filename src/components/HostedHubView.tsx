import React from "react";
import { deriveBrandPalette } from "@/lib/color";
import { HostedBrandHeader } from "@/components/HostedBrandHeader";
import { HostedBrandFooter } from "@/components/HostedBrandFooter";
import { HubFilterClient } from "@/components/HubFilterClient";
import type { SiteWithPosts } from "@/lib/types";

export function HostedHubView({ site }: { site: SiteWithPosts }) {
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
        <div className="w-full px-4 py-10 sm:px-10 sm:py-16 lg:px-14">
          <h1
            className={`max-w-3xl text-2xl font-bold tracking-tight sm:text-4xl ${
              site.layoutVariant === "editorial" ? "font-serif" : ""
            }`}
          >
            {site.companyName} Blog
          </h1>
          {site.tagline && (
            <p className="mt-2.5 max-w-3xl text-sm text-white/90 sm:mt-3 sm:text-base">
              {site.tagline}
            </p>
          )}
        </div>
      </section>

      <main className="w-full px-4 py-7 sm:px-10 sm:py-10 lg:px-14">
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
