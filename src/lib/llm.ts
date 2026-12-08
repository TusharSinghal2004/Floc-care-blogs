import type { LlmProviderId, SiteRecord } from "./types";
import { USE_CASE_PRESETS } from "./presets";
import { countWords } from "./markdown";

export interface GeneratedArticle {
  title: string;
  metaDescription: string;
  contentMarkdown: string;
  wordCount: number;
  modelUsed: string;
  providerUsed: string;
  generationMs: number;
}

interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ProviderResponse {
  text: string;
  modelUsed: string;
  providerUsed: string;
}

export interface ProviderStatusInfo {
  id: LlmProviderId;
  label: string;
  configured: boolean;
  requiresKey: boolean;
  model: string;
  description: string;
}

export function getAvailableProviders(): ProviderStatusInfo[] {
  return [
    {
      id: "auto",
      label: "Auto Smart Router (Recommended)",
      configured: true,
      requiresKey: false,
      model: "Best available free model",
      description:
        "Uses configured free-tier keys (Gemini/Groq/OpenRouter) if set, otherwise routes automatically to Pollinations Free Cloud LLM.",
    },
    {
      id: "pollinations",
      label: "Pollinations Free LLM (Zero API Key)",
      configured: true,
      requiresKey: false,
      model: "openai-fast",
      description:
        "Completely free anonymous OpenAI-compatible inference with zero setup.",
    },
    {
      id: "gemini",
      label: "Google Gemini (Free Tier)",
      configured: Boolean(process.env.GEMINI_API_KEY),
      requiresKey: true,
      model: "gemini-3.5-flash-lite",
      description: "Requires GEMINI_API_KEY in .env.local",
    },
    {
      id: "groq",
      label: "Groq Cloud (Free Tier)",
      configured: Boolean(process.env.GROQ_API_KEY),
      requiresKey: true,
      model: "llama-3.3-70b-versatile",
      description: "Ultra-fast LPU inference. Requires GROQ_API_KEY in .env.local",
    },
    {
      id: "openrouter",
      label: "OpenRouter (:free models)",
      configured: Boolean(process.env.OPENROUTER_API_KEY),
      requiresKey: true,
      model: "meta-llama/llama-3.3-70b-instruct:free",
      description: "Requires OPENROUTER_API_KEY in .env.local",
    },
    {
      id: "custom",
      label: "Local / Custom OpenAI Endpoint",
      configured: Boolean(process.env.CUSTOM_LLM_BASE_URL),
      requiresKey: false,
      model: process.env.CUSTOM_LLM_MODEL || "llama3.1",
      description:
        "Uses CUSTOM_LLM_BASE_URL (e.g. Ollama http://localhost:11434/v1).",
    },
  ];
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 75_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatible(
  url: string,
  apiKey: string | null,
  model: string,
  providerUsed: string,
  messages: LlmMessage[],
  temperature = 0.72,
  maxTokens = 3200
): Promise<ProviderResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(
      `${providerUsed} returned HTTP ${res.status}: ${bodyText.slice(0, 220)}`
    );
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error(`${providerUsed} returned an empty completion.`);
  }

  return {
    text,
    modelUsed: data.model || model,
    providerUsed,
  };
}

async function callGemini(
  messages: LlmMessage[],
  temperature = 0.72
): Promise<ProviderResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");

  const candidateModels = [
    "gemini-flash-lite-latest",
    "gemini-3.5-flash-lite",
    "gemini-flash-latest",
  ];
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const userContents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  let lastErr = "Gemini request failed.";
  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
        contents: userContents,
        generationConfig: {
          temperature,
          maxOutputTokens: 6000,
        },
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      lastErr = `Gemini (${model}) HTTP ${res.status}: ${body.slice(0, 220)}`;
      continue;
    }

    const json = (await res.json()) as {
      modelVersion?: string;
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      lastErr = `Gemini (${model}) returned an empty response.`;
      continue;
    }

    return {
      text,
      modelUsed: json.modelVersion || model,
      providerUsed: "Google Gemini",
    };
  }

  throw new Error(lastErr);
}

