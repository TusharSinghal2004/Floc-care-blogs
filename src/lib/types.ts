export type UseCaseId =
  | "thought-leadership"
  | "healthcare-wellness"
  | "ecommerce-guides"
  | "developer-docs"
  | "agency-microsite"
  | "newsletter-media";

export type LayoutVariant = "editorial" | "modern" | "minimal";

export type WritingTone =
  | "authoritative"
  | "conversational"
  | "technical"
  | "empathetic"
  | "executive";

export type LlmProviderId =
  | "auto"
  | "pollinations"
  | "gemini"
  | "groq"
  | "openrouter"
  | "custom";

export type PostStatus = "pending" | "generating" | "completed" | "failed";

export interface SiteRecord {
  id: string;
  slug: string;
  companyName: string;
  tagline: string;
  logoUrl: string;
  brandColor: string;
  useCase: UseCaseId;
  layoutVariant: LayoutVariant;
  tone: WritingTone;
  targetAudience: string;
  ctaLabel: string;
  ctaUrl: string;
  provider: LlmProviderId;
  createdAt: string;
  updatedAt: string;
}

export interface PostRecord {
  id: string;
  siteId: string;
  position: number;
  topic: string;
  slug: string;
  title: string;
  metaDescription: string;
  contentMarkdown: string;
  wordCount: number;
  readingTimeMinutes: number;
  modelUsed: string;
  providerUsed: string;
  generationMs: number;
  status: PostStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SiteWithPosts extends SiteRecord {
  posts: PostRecord[];
}

export interface CreateSiteInput {
  companyName: string;
  tagline?: string;
  logoUrl: string;
  brandColor: string;
  useCase: UseCaseId;
  layoutVariant: LayoutVariant;
  tone: WritingTone;
  targetAudience?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  provider?: LlmProviderId;
  topics: string[];
}

export interface UseCasePreset {
  id: UseCaseId;
  label: string;
  shortDescription: string;
  defaultTone: WritingTone;
  defaultLayout: LayoutVariant;
  defaultAudience: string;
  defaultCtaLabel: string;
  promptDirective: string;
  sampleTopics: string[];
}

export interface BrandSample {
  id: string;
  label: string;
  companyName: string;
  tagline: string;
  brandColor: string;
  logoUrl: string;
  useCase: UseCaseId;
  layoutVariant: LayoutVariant;
  tone: WritingTone;
  targetAudience: string;
  ctaLabel: string;
  ctaUrl: string;
  topics: string[];
}

export interface GenerationStreamEvent {
  type:
    | "pipeline_start"
    | "post_start"
    | "post_progress"
    | "post_complete"
    | "post_error"
    | "pipeline_complete";
  siteId: string;
  postId?: string;
  position?: number;
  topic?: string;
  title?: string;
  slug?: string;
  metaDescription?: string;
  contentMarkdown?: string;
  wordCount?: number;
  modelUsed?: string;
  providerUsed?: string;
  generationMs?: number;
  stage?: string;
  error?: string;
  completedCount?: number;
  totalCount?: number;
}
