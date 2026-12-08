import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import type { SiteRecord } from "@/lib/types";

interface HostedBrandHeaderProps {
  site: SiteRecord;
}

export function HostedBrandHeader({ site }: HostedBrandHeaderProps) {
  const palette = deriveBrandPalette(site.brandColor);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-10 sm:py-3.5 lg:px-14">
        <Link
          href={`/s/${site.slug}`}
          className="flex min-w-0 items-center gap-2.5 sm:gap-3"
        >
          <img
            src={site.logoUrl}
            alt={`${site.companyName} logo`}
            className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-cover sm:h-9 sm:w-9"
          />
          <span className="truncate text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
            {site.companyName}
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href={`/s/${site.slug}`}
            className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900 sm:inline-flex"
          >
            Articles
          </Link>

          {site.ctaLabel && site.ctaUrl && (
            <a
              href={site.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition hover:opacity-90 sm:px-3.5 sm:py-2 sm:text-sm"
              style={{
                backgroundColor: palette.hex,
                color: palette.contrastText,
              }}
            >
              <span>{site.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
