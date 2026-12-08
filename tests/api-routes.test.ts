import { beforeEach, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/lib/db";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as providersGet } from "@/app/api/providers/route";
import { GET as sitesGet, POST as sitesPost } from "@/app/api/sites/route";
import {
  GET as siteGet,
  PATCH as sitePatch,
  POST as siteAddTopicPost,
  DELETE as siteDelete,
} from "@/app/api/sites/[siteId]/route";
import { PATCH as postPatch } from "@/app/api/posts/[postId]/route";
import {
  GET as exportGet,
  POST as exportPost,
} from "@/app/api/sites/[siteId]/export/route";

function jsonReq(url: string, method: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("API routes for UI buttons & actions", () => {
  beforeEach(() => {
    resetDbForTests(":memory:");
  });

  it("health & providers endpoints respond 200", async () => {
    const h = await healthGet();
    expect(h.status).toBe(200);
    const p = await providersGet();
    expect(p.status).toBe(200);
    const pJson = await p.json();
    expect(Array.isArray(pJson.providers)).toBe(true);
  });

  it("creates site, adds topic, updates brand, edits post, exports ZIP, and deletes site", async () => {
    // 1. Create Portal (Step 3 Create button)
    const createRes = await sitesPost(
      jsonReq("http://localhost/api/sites", "POST", {
        companyName: "TestBrand",
        tagline: "Modern testing",
        logoUrl: "/sample-logos/floccare.svg",
        brandColor: "#5746E3",
        useCase: "thought-leadership",
        layoutVariant: "modern",
        tone: "authoritative",
        targetAudience: "Engineers",
        ctaLabel: "Try Now",
        ctaUrl: "https://example.com",
        provider: "auto",
        topics: ["First Topic Here", "Second Topic Here"],
      })
    );
    expect(createRes.status).toBe(201);
    const { site } = await createRes.json();
    expect(site.posts).toHaveLength(2);

    // 2. List Sites (Portals page)
    const listRes = await sitesGet();
    expect(listRes.status).toBe(200);
    const { sites } = await listRes.json();
    expect(sites).toHaveLength(1);

    // 3. Get Site
    const getRes = await siteGet(
      new Request(`http://localhost/api/sites/${site.id}`),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(getRes.status).toBe(200);

    // 4. Add Topic (Mission Control Add Topic button)
    const addRes = await siteAddTopicPost(
      jsonReq(`http://localhost/api/sites/${site.id}`, "POST", {
        topic: "Third Topic Added",
      }),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(addRes.status).toBe(201);

    // 5. Add Topic on missing/session-only site MUST return 404 so client fallback triggers
    const missingAddRes = await siteAddTopicPost(
      jsonReq("http://localhost/api/sites/nonexistent-id", "POST", {
        topic: "Session Fallback Topic",
      }),
      { params: Promise.resolve({ siteId: "nonexistent-id" }) }
    );
    expect(missingAddRes.status).toBe(404);

    // 6. Update Brand Settings (Save Brand Settings button)
    const badPatchRes = await sitePatch(
      jsonReq(`http://localhost/api/sites/${site.id}`, "PATCH", {
        ctaUrl: "invalid-url",
      }),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(badPatchRes.status).toBe(400);

    const patchRes = await sitePatch(
      jsonReq(`http://localhost/api/sites/${site.id}`, "PATCH", {
        companyName: "TestBrand Updated",
        brandColor: "#059669",
        ctaLabel: "",
        ctaUrl: "",
      }),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.site.companyName).toBe("TestBrand Updated");

    // 7. Edit Post (Post Editor Save Changes button)
    const postId = site.posts[0].id;
    const postPatchRes = await postPatch(
      jsonReq(`http://localhost/api/posts/${postId}`, "PATCH", {
        title: "Edited Article Title",
        metaDescription: "Edited meta",
        contentMarkdown: "## Section\n\nUpdated body content for the post.",
      }),
      { params: Promise.resolve({ postId }) }
    );
    expect(postPatchRes.status).toBe(200);
    const postPatched = await postPatchRes.json();
    expect(postPatched.post.title).toBe("Edited Article Title");

    // 8. Export ZIP (GET DB-backed & POST session-fallback)
    const expGetRes = await exportGet(
      new Request(`http://localhost/api/sites/${site.id}/export`),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(expGetRes.status).toBe(200);
    expect(expGetRes.headers.get("content-type")).toBe("application/zip");

    const expPostRes = await exportPost(
      jsonReq(`http://localhost/api/sites/${site.id}/export`, "POST", { site })
    );
    expect(expPostRes.status).toBe(200);

    // 9. Delete Site (Portals page Delete button)
    const delRes = await siteDelete(
      new Request(`http://localhost/api/sites/${site.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ siteId: site.id }) }
    );
    expect(delRes.status).toBe(200);
  });
});
