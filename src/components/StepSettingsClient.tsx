"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { deriveBrandPalette } from "@/lib/color";
import { USE_CASE_PRESETS } from "@/lib/presets";
import { WizardStepNav } from "@/components/WizardStepNav";
import { startRouteLoader } from "@/components/RouteLoader";
import {
  getDefaultDraft,
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
} from "@/lib/wizard-draft";
import type { ProviderStatusInfo } from "@/lib/llm";
import type {
  LayoutVariant,
  LlmProviderId,
  UseCaseId,
  WritingTone,
} from "@/lib/types";

export function StepSettingsClient({
  providers,
}: {
  providers: ProviderStatusInfo[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<WizardDraft>(getDefaultDraft);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setDraft(loadWizardDraft());
    setHydrated(true);
  }, []);

  const updateDraft = (patch: Partial<WizardDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveWizardDraft(next);
      return next;
    });
  };

  const applyUseCase = (id: UseCaseId) => {
    const preset = USE_CASE_PRESETS[id];
    const isAudienceDefault =
      !draft.targetAudience.trim() ||
      Object.values(USE_CASE_PRESETS).some(
        (p) => p.defaultAudience === draft.targetAudience
      );
    const isCtaDefault =
      !draft.ctaLabel.trim() ||
      Object.values(USE_CASE_PRESETS).some(
        (p) => p.defaultCtaLabel === draft.ctaLabel
      );
    updateDraft({
      useCase: id,
      tone: preset.defaultTone,
      layoutVariant: preset.defaultLayout,
      targetAudience: isAudienceDefault
        ? preset.defaultAudience
        : draft.targetAudience,
      ctaLabel: isCtaDefault ? preset.defaultCtaLabel : draft.ctaLabel,
    });
  };

  const palette = useMemo(
    () => deriveBrandPalette(draft.brandColor),
    [draft.brandColor]
  );

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    saveWizardDraft(draft);
    startRouteLoader();
    router.push("/create/topics");
  };

  if (!hydrated) {
    return <div className="w-full px-4 py-8 sm:px-10 sm:py-10 lg:px-14" />;
  }

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <WizardStepNav currentStep={2} />

      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Use Case &amp; Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configure portal purpose, layout, tone, and AI model
          {draft.companyName ? ` for ${draft.companyName}` : ""}.
        </p>
      </div>

      <form
        onSubmit={handleNext}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:space-y-6 sm:p-8"
      >
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <div className="md:col-span-2 lg:col-span-3">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Use Case
            </label>
            <select
              value={draft.useCase}
              onChange={(e) => applyUseCase(e.target.value as UseCaseId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            >
              {Object.values(USE_CASE_PRESETS).map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Layout Style
            </label>
            <select
              value={draft.layoutVariant}
              onChange={(e) =>
                updateDraft({ layoutVariant: e.target.value as LayoutVariant })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            >
              <option value="modern">Modern Sans</option>
              <option value="editorial">Editorial Serif</option>
              <option value="minimal">Minimalist</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Writing Tone
            </label>
            <select
              value={draft.tone}
              onChange={(e) =>
                updateDraft({ tone: e.target.value as WritingTone })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            >
              <option value="authoritative">Authoritative</option>
              <option value="empathetic">Empathetic</option>
              <option value="conversational">Conversational</option>
              <option value="technical">Technical</option>
              <option value="executive">Executive</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              AI Model Provider
            </label>
            <select
              value={draft.provider}
              onChange={(e) =>
                updateDraft({ provider: e.target.value as LlmProviderId })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            >
              {providers.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  disabled={!p.configured && p.id !== "auto"}
                >
                  {p.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Google Gemini is preferred for best quality and speed.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Target Audience
            </label>
            <input
              type="text"
              value={draft.targetAudience}
              onChange={(e) => updateDraft({ targetAudience: e.target.value })}
              placeholder="e.g., Product leaders"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              CTA Button Label
            </label>
            <input
              type="text"
              value={draft.ctaLabel}
              onChange={(e) => updateDraft({ ctaLabel: e.target.value })}
              placeholder="e.g., Visit Website"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              CTA Button URL
            </label>
            <input
              type="url"
              value={draft.ctaUrl}
              onChange={(e) => updateDraft({ ctaUrl: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-medium transition hover:opacity-95 sm:w-auto"
            style={{
              backgroundColor: palette.hex,
              color: palette.contrastText,
            }}
          >
            Next: Blog Topics
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
