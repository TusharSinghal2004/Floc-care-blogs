import JSZip from "jszip";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addTopicToSite,
  createSiteWithTopics,
  deleteSite,
  getPostBySlugs,
  listSites,
  resetDbForTests,
  updatePostContent,
  updateSiteBrand,
} from "@/lib/db";
import { buildStaticSiteZip } from "@/lib/static-export";

describe("SQLite store & Static ZIP exporter", () => {
  beforeEach(() => {
    resetDbForTests(":memory:");
  });

  it("creates a 10-page brand portal, updates posts, enforces 10-topic cap, and exports ZIP", async () => {
    const topics = Array.from({ length: 10 }, (_, i) => `Topic Number ${i + 1}`);
    const site = await createSiteWithTopics({
      companyName: "FlocCare",
      tagline: "Connected healthcare",
      logoUrl: "/sample-logos/floccare.svg",
      brandColor: "#5746e3",
      useCase: "healthcare-wellness",
      layoutVariant: "modern",
      tone: "empathetic",
      topics,
    });

    expect(site.slug).toBe("floccare");
    expect(site.brandColor).toBe("#5746E3");
    expect(site.posts).toHaveLength(10);

    // Enforces 10-topic cap
    await expect(addTopicToSite(site.id, "Topic 11")).rejects.toThrow(
      /up to 10/i
    );

    // Update post content & verify word count
    const firstPost = site.posts[0];
    const body = Array.from({ length: 1020 }, (_, i) => `word${i}`).join(" ");
    const updatedPost = await updatePostContent(firstPost.id, {
      title: "Custom Title 1",
      metaDescription: "Meta 1",
      contentMarkdown: `## Overview\n\n${body}`,
      status: "completed",
      modelUsed: "openai-fast",
      providerUsed: "Pollinations Free LLM",
    });
    expect(updatedPost?.wordCount).toBeGreaterThanOrEqual(1000);

    // Resolve by siteSlug + postSlug
    const resolved = await getPostBySlugs("floccare", firstPost.slug);
    expect(resolved?.post.title).toBe("Custom Title 1");

    // Update brand color
    const rebranded = await updateSiteBrand(site.id, { brandColor: "#059669" });
    expect(rebranded?.brandColor).toBe("#059669");

    // Static ZIP export contains index.html + all 10 html pages + styles.css + sitemap.xml
    const zipBuffer = await buildStaticSiteZip(rebranded!);
    const loadedZip = await JSZip.loadAsync(zipBuffer);
    const files = Object.keys(loadedZip.files);
    expect(files).toContain("index.html");
    expect(files).toContain("styles.css");
    expect(files).toContain("sitemap.xml");
    for (const post of site.posts) {
      expect(files).toContain(`${post.slug}.html`);
    }

    expect(await listSites()).toHaveLength(1);
    expect(await deleteSite(site.id)).toBe(true);
    expect(await listSites()).toHaveLength(0);
  });
});
