import { NextResponse } from "next/server";
import { z } from "zod";
import { getPostById, getSiteById, updatePostContent } from "@/lib/db";
import { generateBlogArticle } from "@/lib/llm";
import { countWords, estimateReadingTime } from "@/lib/markdown";
import { updatePostSchema } from "@/lib/validation";
import type { PostRecord, SiteRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function PATCH(
  req: Request,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const { postId } = await context.params;
    const body = await req.json();
    const parsed = updatePostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid post update" },
        { status: 400 }
      );
    }

    const updated = await updatePostContent(postId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    return NextResponse.json({ post: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update post" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ postId: string }> }
) {
  const { postId } = await context.params;
  let customInstructions = "";
  let fallbackSite: SiteRecord | null = null;
  let fallbackPost: PostRecord | null = null;

  try {
    const body = (await req.json()) as {
      customInstructions?: string;
      site?: SiteRecord;
      post?: PostRecord;
    };
    const parsed = z
      .object({ customInstructions: z.string().max(600).optional() })
      .safeParse(body);
    if (parsed.success && parsed.data.customInstructions) {
      customInstructions = parsed.data.customInstructions;
    }
    if (body?.site && body?.post && body.post.id === postId) {
      fallbackSite = body.site;
      fallbackPost = body.post;
    }
  } catch {
    // Optional body
  }

  try {
    const dbPost = await getPostById(postId);
    const dbSite = dbPost ? await getSiteById(dbPost.siteId) : null;
    const post = dbPost ?? fallbackPost;
    const site = dbSite ?? fallbackSite;

    if (!post || !site) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const hasServerRecord = Boolean(dbPost && dbSite);
    if (hasServerRecord) {
      await updatePostContent(post.id, {
        status: "generating",
        errorMessage: null,
      });
    }

    const generated = await generateBlogArticle({
      site,
      topic: post.topic,
      customInstructions,
    });

    if (hasServerRecord) {
      const saved = await updatePostContent(post.id, {
        title: generated.title,
        metaDescription: generated.metaDescription,
        contentMarkdown: generated.contentMarkdown,
        modelUsed: generated.modelUsed,
        providerUsed: generated.providerUsed,
        generationMs: generated.generationMs,
        status: "completed",
        errorMessage: null,
      });
      return NextResponse.json({ post: saved });
    }

    const wordCount = countWords(generated.contentMarkdown);
    const ephemeralPost: PostRecord = {
      ...post,
      title: generated.title,
      metaDescription: generated.metaDescription,
      contentMarkdown: generated.contentMarkdown,
      wordCount,
      readingTimeMinutes: estimateReadingTime(wordCount),
      modelUsed: generated.modelUsed,
      providerUsed: generated.providerUsed,
      generationMs: generated.generationMs,
      status: "completed",
      errorMessage: null,
      updatedAt: new Date().toISOString(),
    };
    return NextResponse.json({ post: ephemeralPost });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Regeneration failed";
    await updatePostContent(postId, {
      status: "failed",
      errorMessage: message,
    }).catch(() => {});
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
