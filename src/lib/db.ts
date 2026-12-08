import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type {
  CreateSiteInput,
  LayoutVariant,
  LlmProviderId,
  PostRecord,
  PostStatus,
  SiteRecord,
  SiteWithPosts,
  UseCaseId,
  WritingTone,
} from "./types";
import { countWords, estimateReadingTime, slugify } from "./markdown";
import { normalizeHex } from "./color";

export interface SiteSummary extends SiteRecord {
  postCount: number;
  completedCount: number;
  totalWords: number;
}

interface SqliteStatement {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

type DatabaseSyncConstructor = new (path: string) => SqliteDatabase;

interface StoreBackend {
  kind: "kv" | "sqlite" | "json";
  createSite(input: CreateSiteInput): Promise<SiteWithPosts>;
  listSites(): Promise<SiteSummary[]>;
  getSiteById(id: string): Promise<SiteWithPosts | null>;
  getSiteBySlug(slug: string): Promise<SiteWithPosts | null>;
  getPostById(postId: string): Promise<PostRecord | null>;
  getPostBySlugs(
    siteSlug: string,
    postSlug: string
  ): Promise<{ site: SiteRecord; post: PostRecord; allPosts: PostRecord[] } | null>;
  updateSiteBrand(
    siteId: string,
    patch: Partial<{
      companyName: string;
      tagline: string;
      logoUrl: string;
      brandColor: string;
      layoutVariant: LayoutVariant;
      tone: WritingTone;
      targetAudience: string;
      ctaLabel: string;
      ctaUrl: string;
    }>
  ): Promise<SiteWithPosts | null>;
  updatePostContent(
    postId: string,
    patch: Partial<{
      title: string;
      metaDescription: string;
      contentMarkdown: string;
      modelUsed: string;
      providerUsed: string;
      generationMs: number;
      status: PostStatus;
      errorMessage: string | null;
    }>
  ): Promise<PostRecord | null>;
  addTopicToSite(siteId: string, topic: string): Promise<PostRecord>;
  deleteSite(siteId: string): Promise<boolean>;
}

function buildUniqueSiteSlugFromList(
  existingSlugs: string[],
  companyName: string
): string {
  const base = slugify(companyName);
  if (!existingSlugs.includes(base)) return base;
  let counter = 2;
  while (existingSlugs.includes(`${base}-${counter}`)) {
    counter++;
  }
  return `${base}-${counter}`;
}

function deduplicatePostSlugs(topics: string[]): string[] {
  const seen = new Map<string, number>();
  return topics.map((t) => {
    const base = slugify(t).slice(0, 72);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  });
}

function makeNewSiteDocument(
  existingSlugs: string[],
  input: CreateSiteInput
): SiteWithPosts {
  const now = new Date().toISOString();
  const siteId = crypto.randomUUID();
  const slug = buildUniqueSiteSlugFromList(existingSlugs, input.companyName);
  const brandColor = normalizeHex(input.brandColor);
  const cleanTopics = input.topics
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (cleanTopics.length === 0) {
    throw new Error("At least 1 blog topic is required.");
  }

  const postSlugs = deduplicatePostSlugs(cleanTopics);
  const posts: PostRecord[] = cleanTopics.map((topic, idx) => ({
    id: crypto.randomUUID(),
    siteId,
    position: idx + 1,
    topic,
    slug: postSlugs[idx],
    title: topic,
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
  }));

  return {
    id: siteId,
    slug,
    companyName: input.companyName.trim(),
    tagline: (input.tagline ?? "").trim(),
    logoUrl: input.logoUrl.trim(),
    brandColor,
    useCase: input.useCase,
    layoutVariant: input.layoutVariant,
    tone: input.tone,
    targetAudience: (input.targetAudience ?? "").trim(),
    ctaLabel: (input.ctaLabel ?? "").trim(),
    ctaUrl: (input.ctaUrl ?? "").trim(),
    provider: input.provider ?? "auto",
    createdAt: now,
    updatedAt: now,
    posts,
  };
}

function summarizeSite(site: SiteWithPosts): SiteSummary {
  const { posts, ...rest } = site;
  return {
    ...rest,
    postCount: posts.length,
    completedCount: posts.filter((p) => p.status === "completed").length,
    totalWords: posts.reduce((acc, p) => acc + p.wordCount, 0),
  };
}

/* ============================================================================
 * 1. SQLite Backend (node:sqlite — local dev or /tmp on Node 22.5+ serverless)
 * ============================================================================ */
function loadSqliteConstructor(): DatabaseSyncConstructor | null {
  try {
    const builtin = process.getBuiltinModule?.("node:sqlite") as
      | { DatabaseSync?: DatabaseSyncConstructor }
      | undefined;
    return builtin?.DatabaseSync ?? null;
  } catch {
    return null;
  }
}

function resolveWritableSqlitePath(): string {
  if (process.env.DATABASE_PATH) {
    return process.env.DATABASE_PATH;
  }
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), "brandpress.db");
  }
  return path.join(process.cwd(), "data", "brandpress.db");
}

