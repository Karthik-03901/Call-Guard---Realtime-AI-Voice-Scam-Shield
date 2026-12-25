import type { ExtractedIndicators } from "@/lib/extractIndicators";
import type { EscalationStage, ThreatAnalysis } from "@/types/analysis";

export type ChakshuCategory =
  | "Impersonation as Police, CBI, Customs, Aadhaar, RBI"
  | "KYC and Payment"
  | "Suspected Fraud Call";

export interface ChakshuDraftResult {
  category: ChakshuCategory;
  summaryText: string;
  charCount: number;
  minChars: number;
  maxChars: number;
}

const MIN_CHARS = 30;
const MAX_CHARS = 500;

const STAGE_LABEL: Record<EscalationStage, string> = {
  NONE: "Initial screening",
  HOOK: "Stage 1 Fake Identity Hook",
  URGENCY_FEAR: "Stage 2 Urgency and Fear",
  ISOLATION: "Stage 3 Isolation Pressure",
  EXTRACTION: "Stage 4 Financial or OTP Trap",
};

export function sanitizeChakshuText(input: string): string {
  // Allow only English letters, digits, spaces, periods, commas, and hyphens.
  return input
    .replace(/[^A-Za-z0-9 .,-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function suggestChakshuCategory(
  analysis: ThreatAnalysis | null,
  indicators: ExtractedIndicators
): ChakshuCategory {
  const categories = new Set(
    (analysis?.redFlags ?? []).map((flag) => flag.category)
  );

  if (
    categories.has("Authority Impersonation") ||
    categories.has("Secrecy & Isolation")
  ) {
    return "Impersonation as Police, CBI, Customs, Aadhaar, RBI";
  }

  if (
    categories.has("Financial / OTP Trap") ||
    categories.has("Remote Access Request") ||
    indicators.upiIds.length > 0 ||
    indicators.remoteApps.length > 0
  ) {
    return "KYC and Payment";
  }

  return "Suspected Fraud Call";
}

function clampChakshuLength(text: string): string {
  const cleaned = sanitizeChakshuText(text);
  let output = cleaned;

  if (output.length < MIN_CHARS) {
    output = sanitizeChakshuText(
      `${output} Suspected fraud voice call detected with zero financial loss reported.`
    );
  }

  if (output.length > MAX_CHARS) {
    const sliced = output.slice(0, MAX_CHARS - 1);
    const lastSpace = sliced.lastIndexOf(" ");
    const trimmed =
      lastSpace > MIN_CHARS ? sliced.slice(0, lastSpace) : sliced;
    output = `${trimmed.replace(/[.,-\s]+$/, "")}.`;
  }

  return output;
}

/**
 * Builds a Chakshu-ready plain-English incident summary purely from English
 * dashboard state so it works cleanly even for Tamil (ta-IN) transcripts.
 */
export function buildChakshuDraft({
  callerLabel,
  analysis,
  indicators,
}: {
  callerLabel?: string;
  analysis: ThreatAnalysis | null;
  indicators: ExtractedIndicators;
}): ChakshuDraftResult {
  const category = suggestChakshuCategory(analysis, indicators);
  const parts: string[] = [];

  const sanitizedCaller = callerLabel ? sanitizeChakshuText(callerLabel) : "";
  if (sanitizedCaller && sanitizedCaller !== "Live Microphone Input") {
    parts.push(`Suspected fraud call from ${sanitizedCaller}.`);
  } else {
    parts.push("Suspected fraud voice call received with no money lost.");
  }

  if (analysis) {
    const tactics = Array.from(
      new Set(analysis.redFlags.map((flag) => flag.category))
    ).join(", ");
    parts.push(
      `Risk score ${analysis.threatScore} percent, ${analysis.riskLevel}, ${STAGE_LABEL[analysis.escalationStage]}.`
    );
    if (tactics) {
      parts.push(`Tactics - ${tactics}.`);
    }
    const englishSummary = sanitizeChakshuText(analysis.summary);
    if (englishSummary) {
      parts.push(
        englishSummary.endsWith(".") ? englishSummary : `${englishSummary}.`
      );
    }
  } else {
    parts.push("Caller attempted social engineering during live call.");
  }

  const iocNotes: string[] = [];
  if (indicators.phones.length > 0) {
    iocNotes.push(`Phones ${indicators.phones.join(", ")}`);
  }
  if (indicators.upiIds.length > 0) {
    iocNotes.push(`UPI ${indicators.upiIds.join(", ")}`);
  }
  if (indicators.urls.length > 0) {
    iocNotes.push(`Links ${indicators.urls.join(", ")}`);
  }
  if (indicators.remoteApps.length > 0) {
    iocNotes.push(`Apps ${indicators.remoteApps.join(", ")}`);
  }

  if (iocNotes.length > 0) {
    parts.push(`Indicators - ${iocNotes.join(", ")}.`);
  }

  const summaryText = clampChakshuLength(parts.join(" "));
  return {
    category,
    summaryText,
    charCount: summaryText.length,
    minChars: MIN_CHARS,
    maxChars: MAX_CHARS,
  };
}
