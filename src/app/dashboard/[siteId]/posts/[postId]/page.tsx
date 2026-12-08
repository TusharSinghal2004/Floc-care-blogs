import { getPostById, getSiteById, listSites } from "@/lib/db";
import { StudioHeader } from "@/components/StudioHeader";
import { PostEditorClient } from "@/components/PostEditorClient";

export const dynamic = "force-dynamic";

export default async function PostEditorPage({
  params,
}: {
  params: Promise<{ siteId: string; postId: string }>;
}) {
  const { siteId, postId } = await params;
  const site = await getSiteById(siteId);
  const dbPost = await getPostById(postId);
  const post = dbPost && site && dbPost.siteId === site.id ? dbPost : null;
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="portals" sitesCount={sites.length} />
      <PostEditorClient
        siteId={siteId}
        postId={postId}
        initialSite={site}
        initialPost={post}
      />
    </div>
  );
}
