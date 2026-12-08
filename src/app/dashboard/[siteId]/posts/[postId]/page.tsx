import { notFound } from "next/navigation";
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
  const post = await getPostById(postId);
  if (!site || !post || post.siteId !== site.id) notFound();

  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="portals" sitesCount={sites.length} />
      <PostEditorClient site={site} initialPost={post} />
    </div>
  );
}