function mapSiteRow(row: Record<string, unknown>): SiteRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    companyName: String(row.company_name),
    tagline: String(row.tagline ?? ""),
    logoUrl: String(row.logo_url),
    brandColor: String(row.brand_color),
    useCase: String(row.use_case) as UseCaseId,
    layoutVariant: String(row.layout_variant) as LayoutVariant,
    tone: String(row.tone) as WritingTone,
    targetAudience: String(row.target_audience ?? ""),
    ctaLabel: String(row.cta_label ?? ""),
    ctaUrl: String(row.cta_url ?? ""),
    provider: String(row.provider ?? "auto") as LlmProviderId,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapPostRow(row: Record<string, unknown>): PostRecord {
  return {
    id: String(row.id),
    siteId: String(row.site_id),
    position: Number(row.position),
    topic: String(row.topic),
    slug: String(row.slug),
    title: String(row.title),
    metaDescription: String(row.meta_description ?? ""),
    contentMarkdown: String(row.content_markdown ?? ""),
    wordCount: Number(row.word_count ?? 0),
    readingTimeMinutes: Number(row.reading_time_minutes ?? 1),
    modelUsed: String(row.model_used ?? ""),
    providerUsed: String(row.provider_used ?? ""),
    generationMs: Number(row.generation_ms ?? 0),
    status: String(row.status) as PostStatus,
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function createSqliteBackend(
  DatabaseSync: DatabaseSyncConstructor,
  dbPath: string
): StoreBackend {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL,
      brand_color TEXT NOT NULL,
      use_case TEXT NOT NULL,
      layout_variant TEXT NOT NULL,
      tone TEXT NOT NULL,
      target_audience TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT '',
      cta_url TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL DEFAULT 'auto',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      topic TEXT NOT NULL,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      meta_description TEXT NOT NULL DEFAULT '',
      content_markdown TEXT NOT NULL DEFAULT '',
      word_count INTEGER NOT NULL DEFAULT 0,
      reading_time_minutes INTEGER NOT NULL DEFAULT 1,
      model_used TEXT NOT NULL DEFAULT '',
      provider_used TEXT NOT NULL DEFAULT '',
      generation_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      error_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE,
      UNIQUE (site_id, slug)
    );

    CREATE INDEX IF NOT EXISTS idx_posts_site_pos ON posts(site_id, position);
  `);

  const readSiteByIdSync = (siteId: string): SiteWithPosts | null => {
    const row = db.prepare("SELECT * FROM sites WHERE id = ?").get(siteId);
    if (!row) return null;
    const posts = db
      .prepare("SELECT * FROM posts WHERE site_id = ? ORDER BY position ASC")
      .all(siteId)
      .map(mapPostRow);
    return { ...mapSiteRow(row), posts };
  };

  const readSiteBySlugSync = (slug: string): SiteWithPosts | null => {
    const row = db.prepare("SELECT * FROM sites WHERE slug = ?").get(slug);
    if (!row) return null;
    const site = mapSiteRow(row);
    const posts = db
      .prepare("SELECT * FROM posts WHERE site_id = ? ORDER BY position ASC")
      .all(site.id)
      .map(mapPostRow);
    return { ...site, posts };
  };

  const readPostByIdSync = (postId: string): PostRecord | null => {
    const row = db.prepare("SELECT * FROM posts WHERE id = ?").get(postId);
    return row ? mapPostRow(row) : null;
  };

  return {
    kind: "sqlite",
    async createSite(input) {
      const existingSlugs = db
        .prepare("SELECT slug FROM sites")
        .all()
        .map((r) => String(r.slug));
      const siteDoc = makeNewSiteDocument(existingSlugs, input);

      db.exec("BEGIN");
      try {
        db.prepare(
          `INSERT INTO sites (
            id, slug, company_name, tagline, logo_url, brand_color,
            use_case, layout_variant, tone, target_audience, cta_label, cta_url,
            provider, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          siteDoc.id,
          siteDoc.slug,
          siteDoc.companyName,
          siteDoc.tagline,
          siteDoc.logoUrl,
          siteDoc.brandColor,
          siteDoc.useCase,
          siteDoc.layoutVariant,
          siteDoc.tone,
          siteDoc.targetAudience,
          siteDoc.ctaLabel,
          siteDoc.ctaUrl,
          siteDoc.provider,
          siteDoc.createdAt,
          siteDoc.updatedAt
        );

        const insertPost = db.prepare(
          `INSERT INTO posts (
            id, site_id, position, topic, slug, title, meta_description,
            content_markdown, word_count, reading_time_minutes,
            model_used, provider_used, generation_ms, status, error_message,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, '', '', 0, 1, '', '', 0, 'pending', NULL, ?, ?)`
        );

        for (const post of siteDoc.posts) {
          insertPost.run(
            post.id,
            siteDoc.id,
            post.position,
            post.topic,
            post.slug,
            post.title,
            post.createdAt,
            post.updatedAt
          );
        }

        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }

      return siteDoc;
    },

    async listSites() {
      const rows = db
        .prepare(
          `SELECT s.*,
            COUNT(p.id) AS post_count,
            SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
            COALESCE(SUM(p.word_count), 0) AS total_words
          FROM sites s
          LEFT JOIN posts p ON p.site_id = s.id
          GROUP BY s.id
          ORDER BY s.created_at DESC`
        )
        .all();

      return rows.map((row) => ({
        ...mapSiteRow(row),
        postCount: Number(row.post_count ?? 0),
        completedCount: Number(row.completed_count ?? 0),
        totalWords: Number(row.total_words ?? 0),
      }));
    },

    async getSiteById(id) {
      return readSiteByIdSync(id);
    },

    async getSiteBySlug(slug) {
      return readSiteBySlugSync(slug);
    },

    async getPostById(postId) {
      return readPostByIdSync(postId);
    },

    async getPostBySlugs(siteSlug, postSlug) {
      const siteWithPosts = readSiteBySlugSync(siteSlug);
      if (!siteWithPosts) return null;
      const post = siteWithPosts.posts.find((p) => p.slug === postSlug);
      if (!post) return null;
      const { posts, ...site } = siteWithPosts;
      return { site, post, allPosts: posts };
    },

    async updateSiteBrand(siteId, patch) {
      const existing = readSiteByIdSync(siteId);
      if (!existing) return null;

      const nextColor = patch.brandColor
        ? normalizeHex(patch.brandColor)
        : existing.brandColor;
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE sites SET
          company_name = ?, tagline = ?, logo_url = ?, brand_color = ?,
          layout_variant = ?, tone = ?, target_audience = ?, cta_label = ?, cta_url = ?,
          updated_at = ?
         WHERE id = ?`
      ).run(
        patch.companyName?.trim() || existing.companyName,
        patch.tagline !== undefined ? patch.tagline.trim() : existing.tagline,
        patch.logoUrl?.trim() || existing.logoUrl,
        nextColor,
        patch.layoutVariant ?? existing.layoutVariant,
        patch.tone ?? existing.tone,
        patch.targetAudience !== undefined
          ? patch.targetAudience.trim()
          : existing.targetAudience,
        patch.ctaLabel !== undefined ? patch.ctaLabel.trim() : existing.ctaLabel,
        patch.ctaUrl !== undefined ? patch.ctaUrl.trim() : existing.ctaUrl,
        now,
        siteId
      );

      return readSiteByIdSync(siteId);
    },

    async updatePostContent(postId, patch) {
      const existing = readPostByIdSync(postId);
      if (!existing) return null;

      const contentMarkdown =
        patch.contentMarkdown !== undefined
          ? patch.contentMarkdown
          : existing.contentMarkdown;
      const wordCount = countWords(contentMarkdown);
      const readingTimeMinutes = estimateReadingTime(wordCount);
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE posts SET
          title = ?,
          meta_description = ?,
          content_markdown = ?,
          word_count = ?,
          reading_time_minutes = ?,
          model_used = ?,
          provider_used = ?,
          generation_ms = ?,
          status = ?,
          error_message = ?,
          updated_at = ?
         WHERE id = ?`
      ).run(
        patch.title !== undefined
          ? patch.title.trim() || existing.title
          : existing.title,
        patch.metaDescription !== undefined
          ? patch.metaDescription.trim()
          : existing.metaDescription,
        contentMarkdown,
        wordCount,
        readingTimeMinutes,
        patch.modelUsed !== undefined ? patch.modelUsed : existing.modelUsed,
        patch.providerUsed !== undefined
          ? patch.providerUsed
          : existing.providerUsed,
        patch.generationMs !== undefined
          ? patch.generationMs
          : existing.generationMs,
        patch.status !== undefined ? patch.status : existing.status,
        patch.errorMessage !== undefined
          ? patch.errorMessage
          : existing.errorMessage,
        now,
        postId
      );

      return readPostByIdSync(postId);
    },

    async addTopicToSite(siteId, topic) {
      const site = readSiteByIdSync(siteId);
      if (!site) throw new Error("Site not found");
      if (site.posts.length >= 10) {
        throw new Error("A site can have up to 10 blog pages.");
      }

      const existingSlugs = new Set(site.posts.map((p) => p.slug));
      const base = slugify(topic).slice(0, 72);
      let slug = base;
      let n = 2;
      while (existingSlugs.has(slug)) {
        slug = `${base}-${n++}`;
      }

      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      const position = site.posts.length + 1;

      db.prepare(
        `INSERT INTO posts (
          id, site_id, position, topic, slug, title, meta_description,
          content_markdown, word_count, reading_time_minutes,
          model_used, provider_used, generation_ms, status, error_message,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, '', '', 0, 1, '', '', 0, 'pending', NULL, ?, ?)`
      ).run(id, siteId, position, topic.trim(), slug, topic.trim(), now, now);

      const created = readPostByIdSync(id);
      if (!created) throw new Error("Failed to insert topic");
      return created;
    },

    async deleteSite(siteId) {
      const result = db.prepare("DELETE FROM sites WHERE id = ?").run(siteId);
      return result.changes > 0;
    },
  };
}

