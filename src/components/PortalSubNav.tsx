"use client";

import Link from "next/link";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { downloadSiteZip } from "@/lib/client-session-store";
import type { SiteWithPosts } from "@/lib/types";

interface PortalSubNavProps {
  site: SiteWithPosts;
  active: "pages" | "brand" | "editor";
}

export function PortalSubNav({ site, active }: PortalSubNavProps) {
  const palette = deriveBrandPalette(site.brandColor);

  return (
    <div className="mb-6">
      <div className="mb-4">
        <Link
          href="/portals"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          All Portals
        </Link>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <img
            src={site.logoUrl}
            alt={site.companyName}
            className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
          />
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              {site.companyName}
            </h1>
            <div className="flex items-center gap-1.5 font-mono text-xs text-slate-500">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: palette.hex }}
              />
              <span>{palette.hex}</span>
              <span>·</span>
              <span>/s/{site.slug}</span>
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/${site.id}`}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "pages"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Pages
          </Link>

          <Link
            href={`/dashboard/${site.id}/brand`}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active === "brand"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Brand Settings
          </Link>

          <button
            type="button"
            onClick={() => downloadSiteZip(site.id, site.slug, site)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export ZIP
          </button>

          <Link
            href={`/s/${site.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
            style={{
              backgroundColor: palette.hex,
              color: palette.contrastText,
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Live Site
          </Link>
        </nav>
      </div>
    </div>
  );
}
