import fs from "node:fs";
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

function loadSqliteConstructor(): DatabaseSyncConstructor {
  const builtin = process.getBuiltinModule?.("node:sqlite") as
    | { DatabaseSync?: DatabaseSyncConstructor }
    | undefined;
  if (builtin?.DatabaseSync) {
    return builtin.DatabaseSync;
  }
  throw new Error(
    "Node built-in node:sqlite is unavailable. Please run on Node.js 22.5+ or 24+."
  );
}

let dbInstance: SqliteDatabase | null = null;

function getDbPath(): string {
  if (process.env.DATABASE_PATH) {
    return process.env.DATABASE_PATH;
  }
  return path.join(process.cwd(), "data", "brandpress.db");
}

export function getDb(): SqliteDatabase {
  if (dbInstance) return dbInstance;

  const dbPath = getDbPath();
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const DatabaseSync = loadSqliteConstructor();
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

  dbInstance = db;
  return db;
}

export function resetDbForTests(customPath = ":memory:"): SqliteDatabase {
  process.env.DATABASE_PATH = customPath;
  dbInstance = null;
  return getDb();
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

function ensureUniqueSiteSlug(db: SqliteDatabase, companyName: string): string {
  const base = slugify(companyName);
  const existing = db
    .prepare("SELECT slug FROM sites WHERE slug = ? OR slug LIKE ?")
    .all(base, `${base}-%`)
    .map((r) => String(r.slug));

  if (!existing.includes(base)) return base;
  let counter = 2;
  while (existing.includes(`${base}-${counter}`)) {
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

export function createSiteWithTopics(input: CreateSiteInput): SiteWithPosts {
  const db = getDb();
  const now = new Date().toISOString();
  const siteId = crypto.randomUUID();
  const siteSlug = ensureUniqueSiteSlug(db, input.companyName);
  const brandColor = normalizeHex(input.brandColor);
  const cleanTopics = input.topics
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (cleanTopics.length === 0) {
    throw new Error("At least 1 blog topic is required.");
  }

  const postSlugs = deduplicatePostSlugs(cleanTopics);

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO sites (
        id, slug, company_name, tagline, logo_url, brand_color,
        use_case, layout_variant, tone, target_audience, cta_label, cta_url,
        provider, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      siteId,
      siteSlug,
      input.companyName.trim(),
      (input.tagline ?? "").trim(),
      input.logoUrl.trim(),
      brandColor,
      input.useCase,
      input.layoutVariant,
      input.tone,
      (input.targetAudience ?? "").trim(),
      (input.ctaLabel ?? "").trim(),
      (input.ctaUrl ?? "").trim(),
      input.provider ?? "auto",
      now,
      now
    );

    const insertPost = db.prepare(
      `INSERT INTO posts (
        id, site_id, position, topic, slug, title, meta_description,
        content_markdown, word_count, reading_time_minutes,
        model_used, provider_used, generation_ms, status, error_message,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, '', '', 0, 1, '', '', 0, 'pending', NULL, ?, ?)`
    );

    cleanTopics.forEach((topic, idx) => {
      insertPost.run(
        crypto.randomUUID(),
        siteId,
        idx + 1,
        topic,
        postSlugs[idx],
        topic,
        now,
        now
      );
    });

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const created = getSiteById(siteId);
  if (!created) throw new Error("Failed to read newly created site.");
  return created;
}

export interface SiteSummary extends SiteRecord {
  postCount: number;
  completedCount: number;
  totalWords: number;
}

export function listSites(): SiteSummary[] {
  const db = getDb();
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
}

export function getSiteById(siteId: string): SiteWithPosts | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM sites WHERE id = ?").get(siteId);
  if (!row) return null;
  const posts = db
    .prepare("SELECT * FROM posts WHERE site_id = ? ORDER BY position ASC")
    .all(siteId)
    .map(mapPostRow);
  return { ...mapSiteRow(row), posts };
}

export function getSiteBySlug(slug: string): SiteWithPosts | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM sites WHERE slug = ?").get(slug);
  if (!row) return null;
  const site = mapSiteRow(row);
  const posts = db
    .prepare("SELECT * FROM posts WHERE site_id = ? ORDER BY position ASC")
    .all(site.id)
    .map(mapPostRow);
  return { ...site, posts };
}

export function getPostById(postId: string): PostRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM posts WHERE id = ?").get(postId);
  return row ? mapPostRow(row) : null;
}

export function getPostBySlugs(
  siteSlug: string,
  postSlug: string
): { site: SiteRecord; post: PostRecord; allPosts: PostRecord[] } | null {
  const siteWithPosts = getSiteBySlug(siteSlug);
  if (!siteWithPosts) return null;
  const post = siteWithPosts.posts.find((p) => p.slug === postSlug);
  if (!post) return null;
  const { posts, ...site } = siteWithPosts;
  return { site, post, allPosts: posts };
}

export function updateSiteBrand(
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
): SiteWithPosts | null {
  const db = getDb();
  const existing = getSiteById(siteId);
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

  return getSiteById(siteId);
}

export function updatePostContent(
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
): PostRecord | null {
  const db = getDb();
  const existing = getPostById(postId);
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
    patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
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

  return getPostById(postId);
}

export function addTopicToSite(siteId: string, topic: string): PostRecord {
  const db = getDb();
  const site = getSiteById(siteId);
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

  const created = getPostById(id);
  if (!created) throw new Error("Failed to insert topic");
  return created;
}

export function deleteSite(siteId: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM sites WHERE id = ?").run(siteId);
  return result.changes > 0;
}