/* ============================================================================
 * 2. Document Store Backend (Shared by Upstash Redis/KV REST & /tmp JSON)
 * ============================================================================ */
function createDocumentBackend(
  kind: "kv" | "json",
  loadAllSites: () => Promise<SiteWithPosts[]>,
  saveAllSites: (sites: SiteWithPosts[]) => Promise<void>
): StoreBackend {
  let writeChain: Promise<unknown> = Promise.resolve();
  const enqueueWrite = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = writeChain.then(fn, fn);
    writeChain = next.catch(() => {});
    return next;
  };

  const applyBrandPatch = (
    site: SiteWithPosts,
    patch: Parameters<StoreBackend["updateSiteBrand"]>[1]
  ): SiteWithPosts => {
    const nextColor = patch.brandColor
      ? normalizeHex(patch.brandColor)
      : site.brandColor;
    return {
      ...site,
      companyName: patch.companyName?.trim() || site.companyName,
      tagline:
        patch.tagline !== undefined ? patch.tagline.trim() : site.tagline,
      logoUrl: patch.logoUrl?.trim() || site.logoUrl,
      brandColor: nextColor,
      layoutVariant: patch.layoutVariant ?? site.layoutVariant,
      tone: patch.tone ?? site.tone,
      targetAudience:
        patch.targetAudience !== undefined
          ? patch.targetAudience.trim()
          : site.targetAudience,
      ctaLabel:
        patch.ctaLabel !== undefined ? patch.ctaLabel.trim() : site.ctaLabel,
      ctaUrl: patch.ctaUrl !== undefined ? patch.ctaUrl.trim() : site.ctaUrl,
      updatedAt: new Date().toISOString(),
    };
  };

  return {
    kind,
    createSite(input) {
      return enqueueWrite(async () => {
        const sites = await loadAllSites();
        const siteDoc = makeNewSiteDocument(
          sites.map((s) => s.slug),
          input
        );
        await saveAllSites([siteDoc, ...sites]);
        return siteDoc;
      });
    },

    async listSites() {
      const sites = await loadAllSites();
      return [...sites]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(summarizeSite);
    },

    async getSiteById(id) {
      const sites = await loadAllSites();
      return sites.find((s) => s.id === id) ?? null;
    },

    async getSiteBySlug(slug) {
      const sites = await loadAllSites();
      return sites.find((s) => s.slug === slug) ?? null;
    },

    async getPostById(postId) {
      const sites = await loadAllSites();
      for (const s of sites) {
        const found = s.posts.find((p) => p.id === postId);
        if (found) return found;
      }
      return null;
    },

    async getPostBySlugs(siteSlug, postSlug) {
      const sites = await loadAllSites();
      const siteWithPosts = sites.find((s) => s.slug === siteSlug);
      if (!siteWithPosts) return null;
      const post = siteWithPosts.posts.find((p) => p.slug === postSlug);
      if (!post) return null;
      const { posts, ...site } = siteWithPosts;
      return { site, post, allPosts: posts };
    },

    updateSiteBrand(siteId, patch) {
      return enqueueWrite(async () => {
        const sites = await loadAllSites();
        const idx = sites.findIndex((s) => s.id === siteId);
        if (idx === -1) return null;
        const updated = applyBrandPatch(sites[idx], patch);
        sites[idx] = updated;
        await saveAllSites(sites);
        return updated;
      });
    },

    updatePostContent(postId, patch) {
      return enqueueWrite(async () => {
        const sites = await loadAllSites();
        for (let i = 0; i < sites.length; i++) {
          const pIdx = sites[i].posts.findIndex((p) => p.id === postId);
          if (pIdx === -1) continue;

          const existing = sites[i].posts[pIdx];
          const contentMarkdown =
            patch.contentMarkdown !== undefined
              ? patch.contentMarkdown
              : existing.contentMarkdown;
          const wordCount = countWords(contentMarkdown);
          const updatedPost: PostRecord = {
            ...existing,
            title:
              patch.title !== undefined
                ? patch.title.trim() || existing.title
                : existing.title,
            metaDescription:
              patch.metaDescription !== undefined
                ? patch.metaDescription.trim()
                : existing.metaDescription,
            contentMarkdown,
            wordCount,
            readingTimeMinutes: estimateReadingTime(wordCount),
            modelUsed:
              patch.modelUsed !== undefined ? patch.modelUsed : existing.modelUsed,
            providerUsed:
              patch.providerUsed !== undefined
                ? patch.providerUsed
                : existing.providerUsed,
            generationMs:
              patch.generationMs !== undefined
                ? patch.generationMs
                : existing.generationMs,
            status: patch.status !== undefined ? patch.status : existing.status,
            errorMessage:
              patch.errorMessage !== undefined
                ? patch.errorMessage
                : existing.errorMessage,
            updatedAt: new Date().toISOString(),
          };

          sites[i].posts[pIdx] = updatedPost;
          await saveAllSites(sites);
          return updatedPost;
        }
        return null;
      });
    },

    addTopicToSite(siteId, topic) {
      return enqueueWrite(async () => {
        const sites = await loadAllSites();
        const idx = sites.findIndex((s) => s.id === siteId);
        if (idx === -1) throw new Error("Site not found");
        if (sites[idx].posts.length >= 10) {
          throw new Error("A site can have up to 10 blog pages.");
        }

        const existingSlugs = new Set(sites[idx].posts.map((p) => p.slug));
        const base = slugify(topic).slice(0, 72);
        let slug = base;
        let n = 2;
        while (existingSlugs.has(slug)) {
          slug = `${base}-${n++}`;
        }

        const now = new Date().toISOString();
        const post: PostRecord = {
          id: crypto.randomUUID(),
          siteId,
          position: sites[idx].posts.length + 1,
          topic: topic.trim(),
          slug,
          title: topic.trim(),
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

        sites[idx].posts.push(post);
        await saveAllSites(sites);
        return post;
      });
    },

    deleteSite(siteId) {
      return enqueueWrite(async () => {
        const sites = await loadAllSites();
        const next = sites.filter((s) => s.id !== siteId);
        if (next.length === sites.length) return false;
        await saveAllSites(next);
        return true;
      });
    },
  };
}

