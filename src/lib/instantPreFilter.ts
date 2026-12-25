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
  pattern?: RegExp;
  phrases?: string[];
  category: RedFlagCategory;
  severity: "WARNING" | "CRITICAL";
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    label: "OTP / PIN",
    pattern: /\b(?:otp|one[- ]time password|upi pin|cvv|6[- ]digit(?:\s+code|\s+otp)?)\b/gi,
    phrases: ["otp sollunga", "ஓடிபி"],
    category: "Financial / OTP Trap",
    severity: "CRITICAL",
  },
  {
    label: "AnyDesk / Remote App",
    pattern: /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|remote\s*access)\b/gi,
    phrases: ["anydesk download pannunga", "screen share pannunga"],
    category: "Remote Access Request",
    severity: "CRITICAL",
  },
  {
    label: "Arrest Warrant",
    pattern: /\b(?:arrest warrant|digital arrest|non[- ]bailable warrant)\b/gi,
    phrases: ["arrest pannuvom", "arrest panniduvom", "court warrant", "கைது"],
    category: "Urgency & Fear",
    severity: "CRITICAL",
  },
  {
    label: "Transfer Now",
    pattern: /\b(?:transfer now|transfer immediately|transfer your (?:funds|balance|money)|rbi verification account|escrow account|safe account)\b/gi,
    phrases: [
      "panam anuppunga",
      "fine kattunga",
      "account block",
      "account freeze",
      "kyc update pannunga",
      "பணம்",
      "அபராதம்",
      "கணக்கு முடக்கம்",
    ],
    category: "Financial / OTP Trap",
    severity: "CRITICAL",
  },
  {
    label: "CBI / Law Enforcement",
    pattern: /\b(?:cbi|cyber\s*crime|customs department|narcotics|rbi officer|police station|inspector)\b/gi,
    phrases: ["case poduvom", "காவல்துறை", "வழக்கு"],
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
    phrases: [
      "yaar kittayum sollathinga",
      "yaarukkum sollathinga",
      "call cut pannathinga",
      "video call la irunga",
      "யாரிடமும் சொல்லாதீர்கள்",
      "காலை கட் பண்ணாதீர்கள்",
    ],
    category: "Secrecy & Isolation",
    severity: "WARNING",
  },
];

function recordMatch(
  rule: KeywordRule,
  matchedText: string,
  hits: InstantSignalHit[],
  seenLabels: Set<string>,
  matchedPhrasesSet: Set<string>
): boolean {
  const cleaned = matchedText.trim();
  if (!cleaned) return false;

  matchedPhrasesSet.add(cleaned);
  if (!seenLabels.has(rule.label)) {
    seenLabels.add(rule.label);
    hits.push({
      phrase: cleaned,
      label: rule.label,
      category: rule.category,
      severity: rule.severity,
    });
    return rule.severity === "CRITICAL";
  }
  return false;
}

/**
 * Synchronous <1ms client-side pre-filter that detects high-risk scam keywords
 * (English, Tanglish, and Tamil Unicode) directly in interim/committed speech
 * before the deep Gemini response arrives.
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

  const lowerText = text.toLowerCase();
  const hits: InstantSignalHit[] = [];
  const seenLabels = new Set<string>();
  const matchedPhrasesSet = new Set<string>();
  let hasCritical = false;

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern) {
      rule.pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.pattern.exec(text)) !== null) {
        if (recordMatch(rule, match[0], hits, seenLabels, matchedPhrasesSet)) {
          hasCritical = true;
        }
      }
    }

    if (rule.phrases) {
      for (const phrase of rule.phrases) {
        const lowerPhrase = phrase.toLowerCase();
        if (!lowerText.includes(lowerPhrase)) continue;

        let searchFrom = 0;
        while (searchFrom < lowerText.length) {
          const idx = lowerText.indexOf(lowerPhrase, searchFrom);
          if (idx === -1) break;
          const originalSlice = text.slice(idx, idx + phrase.length);
          if (
            recordMatch(
              rule,
              originalSlice,
              hits,
              seenLabels,
              matchedPhrasesSet
            )
          ) {
            hasCritical = true;
          }
          searchFrom = idx + phrase.length;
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
