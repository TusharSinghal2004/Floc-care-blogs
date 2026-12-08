"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, AlertCircle, Loader2 } from "lucide-react";
import { deriveBrandPalette, isValidHex } from "@/lib/color";
import { USE_CASE_PRESETS } from "@/lib/presets";
import { generateMonogramLogoDataUri } from "@/lib/markdown";
import { WizardStepNav } from "@/components/WizardStepNav";
import { startRouteLoader } from "@/components/RouteLoader";
import {
  getDefaultDraft,
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
} from "@/lib/wizard-draft";
import { upsertSessionSite } from "@/lib/client-session-store";

export function StepTopicsClient() {
  const router = useRouter();
  const [draft, setDraft] = useState<WizardDraft>(getDefaultDraft);
  const [hydrated, setHydrated] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [suggestingTopics, setSuggestingTopics] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(loadWizardDraft());
    setHydrated(true);
  }, []);

  const updateTopics = (nextTopics: string[]) => {
    setDraft((prev) => {
      const next = { ...prev, topics: nextTopics };
      saveWizardDraft(next);
      return next;
    });
  };

  const palette = useMemo(
    () => deriveBrandPalette(draft.brandColor),
    [draft.brandColor]
  );

  const handleSuggestTopics = async () => {
    if (!draft.companyName.trim()) {
      setErrorMsg("Enter a Company Name on Step 1 first.");
      return;
    }
    setSuggestingTopics(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/topics/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: draft.companyName,
          useCase: draft.useCase,
          industryHint: draft.tagline,
          count: 10,
          provider: draft.provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to suggest topics");
      if (Array.isArray(data.topics) && data.topics.length > 0) {
        updateTopics(data.topics.slice(0, 10));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not suggest topics"
      );
    } finally {
      setSuggestingTopics(false);
    }
  };

  const handleApplyBulk = () => {
    const parsed = bulkText
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+[\.\)]\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 10);
    if (parsed.length > 0) updateTopics(parsed);
    setShowBulkModal(false);
    setBulkText("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTopics = draft.topics.map((t) => t.trim()).filter(Boolean);
    if (!draft.companyName.trim()) {
      setErrorMsg("Company Name is missing. Return to Brand Identity.");
      return;
    }
    if (!isValidHex(draft.brandColor)) {
      setErrorMsg("Brand hex color is invalid. Return to Brand Identity.");
      return;
    }
    if (cleanTopics.length === 0) {
      setErrorMsg("Enter at least 1 blog topic (up to 10).");
      return;
    }

    const effectiveLogo =
      draft.logoUrl.trim() ||
      generateMonogramLogoDataUri(draft.companyName, palette.hex);

    setSubmitting(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: draft.companyName.trim(),
          tagline: draft.tagline.trim(),
          logoUrl: effectiveLogo,
          brandColor: palette.hex,
          useCase: draft.useCase,
          layoutVariant: draft.layoutVariant,
          tone: draft.tone,
          targetAudience: draft.targetAudience.trim(),
          ctaLabel: draft.ctaLabel.trim(),
          ctaUrl: draft.ctaUrl.trim(),
          provider: draft.provider,
          topics: cleanTopics.slice(0, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create portal");
      upsertSessionSite(data.site);
      startRouteLoader();
      router.push(`/dashboard/${data.site.id}?autostart=1`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create portal"
      );
      setSubmitting(false);
    }
  };

  if (!hydrated) {
    return <div className="w-full px-4 py-8 sm:px-10 sm:py-10 lg:px-14" />;
  }

  const filledCount = draft.topics.map((t) => t.trim()).filter(Boolean).length;

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <WizardStepNav currentStep={3} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Blog Topics ({filledCount}/10)
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Enter up to 10 topics. Each topic becomes a dedicated ~1,000-word
            hosted page.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={handleSuggestTopics}
            disabled={suggestingTopics}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-1.5"
          >
            {suggestingTopics && <Loader2 className="h-3 w-3 animate-spin" />}
            Suggest with AI
          </button>
          <button
            type="button"
            onClick={() =>
              updateTopics([...USE_CASE_PRESETS[draft.useCase].sampleTopics])
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-1.5"
          >
            Load 10 Samples
          </button>
          <button
            type="button"
            onClick={() => setShowBulkModal((v) => !v)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-1.5"
          >
            Bulk Paste
          </button>
          <button
            type="button"
            onClick={() => updateTopics(["", "", "", "", ""])}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 sm:border-transparent sm:bg-transparent sm:py-1.5"
          >
            Clear
          </button>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-8"
      >
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {showBulkModal && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder="Paste up to 10 topics, one per line..."
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyBulk}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white"
              >
                Apply
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {draft.topics.map((topic, idx) => (
            <div key={idx} className="flex items-center gap-2 sm:gap-3">
              <span className="w-5 shrink-0 text-right font-mono text-xs text-slate-400 sm:w-7">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={topic}
                onChange={(e) =>
                  updateTopics(
                    draft.topics.map((t, i) => (i === idx ? e.target.value : t))
                  )
                }
                placeholder={`Enter blog topic ${idx + 1}`}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:px-3.5 sm:text-sm"
              />
              {draft.topics.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    updateTopics(draft.topics.filter((_, i) => i !== idx))
                  }
                  title="Remove"
                  className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {draft.topics.length < 10 && (
          <button
            type="button"
            onClick={() => updateTopics([...draft.topics, ""])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Topic ({draft.topics.length}/10)
          </button>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/create/settings"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold transition hover:opacity-95 disabled:opacity-60 sm:w-auto"
            style={{
              backgroundColor: palette.hex,
              color: palette.contrastText,
            }}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Creating..." : "Create"}
          </button>
        </div>
      </form>
    </div>
  );
}