function createJsonFallbackBackend(): StoreBackend {
  const filePath = path.join(os.tmpdir(), "brandpress-store.json");
  let memoryCache: SiteWithPosts[] | null = null;

  const load = async (): Promise<SiteWithPosts[]> => {
    if (memoryCache) return memoryCache;
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf8");
        memoryCache = JSON.parse(raw) as SiteWithPosts[];
        return memoryCache;
      }
    } catch {
      // ignore corrupted tmp file
    }
    memoryCache = [];
    return memoryCache;
  };

  const save = async (sites: SiteWithPosts[]): Promise<void> => {
    memoryCache = sites;
    try {
      fs.writeFileSync(filePath, JSON.stringify(sites), "utf8");
    } catch {
      // keep in memory if tmp write fails
    }
  };

  return createDocumentBackend("json", load, save);
}

function createUpstashKvBackend(url: string, token: string): StoreBackend {
  const KEY = "brandpress:sites:v1";
  const baseUrl = url.replace(/\/$/, "");

  const load = async (): Promise<SiteWithPosts[]> => {
    const res = await fetch(`${baseUrl}/get/${encodeURIComponent(KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`KV GET failed (${res.status})`);
    }
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return [];
    return JSON.parse(json.result) as SiteWithPosts[];
  };

  const save = async (sites: SiteWithPosts[]): Promise<void> => {
    const res = await fetch(`${baseUrl}/set/${encodeURIComponent(KEY)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(sites)),
    });
    if (!res.ok) {
      throw new Error(`KV SET failed (${res.status})`);
    }
  };

  return createDocumentBackend("kv", load, save);
}

