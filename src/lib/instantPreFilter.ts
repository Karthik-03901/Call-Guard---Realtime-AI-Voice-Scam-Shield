import type { RedFlagCategory } from "@/types/analysis";

export type InstantSignalSeverity = "NONE" | "WARNING" | "CRITICAL";

export interface InstantSignalHit {
  phrase: string;
  label: string;
  category: RedFlagCategory;
  severity: "WARNING" | "CRITICAL";
}

export interface InstantPreFilterResult {
  triggered: boolean;
  severity: InstantSignalSeverity;
  hits: InstantSignalHit[];
  matchedPhrases: string[];
  signalKey: string;
  suggestedMinScore: number;
}

interface KeywordRule {
  label: string;
  pattern: RegExp;
  category: RedFlagCategory;
  severity: "WARNING" | "CRITICAL";
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    label: "OTP / PIN",
    pattern: /\b(?:otp|one[- ]time password|upi pin|cvv|6[- ]digit(?:\s+code|\s+otp)?)\b/gi,
    category: "Financial / OTP Trap",
    severity: "CRITICAL",
  },
  {
    label: "AnyDesk / Remote App",
    pattern: /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|remote\s*access)\b/gi,
    category: "Remote Access Request",
    severity: "CRITICAL",
  },
  {
    label: "Arrest Warrant",
    pattern: /\b(?:arrest warrant|digital arrest|non[- ]bailable warrant)\b/gi,
    category: "Urgency & Fear",
    severity: "CRITICAL",
  },
  {
    label: "Transfer Now",
    pattern: /\b(?:transfer now|transfer immediately|transfer your (?:funds|balance|money)|rbi verification account|escrow account|safe account)\b/gi,
    category: "Financial / OTP Trap",
    severity: "CRITICAL",
  },
  {
    label: "CBI / Law Enforcement",
    pattern: /\b(?:cbi|cyber\s*crime|customs department|narcotics|rbi officer|police station|inspector)\b/gi,
    category: "Authority Impersonation",
    severity: "WARNING",
  },
  {
    label: "Aadhaar / ID Threat",
    pattern: /\b(?:aadhaar|aadhar|pan card|illegal passports|seized|account (?:frozen|blocked|suspended))\b/gi,
    category: "Urgency & Fear",
    severity: "WARNING",
  },
  {
    label: "Secrecy / Isolation",
    pattern: /\b(?:do not disconnect|don't disconnect|do not tell|don't inform|video surveillance)\b/gi,
    category: "Secrecy & Isolation",
    severity: "WARNING",
  },
];

/**
 * Synchronous <1ms client-side pre-filter that detects high-risk scam keywords
 * directly in interim/committed speech before the deep Gemini response arrives.
 */
export function runInstantPreFilter(transcript: string): InstantPreFilterResult {
  const text = transcript.trim();
  if (!text) {
    return {
      triggered: false,
      severity: "NONE",
      hits: [],
      matchedPhrases: [],
      signalKey: "",
      suggestedMinScore: 0,
    };
  }

  const hits: InstantSignalHit[] = [];
  const seenLabels = new Set<string>();
  const matchedPhrasesSet = new Set<string>();
  let hasCritical = false;

  for (const rule of KEYWORD_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(text)) !== null) {
      const matchedText = match[0].trim();
      if (!matchedText) continue;
      matchedPhrasesSet.add(matchedText);

      if (!seenLabels.has(rule.label)) {
        seenLabels.add(rule.label);
        hits.push({
          phrase: matchedText,
          label: rule.label,
          category: rule.category,
          severity: rule.severity,
        });
        if (rule.severity === "CRITICAL") {
          hasCritical = true;
        }
      }
    }
  }

  if (hits.length === 0) {
    return {
      triggered: false,
      severity: "NONE",
      hits: [],
      matchedPhrases: [],
      signalKey: "",
      suggestedMinScore: 0,
    };
  }

  const severity: InstantSignalSeverity = hasCritical ? "CRITICAL" : "WARNING";
  const signalKey = Array.from(seenLabels).sort().join("|");
  const suggestedMinScore = hasCritical ? 75 : 45;

  return {
    triggered: true,
    severity,
    hits,
    matchedPhrases: Array.from(matchedPhrasesSet),
    signalKey,
    suggestedMinScore,
  };
}
