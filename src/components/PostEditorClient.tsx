"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ExternalLink, Loader2 } from "lucide-react";
import { PortalSubNav } from "@/components/PortalSubNav";
import { countWords } from "@/lib/markdown";
import {
  getSessionSiteById,
  updateSessionSitePost,
  upsertSessionSite,
} from "@/lib/client-session-store";
import type { PostRecord, SiteWithPosts } from "@/lib/types";

interface PostEditorClientProps {
  siteId: string;
  postId: string;
  initialSite: SiteWithPosts | null;
  initialPost: PostRecord | null;
}

export function PostEditorClient({
  siteId,
  postId,
  initialSite,
  initialPost,
}: PostEditorClientProps) {
  const router = useRouter();
  const [site, setSite] = useState<SiteWithPosts | null>(initialSite);
  const [post, setPost] = useState<PostRecord | null>(initialPost);
  const [resolved, setResolved] = useState(Boolean(initialSite && initialPost));

  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [metaDescription, setMetaDescription] = useState(
    initialPost?.metaDescription ?? ""
  );
  const [contentMarkdown, setContentMarkdown] = useState(
    initialPost?.contentMarkdown ?? ""
  );
  const [customInstructions, setCustomInstructions] = useState("");

  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSite && initialPost) {
      upsertSessionSite(initialSite);
      setSite(initialSite);
      setPost(initialPost);
      setResolved(true);
      return;
    }

    const fromSession = getSessionSiteById(siteId);
    const foundPost =
      fromSession?.posts.find((p) => p.id === postId) ?? null;
    if (fromSession && foundPost) {
      setSite(fromSession);
      setPost(foundPost);
      setTitle(foundPost.title);
      setMetaDescription(foundPost.metaDescription);
      setContentMarkdown(foundPost.contentMarkdown);
    }
    setResolved(true);
  }, [initialPost, initialSite, postId, siteId]);

  if (!resolved) {
    return <div className="w-full px-6 py-10 sm:px-10 lg:px-14" />;
  }

  if (!site || !post) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Article not found in current session
        </h1>
        <Link
          href="/"
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Create Portal
        </Link>
      </div>
    );
  }

  const liveWordCount = countWords(contentMarkdown);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, metaDescription, contentMarkdown }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.post) {
          setPost(data.post);
          updateSessionSitePost(site.id, post.id, data.post);
        }
      } else if (res.status === 404) {
        const updatedSite = updateSessionSitePost(site.id, post.id, {
          title,
          metaDescription,
          contentMarkdown,
        });
        const updatedPost =
          updatedSite?.posts.find((p) => p.id === post.id) ?? null;
        if (updatedSite) setSite(updatedSite);
        if (updatedPost) setPost(updatedPost);
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to save article");
      }

      setSavedNotice("Article saved and published.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const { posts: _posts, ...siteRecord } = site;
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customInstructions,
          site: siteRecord,
          post,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Regeneration failed");
      if (data.post) {
        setPost(data.post);
        setTitle(data.post.title);
        setMetaDescription(data.post.metaDescription);
        setContentMarkdown(data.post.contentMarkdown);
        const updatedSite = updateSessionSitePost(site.id, post.id, data.post);
        if (updatedSite) setSite(updatedSite);
      }
      setSavedNotice("Article regenerated.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Regeneration failed");
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <PortalSubNav site={site} active="editor" />

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Edit Article #{post.position}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Topic: {post.topic}
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono text-slate-500">
                {liveWordCount.toLocaleString()} words
              </span>
              <Link
                href={`/s/${site.slug}/${post.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 font-medium text-slate-700 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Live
              </Link>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Meta Description
            </label>
            <input
              type="text"
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Markdown Body
            </label>
            <textarea
              rows={16}
              required
              value={contentMarkdown}
              onChange={(e) => setContentMarkdown(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3.5 font-mono text-sm leading-relaxed text-slate-900 outline-none focus:border-slate-900 sm:text-xs"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Link
              href={`/dashboard/${site.id}`}
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2"
            >
              Back to Pages
            </Link>
            <button
              type="submit"
              disabled={saving || regenerating}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 sm:w-auto sm:py-2"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Regenerate with AI
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Rewrite this ~1,000-word article from scratch with optional
              editorial instructions.
            </p>

            <textarea
              rows={4}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Optional instructions (e.g., add a comparison table, focus on practical steps)..."
              className="mt-3 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 outline-none focus:border-slate-900"
            />

            <button
              type="button"
              onClick={handleRegenerate}
              disabled={regenerating || saving}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {regenerating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {regenerating ? "Regenerating..." : "Regenerate Article"}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