let backendInstance: StoreBackend | null = null;

function getBackend(): StoreBackend {
  if (backendInstance) return backendInstance;

  const kvUrl =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const kvToken =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (kvUrl && kvToken) {
    backendInstance = createUpstashKvBackend(kvUrl, kvToken);
    return backendInstance;
  }

  const DatabaseSync = loadSqliteConstructor();
  if (DatabaseSync) {
    try {
      backendInstance = createSqliteBackend(
        DatabaseSync,
        resolveWritableSqlitePath()
      );
      return backendInstance;
    } catch {
      try {
        backendInstance = createSqliteBackend(
          DatabaseSync,
          path.join(os.tmpdir(), "brandpress.db")
        );
        return backendInstance;
      } catch {
        // fall through to JSON store
      }
    }
  }

  backendInstance = createJsonFallbackBackend();
  return backendInstance;
}

export function getStorageMode(): "kv" | "sqlite" | "json" {
  return getBackend().kind;
}

export function resetDbForTests(customPath = ":memory:"): void {
  process.env.DATABASE_PATH = customPath;
  backendInstance = null;
  getBackend();
}

export async function createSiteWithTopics(
  input: CreateSiteInput
): Promise<SiteWithPosts> {
  return getBackend().createSite(input);
}

export async function listSites(): Promise<SiteSummary[]> {
  return getBackend().listSites();
}

