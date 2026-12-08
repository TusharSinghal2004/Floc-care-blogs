import type { SiteRecord } from "@/lib/types";

export function HostedBrandFooter({ site }: { site: SiteRecord }) {
  return (
    <footer className="no-print mt-16 border-t border-slate-200 bg-white">
      <div className="flex w-full flex-col items-center justify-between gap-4 px-6 py-7 text-xs text-slate-500 sm:flex-row sm:px-10 lg:px-14">
        <div className="flex items-center gap-2.5">
          <img
            src={site.logoUrl}
            alt={site.companyName}
            className="h-6 w-6 rounded border border-slate-200 object-cover"
          />
          <span className="font-medium text-slate-800">{site.companyName}</span>
          <span>·</span>
          <span>© {new Date().getFullYear()}</span>
        </div>

        <div className="flex items-center gap-4 font-medium">
          <a href={`/s/${site.slug}/rss.xml`} className="hover:text-slate-900">
            RSS
          </a>
          <a
            href={`/s/${site.slug}/sitemap.xml`}
            className="hover:text-slate-900"
          >
            Sitemap
          </a>
        </div>
      </div>
    </footer>
  );
}