async function invokeSingleProvider(
  provider: Exclude<LlmProviderId, "auto">,
  messages: LlmMessage[],
  temperature = 0.72
): Promise<ProviderResponse> {
  switch (provider) {
    case "gemini":
      return callGemini(messages, temperature);
    case "groq": {
      const key = process.env.GROQ_API_KEY;
      if (!key) throw new Error("GROQ_API_KEY is not configured.");
      return callOpenAiCompatible(
        "https://api.groq.com/openai/v1/chat/completions",
        key,
        "llama-3.3-70b-versatile",
        "Groq",
        messages,
        temperature
      );
    }
    case "openrouter": {
      const key = process.env.OPENROUTER_API_KEY;
      if (!key) throw new Error("OPENROUTER_API_KEY is not configured.");
      return callOpenAiCompatible(
        "https://openrouter.ai/api/v1/chat/completions",
        key,
        "meta-llama/llama-3.3-70b-instruct:free",
        "OpenRouter",
        messages,
        temperature
      );
    }
    case "custom": {
      const base = process.env.CUSTOM_LLM_BASE_URL;
      if (!base) throw new Error("CUSTOM_LLM_BASE_URL is not configured.");
      const endpoint = `${base.replace(/\/$/, "")}/chat/completions`;
      return callOpenAiCompatible(
        endpoint,
        process.env.CUSTOM_LLM_API_KEY || null,
        process.env.CUSTOM_LLM_MODEL || "llama3.1",
        "Custom Endpoint",
        messages,
        temperature
      );
    }
    case "pollinations":
    default:
      return callOpenAiCompatible(
        "https://text.pollinations.ai/openai",
        null,
        "openai-fast",
        "Pollinations Free LLM",
        messages,
        temperature
      );
  }
}

function getProviderCascade(preferred: LlmProviderId): Array<Exclude<LlmProviderId, "auto">> {
  if (preferred !== "auto") {
    return [preferred, "pollinations"].filter(
      (v, i, arr) => arr.indexOf(v) === i
    ) as Array<Exclude<LlmProviderId, "auto">>;
  }

  const order: Array<Exclude<LlmProviderId, "auto">> = [];
  if (process.env.GEMINI_API_KEY) order.push("gemini");
  if (process.env.GROQ_API_KEY) order.push("groq");
  if (process.env.OPENROUTER_API_KEY) order.push("openrouter");
  if (process.env.CUSTOM_LLM_BASE_URL) order.push("custom");
  order.push("pollinations");
  return order;
}

export async function runChatCompletion(
  preferred: LlmProviderId,
  messages: LlmMessage[],
  temperature = 0.72
): Promise<ProviderResponse> {
  const cascade = getProviderCascade(preferred);
  const errors: string[] = [];

  for (const provider of cascade) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await invokeSingleProvider(provider, messages, temperature);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`[${provider} #${attempt}] ${msg}`);
        if (attempt === 1) {
          const retryMatch = msg.match(/Retry after\s+(\d+)s/i);
          const waitMs =
            provider === "pollinations" && retryMatch
              ? Math.min(50_000, (Number(retryMatch[1]) + 2) * 1000)
              : 1200;
          await new Promise((r) => setTimeout(r, waitMs));
        }
      }
    }
  }

  throw new Error(`All LLM providers failed: ${errors.join(" | ")}`);
}

/**
 * Parses structured TITLE: / META: header + Markdown body returned by the LLM.
 */
