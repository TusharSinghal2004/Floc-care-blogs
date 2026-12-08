"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  getSessionSiteBySlug,
  mergePreferRicherSite,
} from "@/lib/client-session-store";
import { HostedPostView } from "@/components/HostedPostView";
import type { SiteWithPosts } from "@/lib/types";

export function ClientHostedPost({
  siteSlug,
  postSlug,
  serverSite = null,
}: {
  siteSlug: string;
  postSlug: string;
  serverSite?: SiteWithPosts | null;
}) {
  const [site, setSite] = useState<SiteWithPosts | null>(serverSite);
  const [checked, setChecked] = useState(Boolean(serverSite));

  useEffect(() => {
    const merged = mergePreferRicherSite(
      serverSite,
      getSessionSiteBySlug(siteSlug)
    );
    setSite(merged);
    setChecked(true);
  }, [serverSite, siteSlug]);

  if (!checked) {
    return <div className="min-h-screen bg-slate-50" />;
  }

  const post = site?.posts.find((p) => p.slug === postSlug) ?? null;

  if (!site || !post) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Article not found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This article is not available in the current session.
        </p>
        <Link
          href="/"
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Back to Studio
        </Link>
      </div>
    );
  }

  const { posts, ...siteRecord } = site;
  return <HostedPostView site={siteRecord} post={post} allPosts={posts} />;
}
