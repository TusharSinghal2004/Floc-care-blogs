import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { renderMarkdownWithToc } from "@/lib/markdown";
import { HostedBrandHeader } from "@/components/HostedBrandHeader";
import { HostedBrandFooter } from "@/components/HostedBrandFooter";
import { ReadingProgress } from "@/components/ReadingProgress";
import { PostActionsBar } from "@/components/PostActionsBar";
import type { PostRecord, SiteRecord } from "@/lib/types";

interface HostedPostViewProps {
  site: SiteRecord;
  post: PostRecord;
  allPosts: PostRecord[];
}

export function HostedPostView({ site, post, allPosts }: HostedPostViewProps) {
  const palette = deriveBrandPalette(site.brandColor);
  const { html, toc } = renderMarkdownWithToc(
    post.contentMarkdown ||
      `## Article Pending\n\nGenerate this article from [Mission Control](/dashboard/${site.id}).`
  );

  const currentIdx = allPosts.findIndex((p) => p.id === post.id);
  const prevPost = currentIdx > 0 ? allPosts[currentIdx - 1] : null;
  const nextPost =
    currentIdx >= 0 && currentIdx < allPosts.length - 1
      ? allPosts[currentIdx + 1]
      : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription,
    wordCount: post.wordCount,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    publisher: {
      "@type": "Organization",
      name: site.companyName,
    },
  };

  return (
    <div
      className="min-h-screen bg-slate-50"
      style={
        {
          "--brand": palette.hex,
          "--brand-dark": palette.darkHex,
          "--brand-tint-50": palette.tint50,
          "--brand-tint-100": palette.tint100,
        } as React.CSSProperties
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <ReadingProgress color={palette.hex} />
      <HostedBrandHeader site={site} />

      <div
        className="h-1.5 w-full"
        style={{ background: palette.gradientBg }}
      />

      <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14 lg:py-10">
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
          <Link
            href={`/s/${site.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium transition hover:opacity-80"
            style={{ color: palette.hex }}
          >
            <ArrowLeft className="h-4 w-4" />
            All {site.companyName} Articles
          </Link>

          <PostActionsBar siteId={site.id} postId={post.id} />
        </div>

        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-10 lg:col-span-9">
            <h1
              className={`text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl ${
                site.layoutVariant === "editorial"
                  ? "font-serif leading-tight"
                  : ""
              }`}
            >
              {post.title}
            </h1>

            {post.metaDescription && (
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                {post.metaDescription}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3 border-y border-slate-100 py-3.5 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <img
                  src={site.logoUrl}
                  alt={site.companyName}
                  className="h-5 w-5 rounded border border-slate-200 object-cover"
                />
                <span className="font-medium text-slate-800">
                  {site.companyName}
                </span>
              </div>
              <span>·</span>
              <span>{post.wordCount.toLocaleString()} words</span>
              <span>·</span>
              <span>{post.readingTimeMinutes} min read</span>
              <span>·</span>
              <span>
                {new Date(post.updatedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            {toc.length > 0 && (
              <details className="no-print mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:hidden">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Table of Contents ({toc.length})
                </summary>
                <nav className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm">
                  {toc.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`block leading-snug text-slate-600 hover:text-slate-900 ${
                        item.level === 3 ? "pl-3 text-xs" : "font-medium"
                      }`}
                    >
                      {item.text}
                    </a>
                  ))}
                </nav>
              </details>
            )}

            <div
              className={`brand-prose mt-6 sm:mt-8 layout-${site.layoutVariant}`}
              dangerouslySetInnerHTML={{ __html: html }}
            />

            {site.ctaLabel && site.ctaUrl && (
              <div
                className="mt-10 flex flex-col justify-between gap-4 rounded-xl p-6 sm:flex-row sm:items-center"
                style={{
                  backgroundColor: palette.tint50,
                  border: `1px solid ${palette.tint200}`,
                }}
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {site.companyName}
                  </h3>
                  {site.tagline && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      {site.tagline}
                    </p>
                  )}
                </div>
                <a
                  href={site.ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                  style={{
                    backgroundColor: palette.hex,
                    color: palette.contrastText,
                  }}
                >
                  {site.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            <div className="no-print mt-10 grid gap-4 border-t border-slate-100 pt-8 sm:grid-cols-2">
              {prevPost ? (
                <Link
                  href={`/s/${site.slug}/${prevPost.slug}`}
                  className="rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50"
                >
                  <span className="text-xs text-slate-500">Previous</span>
                  <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                    {prevPost.title}
                  </div>
                </Link>
              ) : (
                <div />
              )}

              {nextPost && (
                <Link
                  href={`/s/${site.slug}/${nextPost.slug}`}
                  className="rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 sm:text-right"
                >
                  <span className="text-xs text-slate-500">Next</span>
                  <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                    {nextPost.title}
                  </div>
                </Link>
              )}
            </div>
          </article>

          <aside className="no-print min-w-0 space-y-6 lg:col-span-3">
            <div className="sticky top-20 space-y-6">
              {toc.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Contents
                  </h2>
                  <nav className="space-y-2 text-sm">
                    {toc.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`block leading-snug text-slate-600 transition hover:text-slate-900 ${
                          item.level === 3 ? "pl-3 text-xs" : "font-medium"
                        }`}
                      >
                        {item.text}
                      </a>
                    ))}
                  </nav>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  More Articles
                </h2>
                <div className="space-y-1">
                  {allPosts.map((p) => {
                    const active = p.id === post.id;
                    return (
                      <Link
                        key={p.id}
                        href={`/s/${site.slug}/${p.slug}`}
                        className={`block rounded-lg px-2.5 py-2 text-xs leading-snug transition ${
                          active
                            ? "font-semibold"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: palette.tint50,
                                color: palette.darkHex,
                              }
                            : undefined
                        }
                      >
                        {p.title}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <HostedBrandFooter site={site} />
    </div>
  );
}
