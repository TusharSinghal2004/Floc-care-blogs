import { getSiteById, updatePostContent } from "@/lib/db";
import { generateBlogArticle } from "@/lib/llm";
import type { GenerationStreamEvent, PostRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(
  req: Request,
  context: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await context.params;
  const site = await getSiteById(siteId);
  if (!site) {
    return new Response(JSON.stringify({ error: "Site not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  let forceAll = false;
  try {
    const body = (await req.json()) as { force?: boolean };
    forceAll = Boolean(body?.force);
  } catch {
    // Empty body defaults to generating pending/failed posts
  }

  const targets = site.posts.filter((p) =>
    forceAll ? true : p.status !== "completed"
  );

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: GenerationStreamEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Client disconnected
        }
      };

      const totalCount = targets.length;
      let completedCount = 0;

      send({
        type: "pipeline_start",
        siteId: site.id,
        totalCount,
        completedCount: 0,
      });

      if (targets.length === 0) {
        send({
          type: "pipeline_complete",
          siteId: site.id,
          totalCount: 0,
          completedCount: 0,
        });
        controller.close();
        return;
      }

      const hasFastKey =
        site.provider !== "pollinations" &&
        Boolean(
          process.env.GEMINI_API_KEY ||
            process.env.GROQ_API_KEY ||
            process.env.OPENROUTER_API_KEY ||
            process.env.CUSTOM_LLM_BASE_URL
        );
      const concurrency = hasFastKey ? 3 : 1;
      let cursor = 0;

      const processOne = async (post: PostRecord) => {
        if (req.signal.aborted) return;

        await updatePostContent(post.id, { status: "generating", errorMessage: null });
        send({
          type: "post_start",
          siteId: site.id,
          postId: post.id,
          position: post.position,
          topic: post.topic,
          stage: "Queued in AI pipeline",
        });

        try {
          const generated = await generateBlogArticle({
            site,
            topic: post.topic,
            onStage: (stage) => {
              send({
                type: "post_progress",
                siteId: site.id,
                postId: post.id,
                position: post.position,
                stage,
              });
            },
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

          completedCount++;
          send({
            type: "post_complete",
            siteId: site.id,
            postId: post.id,
            position: post.position,
            topic: post.topic,
            title: saved?.title || generated.title,
            slug: post.slug,
            wordCount: saved?.wordCount ?? generated.wordCount,
            modelUsed: generated.modelUsed,
            providerUsed: generated.providerUsed,
            generationMs: generated.generationMs,
            completedCount,
            totalCount,
          });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Unknown generation error";
          await updatePostContent(post.id, {
            status: "failed",
            errorMessage: message,
          });

          send({
            type: "post_error",
            siteId: site.id,
            postId: post.id,
            position: post.position,
            topic: post.topic,
            error: message,
            completedCount,
            totalCount,
          });
        }
      };

      const workers = Array.from(
        { length: Math.min(concurrency, targets.length) },
        async () => {
          while (cursor < targets.length && !req.signal.aborted) {
            const idx = cursor++;
            await processOne(targets[idx]);
          }
        }
      );

      await Promise.all(workers);

      send({
        type: "pipeline_complete",
        siteId: site.id,
        completedCount,
        totalCount,
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
