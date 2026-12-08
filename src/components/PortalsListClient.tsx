"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { USE_CASE_PRESETS } from "@/lib/presets";
import {
  deleteSessionSite,
  downloadSiteZip,
  getSessionSiteById,
  getSessionSites,
} from "@/lib/client-session-store";
import type { SiteSummary } from "@/lib/db";

export function PortalsListClient({
  initialSites,
}: {
  initialSites: SiteSummary[];
}) {
  const [sites, setSites] = useState<SiteSummary[]>(initialSites);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const sessionSites = getSessionSites();
    if (sessionSites.length === 0) return;

    const merged = new Map<string, SiteSummary>();
    for (const s of initialSites) merged.set(s.id, s);
    for (const s of sessionSites) {
      const existing = merged.get(s.id);
      if (!existing || s.completedCount > existing.completedCount) {
        merged.set(s.id, s);
      }
    }
    setSites(
      Array.from(merged.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      )
    );
  }, [initialSites]);

  const handleDelete = async (siteId: string) => {
    setDeletingId(siteId);
    try {
      await fetch(`/api/sites/${siteId}`, { method: "DELETE" });
      deleteSessionSite(siteId);
      setSites((prev) => prev.filter((s) => s.id !== siteId));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="w-full px-4 py-6 sm:px-10 sm:py-8 lg:px-14">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:mb-8 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Hosted Portals ({sites.length})
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage generated brand portals, inspect pages, or export static
            bundles.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 sm:w-auto sm:py-2"
        >
          <Plus className="h-4 w-4" />
          New Portal
        </Link>
      </div>

      {sites.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No hosted portals yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Create a portal to generate and host your blog pages.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Create Portal
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sites.map((site) => {
            const palette = deriveBrandPalette(site.brandColor);
            return (
              <div
                key={site.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={site.logoUrl}
                        alt={site.companyName}
                        className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                      />
                      <div>
                        <h2 className="font-semibold text-slate-900">
                          {site.companyName}
                        </h2>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: palette.hex }}
                          />
                          <span className="font-mono">{palette.hex}</span>
                          <span>·</span>
                          <span>
                            {site.completedCount}/{site.postCount} pages
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(site.id)}
                      disabled={deletingId === site.id}
                      title="Delete portal"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    >
                      {deletingId === site.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {site.tagline || USE_CASE_PRESETS[site.useCase]?.label}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    href={`/s/${site.slug}`}
                    className="inline-flex min-w-[110px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-90"
                    style={{
                      backgroundColor: sitePaletteColor(palette.hex),
                      color: palette.contrastText,
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Site
                  </Link>
                  <Link
                    href={`/dashboard/${site.id}`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Pages
                  </Link>
                  <Link
                    href={`/dashboard/${site.id}/brand`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Brand
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      downloadSiteZip(
                        site.id,
                        site.slug,
                        getSessionSiteById(site.id)
                      )
                    }
                    title="Export static ZIP"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function sitePaletteColor(hex: string) {
  return hex;
}
