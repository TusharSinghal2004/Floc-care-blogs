"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import type { LayoutVariant, PostRecord } from "@/lib/types";

interface HubFilterClientProps {
  siteSlug: string;
  brandColor: string;
  layoutVariant: LayoutVariant;
  posts: PostRecord[];
}

export function HubFilterClient({
  siteSlug,
  brandColor,
  layoutVariant,
  posts,
}: HubFilterClientProps) {
  const [query, setQuery] = useState("");
  const palette = useMemo(() => deriveBrandPalette(brandColor), [brandColor]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.metaDescription.toLowerCase().includes(q)
    );
  }, [posts, query]);

  return (
    <div>
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h2
          className={`text-xl font-semibold text-slate-900 ${
            layoutVariant === "editorial" ? "font-serif text-2xl" : ""
          }`}
        >
          Articles ({filtered.length})
        </h2>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search articles..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-base text-slate-900 outline-none focus:border-slate-400 sm:text-sm"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((post) => (
          <Link
            key={post.id}
            href={`/s/${siteSlug}/${post.slug}`}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition hover:border-slate-300"
          >
            <div>
              <h3
                className={`text-lg font-semibold leading-snug text-slate-900 group-hover:opacity-80 ${
                  layoutVariant === "editorial" ? "font-serif text-xl" : ""
                }`}
              >
                {post.title}
              </h3>

              <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600">
                {post.metaDescription || post.topic}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-medium">
              <span className="text-slate-500">
                {post.readingTimeMinutes} min read
              </span>
              <span
                className="inline-flex items-center gap-1"
                style={{ color: palette.hex }}
              >
                Read
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
