"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, AlertCircle, ArrowRight } from "lucide-react";
import { deriveBrandPalette, isValidHex } from "@/lib/color";
import { BRAND_SAMPLES } from "@/lib/presets";
import { generateMonogramLogoDataUri } from "@/lib/markdown";
import { WizardStepNav } from "@/components/WizardStepNav";
import { startRouteLoader } from "@/components/RouteLoader";
import {
  getBlankDraft,
  getDefaultDraft,
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
} from "@/lib/wizard-draft";

export function StepBrandClient() {
  const router = useRouter();
  const [draft, setDraft] = useState<WizardDraft>(getDefaultDraft);
  const [hydrated, setHydrated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const palette = useMemo(
    () => deriveBrandPalette(draft.brandColor),
    [draft.brandColor]
  );
  const validHex = useMemo(
    () => isValidHex(draft.brandColor),
    [draft.brandColor]
  );

  const applySample = (sampleId: string) => {
    const sample = BRAND_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    const next: WizardDraft = {
      ...draft,
      companyName: sample.companyName,
      tagline: sample.tagline,
      brandColor: sample.brandColor,
      logoUrl: sample.logoUrl,
      logoMode: "upload",
      useCase: sample.useCase,
      layoutVariant: sample.layoutVariant,
      tone: sample.tone,
      targetAudience: sample.targetAudience,
      ctaLabel: sample.ctaLabel,
      ctaUrl: sample.ctaUrl,
    };
    setDraft(next);
    saveWizardDraft(next);
    setErrorMsg(null);
  };

  const handleClear = () => {
    const blank = getBlankDraft();
    setDraft(blank);
    saveWizardDraft(blank);
    setErrorMsg(null);
  };

  const handleLogoFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please upload an image file (PNG, JPG, SVG, or WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Logo image must be under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateDraft({ logoUrl: reader.result });
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (draft.companyName.trim().length < 2) {
      setErrorMsg("Company Name must be at least 2 characters.");
      return;
    }
    if (!validHex) {
      setErrorMsg("Enter a valid hex color (e.g. #5746E3).");
      return;
    }
    const trimmedLogo = draft.logoUrl.trim();
    if (
      draft.logoMode === "url" &&
      trimmedLogo &&
      !(
        trimmedLogo.startsWith("https://") ||
        trimmedLogo.startsWith("http://") ||
        trimmedLogo.startsWith("/") ||
        trimmedLogo.startsWith("data:image/")
      )
    ) {
      setErrorMsg("Logo URL must start with https://, http://, or /.");
      return;
    }
    const effectiveLogo =
      draft.logoUrl.trim() ||
      generateMonogramLogoDataUri(draft.companyName, palette.hex);
    updateDraft({
      companyName: draft.companyName.trim(),
      tagline: draft.tagline.trim(),
      brandColor: palette.hex,
      logoUrl: effectiveLogo,
    });
    startRouteLoader();
    router.push("/create/settings");
  };

  if (!hydrated) {
    return <div className="w-full px-4 py-8 sm:px-10 sm:py-10 lg:px-14" />;
  }

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <WizardStepNav currentStep={1} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Brand Identity
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Enter your company name, logo, and brand hex color.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 text-slate-500">Load sample:</span>
          {BRAND_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => applySample(sample.id)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              {sample.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="rounded-md px-2.5 py-1.5 font-medium text-slate-500 hover:bg-slate-100"
          >
            Clear
          </button>
        </div>
      </div>

      <form
        onSubmit={handleNext}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:space-y-6 sm:p-8"
      >
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Company Name *
            </label>
            <input
              type="text"
              required
              value={draft.companyName}
              onChange={(e) => updateDraft({ companyName: e.target.value })}
              placeholder="Enter company name"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Tagline
            </label>
            <input
              type="text"
              value={draft.tagline}
              onChange={(e) => updateDraft({ tagline: e.target.value })}
              placeholder="Short description of your company"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">
                Logo *
              </label>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => updateDraft({ logoMode: "upload" })}
                  className={
                    draft.logoMode === "upload"
                      ? "font-semibold text-slate-900 underline"
                      : "text-slate-500"
                  }
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => updateDraft({ logoMode: "url" })}
                  className={
                    draft.logoMode === "url"
                      ? "font-semibold text-slate-900 underline"
                      : "text-slate-500"
                  }
                >
                  URL
                </button>
              </div>
            </div>

            {draft.logoMode === "upload" ? (
              <div className="flex items-center gap-3">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5 text-slate-500" />
                  <span>Choose image</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLogoFileUpload(e.target.files?.[0])}
                  />
                </label>
                {draft.logoUrl && (
                  <img
                    src={draft.logoUrl}
                    alt="Logo"
                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                  />
                )}
              </div>
            ) : (
              <input
                type="text"
                value={draft.logoUrl}
                onChange={(e) => updateDraft({ logoUrl: e.target.value })}
                placeholder="https://example.com/logo.png"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
              />
            )}

            <button
              type="button"
              onClick={() =>
                updateDraft({
                  logoUrl: generateMonogramLogoDataUri(
                    draft.companyName || "BP",
                    validHex ? palette.hex : "#1E293B"
                  ),
                })
              }
              className="mt-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
            >
              Generate from initials
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Brand Color (Hex) *
            </label>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                value={validHex ? palette.hex : "#1E293B"}
                onChange={(e) =>
                  updateDraft({ brandColor: e.target.value.toUpperCase() })
                }
                className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
              />
              <input
                type="text"
                value={draft.brandColor}
                onChange={(e) => updateDraft({ brandColor: e.target.value })}
                placeholder="#5746E3"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-base uppercase text-slate-900 outline-none focus:border-slate-900 sm:text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-medium transition hover:opacity-95 sm:w-auto"
            style={{
              backgroundColor: palette.hex,
              color: palette.contrastText,
            }}
          >
            Next: Use Case &amp; Settings
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
