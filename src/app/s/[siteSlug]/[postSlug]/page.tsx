import type { Metadata } from "next";
import { getPostBySlugs } from "@/lib/db";
import { HostedPostView } from "@/components/HostedPostView";
import { ClientHostedPost } from "@/components/ClientHostedPost";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteSlug: string; postSlug: string }>;
}): Promise<Metadata> {
  const { siteSlug, postSlug } = await params;
  const data = await getPostBySlugs(siteSlug, postSlug);
  if (!data) return { title: "Blog Article" };

  return {
    title: `${data.post.title} | ${data.site.companyName}`,
    description:
      data.post.metaDescription ||
      `Read "${data.post.topic}" on ${data.site.companyName}.`,
    icons: {
      icon: data.site.logoUrl,
    },
    openGraph: {
      title: data.post.title,
      description: data.post.metaDescription,
      type: "article",
    },
  };
}

export default async function HostedPostPage({
  params,
}: {
  params: Promise<{ siteSlug: string; postSlug: string }>;
}) {
  const { siteSlug, postSlug } = await params;
  const data = await getPostBySlugs(siteSlug, postSlug);

  if (!data || data.post.status !== "completed") {
    const serverSite = data
      ? { ...data.site, posts: data.allPosts }
      : null;
    return (
      <ClientHostedPost
        siteSlug={siteSlug}
        postSlug={postSlug}
        serverSite={serverSite}
      />
    );
  }

  return (
    <HostedPostView
      site={data.site}
      post={data.post}
      allPosts={data.allPosts}
    />
  );
}
