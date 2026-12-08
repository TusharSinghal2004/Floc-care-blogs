import { USE_CASE_PRESETS } from "./presets";
import type {
  LayoutVariant,
  LlmProviderId,
  UseCaseId,
  WritingTone,
} from "./types";

export interface WizardDraft {
  companyName: string;
  tagline: string;
  brandColor: string;
  logoUrl: string;
  logoMode: "upload" | "url";
  useCase: UseCaseId;
  layoutVariant: LayoutVariant;
  tone: WritingTone;
  targetAudience: string;
  ctaLabel: string;
  ctaUrl: string;
  provider: LlmProviderId;
  topics: string[];
}

const STORAGE_KEY = "brandpress_wizard_draft_v2";

export function getBlankDraft(): WizardDraft {
  const preset = USE_CASE_PRESETS["thought-leadership"];
  return {
    companyName: "",
    tagline: "",
    brandColor: "#5746E3",
    logoUrl: "",
    logoMode: "upload",
    useCase: "thought-leadership",
    layoutVariant: preset.defaultLayout,
    tone: preset.defaultTone,
    targetAudience: "",
    ctaLabel: "",
    ctaUrl: "",
    provider: "auto",
    topics: ["", "", "", "", ""],
  };
}

export function getDefaultDraft(): WizardDraft {
  return getBlankDraft();
}

export function loadWizardDraft(): WizardDraft {
  if (typeof window === "undefined") return getDefaultDraft();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultDraft();
    const parsed = JSON.parse(raw) as Partial<WizardDraft>;
    return {
      ...getDefaultDraft(),
      ...parsed,
      topics:
        Array.isArray(parsed.topics) && parsed.topics.length > 0
          ? parsed.topics
          : getDefaultDraft().topics,
    };
  } catch {
    return getDefaultDraft();
  }
}

export function saveWizardDraft(draft: WizardDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}
