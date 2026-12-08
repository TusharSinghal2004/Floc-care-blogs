import { countWords, estimateReadingTime } from "./markdown";
import type { SiteSummary } from "./db";
import type { PostRecord, SiteWithPosts } from "./types";

const STORAGE_KEY = "brandpress_session_portals_v1";

function readAll(): SiteWithPosts[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SiteWithPosts[]) : [];
  } catch {
    return [];
  }
}

function writeAll(sites: SiteWithPosts[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sites));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSessionSites(): SiteSummary[] {
  return readAll()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((site) => {
      const { posts, ...rest } = site;
      return {
        ...rest,
        postCount: posts.length,
        completedCount: posts.filter((p) => p.status === "completed").length,
        totalWords: posts.reduce((sum, p) => sum + p.wordCount, 0),
      };
    });
}

export function getSessionSiteById(siteId: string): SiteWithPosts | null {
  return readAll().find((s) => s.id === siteId) ?? null;
}

export function getSessionSiteBySlug(slug: string): SiteWithPosts | null {
  return readAll().find((s) => s.slug === slug) ?? null;
}

export function mergePreferRicherSite(
  serverSite: SiteWithPosts | null,
  sessionSite: SiteWithPosts | null
): SiteWithPosts | null {
  if (!serverSite) return sessionSite;
  if (!sessionSite) return serverSite;
  const serverCompleted = serverSite.posts.filter(
    (p) => p.status === "completed"
  ).length;
  const sessionCompleted = sessionSite.posts.filter(
    (p) => p.status === "completed"
  ).length;
  if (sessionCompleted > serverCompleted) return sessionSite;
  if (
    sessionCompleted === serverCompleted &&
    sessionSite.updatedAt > serverSite.updatedAt
  ) {
    return sessionSite;
  }
  return serverSite;
}

export function upsertSessionSite(site: SiteWithPosts): void {
  const sites = readAll();
  const idx = sites.findIndex((s) => s.id === site.id);
  if (idx >= 0) {
    sites[idx] = site;
  } else {
    sites.unshift(site);
  }
  writeAll(sites);
}

export function updateSessionSitePost(
  siteId: string,
  postId: string,
  patch: Partial<PostRecord>
): SiteWithPosts | null {
  const sites = readAll();
  const sIdx = sites.findIndex((s) => s.id === siteId);
  if (sIdx === -1) return null;

  const pIdx = sites[sIdx].posts.findIndex((p) => p.id === postId);
  if (pIdx === -1) return null;

  const existing = sites[sIdx].posts[pIdx];
  const contentMarkdown =
    patch.contentMarkdown !== undefined
      ? patch.contentMarkdown
      : existing.contentMarkdown;
  const wordCount =
    patch.wordCount !== undefined ? patch.wordCount : countWords(contentMarkdown);

  sites[sIdx].posts[pIdx] = {
    ...existing,
    ...patch,
    contentMarkdown,
    wordCount,
    readingTimeMinutes: estimateReadingTime(wordCount),
    updatedAt: new Date().toISOString(),
  };

  writeAll(sites);
  return sites[sIdx];
}

export function deleteSessionSite(siteId: string): void {
  writeAll(readAll().filter((s) => s.id !== siteId));
}

export async function downloadSiteZip(
  siteId: string,
  slug: string,
  sessionSite?: SiteWithPosts | null
): Promise<void> {
  let res = await fetch(`/api/sites/${siteId}/export`);
  if (!res.ok && sessionSite) {
    res = await fetch(`/api/sites/${siteId}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: sessionSite }),
    });
  }
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}-blog-portal.zip`;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
