import Link from "next/link";
import { StudioHeader } from "@/components/StudioHeader";
import { getAvailableProviders } from "@/lib/llm";
import { listSites } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ArchitecturePage() {
  const providers = getAvailableProviders();
  const sites = await listSites();

  return (
    <div className="min-h-screen bg-slate-50">
      <StudioHeader active="architecture" sitesCount={sites.length} />

      <main className="w-full px-4 py-6 sm:px-10 sm:py-8 lg:px-14">
        <div className="mb-8 border-b border-slate-200 pb-5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            System Architecture &amp; Models
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Technical overview of content generation, theme derivation, and
            multi-tenant hosting.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              LLM Routing
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Defaults to Pollinations&apos; OpenAI-compatible endpoint (
              <code>openai-fast</code>) with zero API key setup, and supports
              Google Gemini 2.5 Flash, Groq Llama 3.3 70B, OpenRouter free
              models, or custom endpoints via environment variables.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              1,000-Word Enforcement
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Each generated post is measured deterministically after the first
              pass. Drafts under 880 words trigger an automatic continuation pass
              adding practical scenarios and FAQs.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Brand Theme Engine
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Computes hover shades, dark accents, soft surface tints, and
              WCAG-compliant contrast text from a single <code>#RRGGBB</code>{" "}
              hex color across every hosted page and ZIP export.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Persistence &amp; Hosting
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Stored in SQLite (<code>node:sqlite</code>) and served at
              dedicated SSR routes (<code>/s/[siteSlug]</code> and{" "}
              <code>/s/[siteSlug]/[postSlug]</code>) with JSON-LD schema, XML
              sitemap, RSS, and static ZIP export.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Configured Providers
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Provider</th>
                  <th className="py-2 pr-4">Model</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {providers.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {p.label}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                      {p.model}
                    </td>
                    <td className="py-2.5 text-xs">
                      {p.configured ? (
                        <span className="font-medium text-emerald-700">
                          Ready
                        </span>
                      ) : (
                        <span className="text-slate-400">Not configured</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5">
            <Link
              href="/"
              className="text-sm font-medium text-slate-700 hover:text-slate-900 hover:underline"
            >
              ← Back to Studio
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
