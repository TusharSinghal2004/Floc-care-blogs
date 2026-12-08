"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getSessionSiteBySlug } from "@/lib/client-session-store";
import { HostedHubView } from "@/components/HostedHubView";
import type { SiteWithPosts } from "@/lib/types";

export function ClientHostedHub({ siteSlug }: { siteSlug: string }) {
  const [site, setSite] = useState<SiteWithPosts | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setSite(getSessionSiteBySlug(siteSlug));
    setChecked(true);
  }, [siteSlug]);

  if (!checked) {
    return <div className="min-h-screen bg-slate-50" />;
  }

  if (!site) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Portal not found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This portal is not available in the current session.
        </p>
        <Link
          href="/"
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Create New Portal
        </Link>
      </div>
    );
  }

  return <HostedHubView site={site} />;
}
