"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, Loader2 } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { downloadSiteZip } from "@/lib/client-session-store";
import type { SiteWithPosts } from "@/lib/types";

interface PortalSubNavProps {
  site: SiteWithPosts;
  active: "pages" | "brand" | "editor";
}

export function PortalSubNav({ site, active }: PortalSubNavProps) {
  const palette = deriveBrandPalette(site.brandColor);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadSiteZip(site.id, site.slug, site);
    } catch {
      // Ignore transient export errors
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mb-6">
      <div className="mb-3 sm:mb-4">
        <Link
          href="/portals"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          All Portals
        </Link>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={site.logoUrl}
            alt={site.companyName}
            className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
          />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {site.companyName}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-slate-500">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: palette.hex }}
              />
              <span>{palette.hex}</span>
              <span>·</span>
              <span className="truncate">/s/{site.slug}</span>
            </div>
          </div>
        </div>

        <nav className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Link
            href={`/dashboard/${site.id}`}
            className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-medium transition sm:py-1.5 ${
              active === "pages"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Pages
          </Link>

          <Link
            href={`/dashboard/${site.id}/brand`}
            className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-medium transition sm:py-1.5 ${
              active === "brand"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Brand Settings
          </Link>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-1.5"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exporting ? "Exporting..." : "Export ZIP"}
          </button>

          <Link
            href={`/s/${site.slug}`}
            target="_blank"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-90 sm:py-1.5"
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
