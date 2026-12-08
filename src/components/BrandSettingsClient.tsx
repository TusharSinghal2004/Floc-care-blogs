"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload, AlertCircle, Check } from "lucide-react";
import { deriveBrandPalette, isValidHex } from "@/lib/color";
import { generateMonogramLogoDataUri } from "@/lib/markdown";
import {
  getSessionSiteById,
  upsertSessionSite,
} from "@/lib/client-session-store";
import { PortalSubNav } from "@/components/PortalSubNav";
import type { LayoutVariant, SiteWithPosts, WritingTone } from "@/lib/types";

export function BrandSettingsClient({
  siteId,
  initialSite,
}: {
  siteId: string;
  initialSite: SiteWithPosts | null;
}) {
  const router = useRouter();
  const [site, setSite] = useState<SiteWithPosts | null>(initialSite);
  const [resolved, setResolved] = useState(Boolean(initialSite));

  const [companyName, setCompanyName] = useState(
    initialSite?.companyName ?? ""
  );
  const [tagline, setTagline] = useState(initialSite?.tagline ?? "");
  const [brandColor, setBrandColor] = useState(
    initialSite?.brandColor ?? "#5746E3"
  );
  const [logoUrl, setLogoUrl] = useState(initialSite?.logoUrl ?? "");
  const [logoMode, setLogoMode] = useState<"upload" | "url">(
    !initialSite ||
      initialSite.logoUrl.startsWith("data:") ||
      initialSite.logoUrl.startsWith("/")
      ? "upload"
      : "url"
  );
  const [layoutVariant, setLayoutVariant] = useState<LayoutVariant>(
    initialSite?.layoutVariant ?? "modern"
  );
  const [tone, setTone] = useState<WritingTone>(
    initialSite?.tone ?? "authoritative"
  );
  const [targetAudience, setTargetAudience] = useState(
    initialSite?.targetAudience ?? ""
  );
  const [ctaLabel, setCtaLabel] = useState(initialSite?.ctaLabel ?? "");
  const [ctaUrl, setCtaUrl] = useState(initialSite?.ctaUrl ?? "");

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSite) {
      upsertSessionSite(initialSite);
      setSite(initialSite);
      setResolved(true);
      return;
    }

    const fromSession = getSessionSiteById(siteId);
    if (fromSession) {
      setSite(fromSession);
      setCompanyName(fromSession.companyName);
      setTagline(fromSession.tagline);
      setBrandColor(fromSession.brandColor);
      setLogoUrl(fromSession.logoUrl);
      setLogoMode(
        fromSession.logoUrl.startsWith("data:") ||
          fromSession.logoUrl.startsWith("/")
          ? "upload"
          : "url"
      );
      setLayoutVariant(fromSession.layoutVariant);
      setTone(fromSession.tone);
      setTargetAudience(fromSession.targetAudience);
      setCtaLabel(fromSession.ctaLabel);
      setCtaUrl(fromSession.ctaUrl);
    }
    setResolved(true);
  }, [initialSite, siteId]);

  const palette = useMemo(() => deriveBrandPalette(brandColor), [brandColor]);
  const validHex = useMemo(() => isValidHex(brandColor), [brandColor]);

  if (!resolved) {
    return <div className="w-full px-6 py-10 sm:px-10 lg:px-14" />;
  }

  if (!site) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Portal not found in current session
        </h1>
        <Link
          href="/"
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Create Portal
        </Link>
      </div>
    );
  }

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
        setLogoUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedBanner(false);

    if (companyName.trim().length < 2) {
      setErrorMsg("Company Name must be at least 2 characters.");
      return;
    }
    if (!validHex) {
      setErrorMsg("Please enter a valid hex color (e.g. #5746E3).");
      return;
    }
    const trimmedCtaUrl = ctaUrl.trim();
    if (trimmedCtaUrl && !/^https?:\/\//i.test(trimmedCtaUrl)) {
      setErrorMsg("CTA Button URL must start with http:// or https://");
      return;
    }

    setSaving(true);
    try {
      const effectiveLogoUrl = logoUrl.trim() || site.logoUrl;
      const updatedLocal: SiteWithPosts = {
        ...site,
        companyName: companyName.trim() || site.companyName,
        tagline: tagline.trim(),
        logoUrl: effectiveLogoUrl,
        brandColor: palette.hex,
        layoutVariant,
        tone,
        targetAudience: targetAudience.trim(),
        ctaLabel: ctaLabel.trim(),
        ctaUrl: trimmedCtaUrl,
        updatedAt: new Date().toISOString(),
      };

      const res = await fetch(`/api/sites/${site.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: updatedLocal.companyName,
          tagline: updatedLocal.tagline,
          logoUrl: effectiveLogoUrl,
          brandColor: palette.hex,
          layoutVariant,
          tone,
          targetAudience: updatedLocal.targetAudience,
          ctaLabel: updatedLocal.ctaLabel,
          ctaUrl: trimmedCtaUrl,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.site) {
          setSite(data.site);
          upsertSessionSite(data.site);
        }
      } else if (res.status === 404) {
        setSite(updatedLocal);
        upsertSessionSite(updatedLocal);
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to update settings");
      }

      setSavedBanner(true);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
      <PortalSubNav site={site} active="brand" />

      <form
        onSubmit={handleSave}
        className="w-full space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:space-y-6 sm:p-8"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Brand &amp; Theme Settings
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Changes apply immediately across the blog hub and all hosted pages.
          </p>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            <Check className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Brand settings saved.</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Company Name
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Logo</label>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setLogoMode("upload")}
                  className={
                    logoMode === "upload"
                      ? "font-semibold text-slate-900 underline"
                      : "text-slate-500"
                  }
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setLogoMode("url")}
                  className={
                    logoMode === "url"
                      ? "font-semibold text-slate-900 underline"
                      : "text-slate-500"
                  }
                >
                  URL
                </button>
              </div>
            </div>

            {logoMode === "upload" ? (
              <div className="flex items-center gap-2.5">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5 text-slate-500" />
                  <span>Choose image</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLogoFileUpload(e.target.files?.[0])}
                  />
                </label>
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                  />
                )}
              </div>
            ) : (
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            )}

            <button
              type="button"
              onClick={() =>
                setLogoUrl(
                  generateMonogramLogoDataUri(
                    companyName || "BP",
                    validHex ? palette.hex : "#1E293B"
                  )
                )
              }
              className="mt-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
            >
              Generate from initials
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Brand Color (Hex)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={validHex ? palette.hex : "#1E293B"}
                onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
              />
              <input
                type="text"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Layout Style
            </label>
            <select
              value={layoutVariant}
              onChange={(e) =>
                setLayoutVariant(e.target.value as LayoutVariant)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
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
              value={tone}
              onChange={(e) => setTone(e.target.value as WritingTone)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            >
              <option value="authoritative">Authoritative</option>
              <option value="empathetic">Empathetic</option>
              <option value="conversational">Conversational</option>
              <option value="technical">Technical</option>
              <option value="executive">Executive</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Target Audience
            </label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              CTA Button Label
            </label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              CTA Button URL
            </label>
            <input
              type="url"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg px-5 py-2.5 text-sm font-medium transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
            style={{
              backgroundColor: palette.hex,
              color: palette.contrastText,
            }}
          >
            {saving ? "Saving..." : "Save Brand Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
