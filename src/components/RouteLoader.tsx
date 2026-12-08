"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const NAV_START_EVENT = "brandpress:nav-start";

/**
 * Triggers the global full-screen navigation loader for programmatic router.push() calls.
 */
export function startRouteLoader(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NAV_START_EVENT));
  }
}

export function RouteLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);

  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;

  // Hide loader as soon as the new route finishes rendering
  useEffect(() => {
    setLoading(false);
  }, [routeKey]);

  // Safety fallback so a cancelled/blocked navigation never traps the UI
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 12_000);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    const handleNavStart = () => setLoading(true);

    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("rel")?.includes("external")
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentUrl = new URL(window.location.href);
        if (
          nextUrl.pathname === currentUrl.pathname &&
          nextUrl.search === currentUrl.search
        ) {
          return;
        }
        setLoading(true);
      } catch {
        // Ignore malformed URLs
      }
    };

    window.addEventListener(NAV_START_EVENT, handleNavStart);
    document.addEventListener("click", handleClick);
    return () => {
      window.removeEventListener(NAV_START_EVENT, handleNavStart);
      document.removeEventListener("click", handleClick);
    };
  }, []);

  if (!loading) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white/75 backdrop-blur-xs"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-slate-900" />
      </div>
    </div>
  );
}
