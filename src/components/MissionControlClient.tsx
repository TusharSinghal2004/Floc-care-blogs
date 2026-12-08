"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Play,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Plus,
} from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { copyTextSafely } from "@/lib/clipboard";
import { slugify } from "@/lib/markdown";
import {
  getSessionSiteById,
  mergePreferRicherSite,
  updateSessionSitePost,
  upsertSessionSite,
} from "@/lib/client-session-store";
import { PortalSubNav } from "@/components/PortalSubNav";
import type { GenerationStreamEvent, PostRecord, SiteWithPosts } from "@/lib/types";

interface MissionControlClientProps {
  siteId: string;
  initialSite: SiteWithPosts | null;
  autostart: boolean;
}

export function MissionControlClient({
  siteId,
  initialSite,
  autostart,
}: MissionControlClientProps) {
  const [site, setSite] = useState<SiteWithPosts | null>(initialSite);
  const [resolved, setResolved] = useState(Boolean(initialSite));
  const [isGenerating, setIsGenerating] = useState(
    Boolean(
      autostart &&
        initialSite &&
        initialSite.posts.some((p) => p.status !== "completed")
    )
  );
  const [stageByPostId, setStageByPostId] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newTopic, setNewTopic] = useState("");
  const [addingTopic, setAddingTopic] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [overlayMinimized, setOverlayMinimized] = useState(false);

  const startedOnceRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const siteRef = useRef<SiteWithPosts | null>(initialSite);

  useEffect(() => {
    const fromSession = getSessionSiteById(siteId);
    const chosen = mergePreferRicherSite(initialSite, fromSession);
    if (chosen) {
      upsertSessionSite(chosen);
    }
    siteRef.current = chosen;
    setSite(chosen);
    setResolved(true);
    if (
      autostart &&
      chosen &&
      chosen.posts.some((p) => p.status !== "completed")
    ) {
      setIsGenerating(true);
    }
  }, [autostart, initialSite, siteId]);

  const palette = useMemo(
    () => deriveBrandPalette(site?.brandColor || "#5746E3"),
    [site?.brandColor]
  );

  const applyEvent = useCallback(
    (event: GenerationStreamEvent) => {
      if (event.type === "post_start" && event.postId) {
        setSite((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === event.postId
                ? { ...p, status: "generating" as const, errorMessage: null }
                : p
            ),
          };
          siteRef.current = next;
          return next;
        });
        setStageByPostId((prev) => ({
          ...prev,
          [event.postId!]: event.stage || "Generating...",
        }));
      } else if (event.type === "post_progress" && event.postId) {
        setStageByPostId((prev) => ({
          ...prev,
          [event.postId!]: event.stage || "Writing...",
        }));
      } else if (event.type === "post_complete" && event.postId) {
        const patch: Partial<PostRecord> = {
          status: "completed",
          title: event.title,
          metaDescription: event.metaDescription,
          contentMarkdown: event.contentMarkdown,
          wordCount: event.wordCount,
          readingTimeMinutes: Math.max(
            1,
            Math.ceil((event.wordCount ?? 1000) / 210)
          ),
          modelUsed: event.modelUsed,
          providerUsed: event.providerUsed,
          generationMs: event.generationMs,
          errorMessage: null,
        };
        const updatedSession = updateSessionSitePost(siteId, event.postId, patch);
        if (updatedSession) {
          siteRef.current = updatedSession;
          setSite(updatedSession);
        } else {
          setSite((prev) => {
            if (!prev) return prev;
            const next = {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === event.postId ? { ...p, ...patch } : p
              ),
            };
            siteRef.current = next;
            return next;
          });
        }
        setStageByPostId((prev) => {
          const copy = { ...prev };
          delete copy[event.postId!];
          return copy;
        });
      } else if (event.type === "post_error" && event.postId) {
        updateSessionSitePost(siteId, event.postId, {
          status: "failed",
          errorMessage: event.error || "Failed",
        });
        setSite((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === event.postId
                ? {
                    ...p,
                    status: "failed" as const,
                    errorMessage: event.error || "Failed",
                  }
                : p
            ),
          };
          siteRef.current = next;
          return next;
        });
      }
    },
    [siteId]
  );

  const startPipeline = useCallback(
    async (force = false) => {
      const currentSite = siteRef.current;
      if (!currentSite) return;

      abortRef.current?.abort();
      setBannerError(null);
      setOverlayMinimized(false);
      setIsGenerating(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`/api/sites/${currentSite.id}/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ force, site: currentSite }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error("Failed to start generation stream.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const processChunks = (chunks: string[]) => {
          for (const chunk of chunks) {
            const dataLine = chunk
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!dataLine) continue;
            try {
              const event = JSON.parse(
                dataLine.slice(6)
              ) as GenerationStreamEvent;
              applyEvent(event);
            } catch {
              // Ignore malformed partial frame
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";
          processChunks(lines);
        }

        if (buffer.trim()) {
          processChunks([buffer]);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setBannerError(
            err instanceof Error ? err.message : "Pipeline encountered an error"
          );
        }
      } finally {
        setIsGenerating(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [applyEvent]
  );

  useEffect(() => {
    if (!resolved || !site || startedOnceRef.current) return;
    if (autostart && site.posts.some((p) => p.status !== "completed")) {
      startedOnceRef.current = true;
      void startPipeline(false);
    }
  }, [autostart, resolved, site, startPipeline]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!resolved) {
    return <div className="w-full px-6 py-10 sm:px-10 lg:px-14" />;
  }

  if (!site) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Portal not found in current session
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a new portal to generate and view articles in this session.
        </p>
        <Link
          href="/"
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Create Portal
        </Link>
      </div>
    );
  }

  const handleCopyUrl = async (postSlug: string, id: string) => {
    const fullUrl = `${window.location.origin}/s/${site.slug}/${postSlug}`;
    const ok = await copyTextSafely(fullUrl);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTopic.trim();
    if (!trimmed || site.posts.length >= 10) return;
    setAddingTopic(true);
    setBannerError(null);
    try {
      const res = await fetch(`/api/sites/${site.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed }),
      });
      if (res.ok) {
        const data = await res.json();
        const nextSite: SiteWithPosts = {
          ...site,
          posts: [...site.posts, data.post],
        };
        siteRef.current = nextSite;
        setSite(nextSite);
        upsertSessionSite(nextSite);
        setNewTopic("");
      } else if (res.status === 404) {
        // Ephemeral session fallback
        const existingSlugs = new Set(site.posts.map((p) => p.slug));
        const base = slugify(trimmed).slice(0, 72);
        let postSlug = base;
        let n = 2;
        while (existingSlugs.has(postSlug)) postSlug = `${base}-${n++}`;
        const now = new Date().toISOString();
        const added: PostRecord = {
          id: crypto.randomUUID(),
          siteId: site.id,
          position: site.posts.length + 1,
          topic: trimmed,
          slug: postSlug,
          title: trimmed,
          metaDescription: "",
          contentMarkdown: "",
          wordCount: 0,
          readingTimeMinutes: 1,
          modelUsed: "",
          providerUsed: "",
          generationMs: 0,
          status: "pending",
          errorMessage: null,
          createdAt: now,
          updatedAt: now,
        };
        const nextSite: SiteWithPosts = {
          ...site,
          posts: [...site.posts, added],
        };
        siteRef.current = nextSite;
        setSite(nextSite);
        upsertSessionSite(nextSite);
        setNewTopic("");
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to add topic");
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to add topic"
      );
    } finally {
      setAddingTopic(false);
    }
  };

  const completedCount = site.posts.filter(
    (p) => p.status === "completed"
  ).length;
  const failedCount = site.posts.filter((p) => p.status === "failed").length;
  const inQueueCount = Math.max(
    0,
    site.posts.length - completedCount - failedCount
  );
  const pendingOrFailedCount = site.posts.filter(
    (p) => p.status === "pending" || p.status === "failed"
  ).length;
  const progressPct =
    site.posts.length > 0
      ? Math.round((completedCount / site.posts.length) * 100)
      : 0;

  if (isGenerating && !overlayMinimized) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white px-4 py-8 sm:px-10 sm:py-10">
        <div className="mx-auto my-auto w-full max-w-4xl text-center">
          <div
            className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-200"
            style={{ borderTopColor: palette.hex }}
          >
            <Loader2
              className="h-6 w-6 animate-spin"
              style={{ color: palette.hex }}
            />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Generating {site.companyName} Articles
          </h1>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Articles Generated
              </div>
              <div
                className="mt-1 text-4xl font-bold tabular-nums sm:text-5xl"
                style={{ color: palette.hex }}
              >
                {completedCount}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Articles in Queue
              </div>
              <div className="mt-1 text-4xl font-bold tabular-nums text-slate-900 sm:text-5xl">
                {inQueueCount}
              </div>
            </div>
          </div>

          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progressPct}%`,
                backgroundColor: palette.hex,
              }}
            />
          </div>

          <div className="mt-6 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white text-left">
            <div className="divide-y divide-slate-100">
              {site.posts.map((post) => {
                const stage = stageByPostId[post.id];
                return (
                  <div
                    key={post.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono text-xs text-slate-400">
                        {String(post.position).padStart(2, "0")}
                      </span>
                      <span className="truncate font-medium text-slate-800">
                        {post.topic}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-slate-500">
                      {post.status === "completed"
                        ? `Generated (${post.wordCount}w)`
                        : post.status === "generating"
                          ? stage || "Generating..."
                          : post.status === "failed"
                            ? "Failed"
                            : "In Queue"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => setOverlayMinimized(true)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              View Dashboard While Generating
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <PortalSubNav site={site} active="pages" />

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Generated Pages ({completedCount}/{site.posts.length} published)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select any page to open, copy link, or edit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isGenerating && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </span>
            )}
            {!isGenerating && pendingOrFailedCount > 0 && (
              <button
                type="button"
                onClick={() => startPipeline(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Play className="h-3.5 w-3.5" />
                Generate ({pendingOrFailedCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => startPipeline(true)}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate All
            </button>
          </div>
        </div>
      </div>

      {bannerError && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{bannerError}</span>
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {site.posts.map((post) => (
            <div
              key={post.id}
              className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    {String(post.position).padStart(2, "0")}
                  </span>
                  <Link
                    href={`/s/${site.slug}/${post.slug}`}
                    target="_blank"
                    className="truncate text-sm font-semibold text-slate-900 hover:underline"
                  >
                    {post.title}
                  </Link>

                  {post.status === "completed" && (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      Live · {post.wordCount.toLocaleString()}w
                    </span>
                  )}
                  {post.status === "pending" && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      Queued
                    </span>
                  )}
                  {post.status === "failed" && (
                    <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                      Failed
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate font-mono text-xs text-slate-400 sm:pl-6">
                  /s/{site.slug}/{post.slug}
                </p>
                {post.errorMessage && (
                  <p className="mt-1 text-xs text-rose-600 sm:pl-6">
                    {post.errorMessage}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/s/${site.slug}/${post.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </Link>
                <button
                  type="button"
                  onClick={() => handleCopyUrl(post.slug, post.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === post.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === post.id ? "Copied" : "Copy"}
                </button>
                <Link
                  href={`/dashboard/${site.id}/posts/${post.id}`}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {site.posts.length < 10 && (
        <form
          onSubmit={handleAddTopic}
          className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5"
        >
          <input
            type="text"
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder={`Add another topic (${site.posts.length}/10)...`}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-slate-900 sm:min-w-[220px] sm:py-1.5 sm:text-sm"
          />
          <button
            type="submit"
            disabled={addingTopic || !newTopic.trim()}
            className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 sm:w-auto sm:py-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            {addingTopic ? "Adding..." : "Add Topic"}
          </button>
        </form>
      )}
    </div>
  );
}
