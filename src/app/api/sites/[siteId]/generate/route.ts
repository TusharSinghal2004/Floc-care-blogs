import { getSiteById, updatePostContent } from "@/lib/db";
import { generateBlogArticle } from "@/lib/llm";
import type {
  GenerationStreamEvent,
  PostRecord,
  SiteWithPosts,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(
  req: Request,
  context: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await context.params;
  let forceAll = false;
  let fallbackSite: SiteWithPosts | null = null;

  try {
    const body = (await req.json()) as {
      force?: boolean;
      site?: SiteWithPosts;
    };
    forceAll = Boolean(body?.force);
    if (body?.site && body.site.id === siteId) {
      fallbackSite = body.site;
    }
  } catch {
    // Optional body
  }

  let site = await getSiteById(siteId);
  const hasServerRecord = Boolean(site);
  if (!site) {
    site = fallbackSite;
  }

  if (!site) {
    return new Response(JSON.stringify({ error: "Site not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const activeSite = site;
  const targets = activeSite.posts.filter((p) =>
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
        siteId: activeSite.id,
        totalCount,
        completedCount: 0,
      });

      if (targets.length === 0) {
        send({
          type: "pipeline_complete",
          siteId: activeSite.id,
          totalCount: 0,
          completedCount: 0,
        });
        controller.close();
        return;
      }

      const hasFastKey =
        activeSite.provider !== "pollinations" &&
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

        if (hasServerRecord) {
          await updatePostContent(post.id, {
            status: "generating",
            errorMessage: null,
          });
        }

        send({
          type: "post_start",
          siteId: activeSite.id,
          postId: post.id,
          position: post.position,
          topic: post.topic,
          stage: "Queued in AI pipeline",
        });

        try {
          const generated = await generateBlogArticle({
            site: activeSite,
            topic: post.topic,
            onStage: (stage) => {
              send({
                type: "post_progress",
                siteId: activeSite.id,
                postId: post.id,
                position: post.position,
                stage,
              });
            },
          });

          const saved = hasServerRecord
            ? await updatePostContent(post.id, {
                title: generated.title,
                metaDescription: generated.metaDescription,
                contentMarkdown: generated.contentMarkdown,
                modelUsed: generated.modelUsed,
                providerUsed: generated.providerUsed,
                generationMs: generated.generationMs,
                status: "completed",
                errorMessage: null,
              })
            : null;

          completedCount++;
          send({
            type: "post_complete",
            siteId: activeSite.id,
            postId: post.id,
            position: post.position,
            topic: post.topic,
            title: saved?.title || generated.title,
            slug: post.slug,
            metaDescription:
              saved?.metaDescription || generated.metaDescription,
            contentMarkdown:
              saved?.contentMarkdown || generated.contentMarkdown,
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
          if (hasServerRecord) {
            await updatePostContent(post.id, {
              status: "failed",
              errorMessage: message,
            });
          }

          send({
            type: "post_error",
            siteId: activeSite.id,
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
        siteId: activeSite.id,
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