export async function getSiteById(siteId: string): Promise<SiteWithPosts | null> {
  return getBackend().getSiteById(siteId);
}

export async function getSiteBySlug(
  slug: string
): Promise<SiteWithPosts | null> {
  return getBackend().getSiteBySlug(slug);
}

export async function getPostById(postId: string): Promise<PostRecord | null> {
  return getBackend().getPostById(postId);
}

export async function getPostBySlugs(
  siteSlug: string,
  postSlug: string
): Promise<{ site: SiteRecord; post: PostRecord; allPosts: PostRecord[] } | null> {
  return getBackend().getPostBySlugs(siteSlug, postSlug);
}

export async function updateSiteBrand(
  siteId: string,
  patch: Parameters<StoreBackend["updateSiteBrand"]>[1]
): Promise<SiteWithPosts | null> {
  return getBackend().updateSiteBrand(siteId, patch);
}

export async function updatePostContent(
  postId: string,
  patch: Parameters<StoreBackend["updatePostContent"]>[1]
): Promise<PostRecord | null> {
  return getBackend().updatePostContent(postId, patch);
}

export async function addTopicToSite(
  siteId: string,
  topic: string
): Promise<PostRecord> {
  return getBackend().addTopicToSite(siteId, topic);
}

export async function deleteSite(siteId: string): Promise<boolean> {
  return getBackend().deleteSite(siteId);
}
