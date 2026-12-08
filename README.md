# BrandPress AI — Multi-Page Branded Blog & Webpage Generator

Built for the **FlocCare Fullstack Development Assignment**.

BrandPress AI lets any company enter their **Company Name**, **Logo** (upload, URL, or auto-generated monogram), **Brand Hex Color**, **Use Case**, and **up to 10 blog topics** — and automatically generates, hosts, and exports **10 separate, ~1,000-word SEO-ready blog pages** wrapped in a consistent, WCAG-accessible branded layout.

---

## Key Features

- **Triple-Mode Brand Input**: Upload a logo file (PNG/JPG/SVG/WebP), paste an image URL, or generate a crisp monogram SVG from company initials + brand color.
- **WCAG-Aware Dynamic Palette Engine**: Derives hover shades, dark accents, soft surface tints, hero gradients, and accessible contrast text automatically from any `#RRGGBB` hex color.
- **Multiple Use Cases**:
  - SaaS & B2B Thought Leadership
  - Healthcare & Patient Education
  - E-Commerce & Buyer Guides
  - Developer Advocacy & Engineering
  - Agency & Client Brand Microsites
  - Independent Media & Publications
- **Zero-Config Free LLM + Multi-Provider Cascade**:
  - Works out of the box with **zero API keys** via Pollinations Free Cloud LLM (`https://text.pollinations.ai/openai`, `openai-fast`).
  - Optionally routes through **Google Gemini 2.5 Flash** (`GEMINI_API_KEY`), **Groq Llama 3.3 70B** (`GROQ_API_KEY`), **OpenRouter `:free` models** (`OPENROUTER_API_KEY`), or local **Ollama** (`CUSTOM_LLM_BASE_URL`).
- **Two-Pass ~1,000-Word Quality Guarantee**: Generates structured Markdown (5–6 `##` sections, lists, blockquotes, Key Takeaways, Conclusion) and automatically runs a targeted continuation pass if a draft falls under 880 words.
- **Real-Time SSE Mission Control**: Streams live per-page progress (`Queued` → `Drafting` → `Expanding` → `Live`) across all 10 pages with bounded concurrency, per-page regeneration, custom instructions, and inline brand editing.
- **Persistent Multi-Tenant Hosting + SEO**: Every site is hosted at `/s/[siteSlug]` and each of its 10 articles has a dedicated SSR route `/s/[siteSlug]/[postSlug]` with OpenGraph metadata, JSON-LD `BlogPosting` schema, `/s/[siteSlug]/sitemap.xml`, and `/s/[siteSlug]/rss.xml`.
- **1-Click Static Microsite Export (`.zip`)**: Download `index.html`, all 10 `.html` pages, `styles.css`, and `sitemap.xml` ready to deploy to Netlify, Vercel, GitHub Pages, or S3.

---

## Quick Start

**Requirements:** Node.js 22.5+ or 24+ (uses Node's built-in `node:sqlite`, requiring zero native C++ compilation).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional Environment Variables

Copy `.env.example` to `.env.local` if you want to plug in free-tier keys for Gemini, Groq, OpenRouter, or local Ollama:

```bash
cp .env.example .env.local
```

No keys are required to run — `Auto Smart Router` automatically uses the free Pollinations endpoint when no keys are configured.

---

## Verification Commands

```bash
npm test          # Run Vitest unit & integration tests
npm run build     # Production Next.js build + TypeScript check
npm start         # Run production server on port 3000
```

---

## Approach & Model Explanation (For Assignment Submission)

1. **Architecture**: Unified Next.js App Router + TypeScript fullstack application backed by Node's built-in `node:sqlite` (`WAL` mode) for zero-setup multi-tenant persistence.
2. **LLM Strategy**: Uses a multi-provider cascade defaulting to Pollinations' free OpenAI-compatible inference (`openai-fast` / GPT-OSS), with automatic support for Gemini 2.5 Flash, Groq Llama 3.3 70B, OpenRouter free models, and local Ollama.
3. **1,000-Word Consistency**: Uses structured editorial prompting (`TITLE:` / `META:` / Markdown body) tailored to the selected use case and tone, followed by a deterministic word-count check and automatic expansion pass whenever an output falls below 880 words.
4. **Consistent Branded Hosting**: A deterministic hex palette engine converts the user's hex color into accessible CSS custom properties shared across the hub (`/s/[siteSlug]`), all 10 article routes (`/s/[siteSlug]/[postSlug]`), and the downloadable static HTML ZIP export.
