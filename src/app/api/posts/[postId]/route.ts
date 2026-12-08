import { NextResponse } from "next/server";
import { z } from "zod";
import { getPostById, getSiteById, updatePostContent } from "@/lib/db";
import { generateBlogArticle } from "@/lib/llm";
import { updatePostSchema } from "@/lib/validation";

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
  try {
    const { postId } = await context.params;
    const post = await getPostById(postId);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    const site = await getSiteById(post.siteId);
    if (!site) {
      return NextResponse.json({ error: "Parent site not found" }, { status: 404 });
    }

    let customInstructions = "";
    try {
      const body = await req.json();
      const parsed = z
        .object({ customInstructions: z.string().max(600).optional() })
        .safeParse(body);
      if (parsed.success && parsed.data.customInstructions) {
        customInstructions = parsed.data.customInstructions;
      }
    } catch {
      // Optional body
    }

    await updatePostContent(post.id, { status: "generating", errorMessage: null });

    const generated = await generateBlogArticle({
      site,
      topic: post.topic,
      customInstructions,
    });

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
  } catch (err) {
    const { postId } = await context.params;
    const message = err instanceof Error ? err.message : "Regeneration failed";
    await updatePostContent(postId, { status: "failed", errorMessage: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