export function parseGeneratedArticle(
  rawText: string,
  fallbackTopic: string
): { title: string; metaDescription: string; contentMarkdown: string } {
  let text = rawText.trim();
  // Strip accidental outer ```markdown fences if model wrapped the entire response
  if (text.startsWith("```")) {
    text = text.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
  }

  const lines = text.split(/\r?\n/);
  let title = fallbackTopic;
  let metaDescription = `An in-depth guide on ${fallbackTopic}.`;
  let bodyStartIdx = 0;

  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const line = lines[i].trim();
    if (/^TITLE:\s*/i.test(line)) {
      title = line.replace(/^TITLE:\s*/i, "").replace(/^["']|["']$/g, "").trim();
      bodyStartIdx = i + 1;
    } else if (/^META:\s*/i.test(line)) {
      metaDescription = line
        .replace(/^META:\s*/i, "")
        .replace(/^["']|["']$/g, "")
        .trim();
      bodyStartIdx = i + 1;
    } else if (line === "---" && bodyStartIdx > 0) {
      bodyStartIdx = i + 1;
      break;
    } else if (line.startsWith("## ") || line.startsWith("# ")) {
      break;
    }
  }

  let body = lines.slice(bodyStartIdx).join("\n").trim();
  // Remove leading duplicate H1 if the model added `# Title` at the very top
  body = body.replace(/^#\s+[^\n]+\n+/, "").trim();

  if (!body) {
    body = text;
  }

  return { title, metaDescription, contentMarkdown: body };
}

export async function generateBlogArticle(params: {
  site: SiteRecord;
  topic: string;
  customInstructions?: string;
  onStage?: (stage: string) => void;
}): Promise<GeneratedArticle> {
  const { site, topic, customInstructions, onStage } = params;
  const startedAt = Date.now();
  const preset = USE_CASE_PRESETS[site.useCase];
  const audience = site.targetAudience || preset.defaultAudience;

  onStage?.("Drafting ~1,000-word article");

  const systemPrompt = `You are a senior editorial writer creating a flagship publication article for "${site.companyName}".
Use Case: ${preset.label}
Editorial Directive: ${preset.promptDirective}
Tone: ${site.tone}
Target Audience: ${audience}
${site.tagline ? `Brand Context: ${site.tagline}` : ""}

Formatting & Length Rules (STRICT):
1. Return the exact header format at the top, followed by "---", followed by pure Markdown body:
TITLE: <compelling SEO article headline>
META: <145-160 character meta description>
---
<Markdown body>
2. Do NOT include an H1 (# ) heading in the Markdown body—start with an engaging 2-paragraph introduction, then use ## for major sections and ### for subsections.
3. Write 1,050 to 1,150 words (aiming for ~1,100 words) of rich, concrete, non-fluffy prose. Never stop below 1,000 words. Avoid shallow filler.
4. Include 5 to 6 well-developed ## sections, bulleted or numbered action lists, at least one insightful blockquote (> ), and finish with a "## Key Takeaways" section and a "## Conclusion" that naturally connects to ${site.companyName}.`;

  const userPrompt = `Write a comprehensive, ~1,000-word blog post on the following topic:
Topic: "${topic}"
${customInstructions ? `Additional Editor Instructions: ${customInstructions}` : ""}

Ensure the post reaches at least 1,050–1,150 words (~1,100 words target) with practical depth, clear subheadings, and authoritative formatting.`;

  const initial = await runChatCompletion(site.provider, [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const parsed = parseGeneratedArticle(initial.text, topic);
  let contentMarkdown = parsed.contentMarkdown;
  let wordCount = countWords(contentMarkdown);
  let modelUsed = initial.modelUsed;
  let providerUsed = initial.providerUsed;

  // Automatic expansion pass if the LLM stopped short of 1,000 words (targeting ~1,100w)
  if (wordCount < 1000) {
    const needed = Math.max(180, 1100 - wordCount);
    onStage?.(`Expanding depth (${wordCount}w → ~1,100w)`);
    try {
      const expansion = await runChatCompletion(site.provider, [
        {
          role: "system",
          content: `You are continuing an existing Markdown article for "${site.companyName}" in a ${site.tone} tone. Output ONLY new Markdown sections (starting with ##) without repeating the introduction or writing a duplicate title.`,
        },
        {
          role: "user",
          content: `The article on "${topic}" currently has ${wordCount} words. Write ${needed} to ${needed + 150} additional words with two rich new sections:
1. "## Practical Implementation & Real-World Scenarios" (concrete examples, step-by-step guidance, and common pitfalls to avoid)
2. "## Frequently Asked Questions" (3–4 thoughtful Q&As as ### headings)

Here is the end of the current draft so your continuation flows seamlessly:
${contentMarkdown.slice(-900)}`,
        },
      ]);

      const cleanExtra = expansion.text
        .replace(/^```[a-zA-Z]*\n/, "")
        .replace(/\n```$/, "")
        .trim();

      if (countWords(cleanExtra) > 80) {
        contentMarkdown = `${contentMarkdown}\n\n${cleanExtra}`;
        wordCount = countWords(contentMarkdown);
        modelUsed = expansion.modelUsed || modelUsed;
        providerUsed = expansion.providerUsed || providerUsed;
      }
    } catch {
      // Keep the already-valid primary draft if expansion hits a transient rate limit
    }
  }

  return {
    title: parsed.title,
    metaDescription: parsed.metaDescription,
    contentMarkdown,
    wordCount,
    modelUsed,
    providerUsed,
    generationMs: Date.now() - startedAt,
  };
}

export async function suggestTopicsWithLlm(params: {
  companyName: string;
  useCase: SiteRecord["useCase"];
  industryHint?: string;
  count?: number;
  provider?: LlmProviderId;
}): Promise<{ topics: string[]; modelUsed: string; providerUsed: string }> {
  const count = Math.min(10, Math.max(1, params.count ?? 10));
  const preset = USE_CASE_PRESETS[params.useCase];

  const response = await runChatCompletion(
    params.provider ?? "auto",
    [
      {
        role: "system",
        content:
          "You are an editorial strategist. Output ONLY a numbered list of blog post titles, one per line, with no extra commentary.",
      },
      {
        role: "user",
        content: `Generate exactly ${count} distinct, compelling, SEO-friendly blog post topics for "${params.companyName}".
Use case: ${preset.label}.
${params.industryHint ? `Focus / niche: ${params.industryHint}` : ""}
Return exactly ${count} numbered lines (1. ... through ${count}. ...).`,
      },
    ],
    0.85
  );

  const topics = response.text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[\.\)]\s*/, "").replace(/^[-*]\s*/, "").trim())
    .filter((line) => line.length > 6)
    .slice(0, count);

  return {
    topics: topics.length > 0 ? topics : preset.sampleTopics.slice(0, count),
    modelUsed: response.modelUsed,
    providerUsed: response.providerUsed,
  };
}
