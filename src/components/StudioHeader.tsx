import Link from "next/link";

interface StudioHeaderProps {
  active?: "create" | "portals" | "architecture";
  sitesCount?: number;
}

export function StudioHeader({
  active = "create",
  sitesCount,
}: StudioHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="flex w-full items-center justify-between gap-2 px-4 py-3 sm:px-10 sm:py-3.5 lg:px-14">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold tracking-tight text-white">
            BP
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            BrandPress
          </span>
        </Link>

        <nav className="flex items-center gap-0.5 sm:gap-1">
          <Link
            href="/"
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
              active === "create"
                ? "bg-slate-100 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Create
          </Link>

          <Link
            href="/portals"
            className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
              active === "portals"
                ? "bg-slate-100 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Portals
            {typeof sitesCount === "number" ? ` (${sitesCount})` : ""}
          </Link>

          <Link
            href="/architecture"
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
              active === "architecture"
                ? "bg-slate-100 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Architecture
          </Link>
        </nav>
      </div>
    </header>
  );
}
