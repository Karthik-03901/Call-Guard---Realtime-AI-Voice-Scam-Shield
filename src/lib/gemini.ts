import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
import { buildAnalyzeUserPrompt, SCAM_DETECTION_SYSTEM_PROMPT } from "@/lib/prompts";
import type {
  EscalationStage,
  RedFlag,
  RedFlagCategory,
  RedFlagSeverity,
  RiskLevel,
  ThreatAnalysis,
} from "@/types/analysis";

export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

const PLACEHOLDER_KEY = "your_api_key_here";

const VALID_RISK_LEVELS = new Set<RiskLevel>([
  "SAFE",
  "SUSPICIOUS",
  "HIGH",
  "CRITICAL",
]);

const VALID_ESCALATION_STAGES = new Set<EscalationStage>([
  "NONE",
  "HOOK",
  "URGENCY_FEAR",
  "ISOLATION",
  "EXTRACTION",
]);

const VALID_CATEGORIES = new Set<RedFlagCategory>([
  "Urgency & Fear",
  "Authority Impersonation",
  "Financial / OTP Trap",
  "Secrecy & Isolation",
  "Remote Access Request",
]);

const VALID_SEVERITIES = new Set<RedFlagSeverity>(["LOW", "MEDIUM", "HIGH"]);

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export const THREAT_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    threatScore: {
      type: Type.INTEGER,
      description: "Scam risk score from 0 (safe) to 100 (confirmed critical scam).",
      minimum: 0,
      maximum: 100,
    },
    riskLevel: {
      type: Type.STRING,
      format: "enum",
      enum: ["SAFE", "SUSPICIOUS", "HIGH", "CRITICAL"],
      description: "Overall behavioral risk classification.",
    },
    escalationStage: {
      type: Type.STRING,
      format: "enum",
      enum: ["NONE", "HOOK", "URGENCY_FEAR", "ISOLATION", "EXTRACTION"],
      description: "Highest scam escalation stage reached so far in the call.",
    },
    redFlags: {
      type: Type.ARRAY,
      description: "Detected social-engineering tactics with transcript evidence.",
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            format: "enum",
            enum: [
              "Urgency & Fear",
              "Authority Impersonation",
              "Financial / OTP Trap",
              "Secrecy & Isolation",
              "Remote Access Request",
            ],
          },
          severity: {
            type: Type.STRING,
            format: "enum",
            enum: ["LOW", "MEDIUM", "HIGH"],
          },
          evidence: {
            type: Type.STRING,
            description: "Short quote or concrete behavioral evidence from the call.",
          },
        },
        required: ["category", "severity", "evidence"],
      },
    },
    flaggedPhrases: {
      type: Type.ARRAY,
      description:
        "Exact short verbatim phrases from the transcript that indicate manipulation.",
      items: {
        type: Type.STRING,
      },
    },
    counterScripts: {
      type: Type.ARRAY,
      description:
        "2-3 short, firm, ready-to-read responses tailored to the detected scam, or [] if threatScore < 50.",
      items: {
        type: Type.STRING,
      },
    },
    summary: {
      type: Type.STRING,
      description: "Concise 1-2 sentence explanation of the caller behavior.",
    },
    recommendedAction: {
      type: Type.STRING,
      description: "Immediate protective action the user should take right now.",
    },
  },
  required: [
    "threatScore",
    "riskLevel",
    "escalationStage",
    "redFlags",
    "flaggedPhrases",
    "counterScripts",
    "summary",
    "recommendedAction",
  ],
};

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== PLACEHOLDER_KEY);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === PLACEHOLDER_KEY) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured. Add a valid key to callguard-live/.env.local and restart the dev server."
    );
  }
  return new GoogleGenAI({ apiKey });
}

function deriveRiskLevel(score: number): RiskLevel {
  if (score >= 75) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "SUSPICIOUS";
  return "SAFE";
}

function deriveEscalationStage(
  redFlags: RedFlag[],
  threatScore: number
): EscalationStage {
  const categories = new Set(redFlags.map((flag) => flag.category));
  if (
    categories.has("Financial / OTP Trap") ||
    categories.has("Remote Access Request")
  ) {
    return "EXTRACTION";
  }
  if (categories.has("Secrecy & Isolation")) return "ISOLATION";
  if (categories.has("Urgency & Fear")) return "URGENCY_FEAR";
  if (categories.has("Authority Impersonation") || threatScore >= 25) {
    return "HOOK";
  }
  return "NONE";
}

function normalizeThreatAnalysis(raw: unknown): ThreatAnalysis {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const numericScore = Number(obj.threatScore);
  const threatScore = Number.isFinite(numericScore)
    ? Math.max(0, Math.min(100, Math.round(numericScore)))
    : 0;

  const riskLevel =
    typeof obj.riskLevel === "string" && VALID_RISK_LEVELS.has(obj.riskLevel as RiskLevel)
      ? (obj.riskLevel as RiskLevel)
      : deriveRiskLevel(threatScore);

  const rawRedFlags = Array.isArray(obj.redFlags) ? obj.redFlags : [];
  const redFlags: RedFlag[] = rawRedFlags
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const category =
        typeof item.category === "string" &&
        VALID_CATEGORIES.has(item.category as RedFlagCategory)
          ? (item.category as RedFlagCategory)
          : "Urgency & Fear";

      const severity =
        typeof item.severity === "string" &&
        VALID_SEVERITIES.has(item.severity as RedFlagSeverity)
          ? (item.severity as RedFlagSeverity)
          : "MEDIUM";

      const evidence =
        typeof item.evidence === "string" ? item.evidence.trim() : "";

      return { category, severity, evidence };
    })
    .filter((flag) => flag.evidence.length > 0);

  const flaggedPhrases = Array.isArray(obj.flaggedPhrases)
    ? obj.flaggedPhrases
        .filter((phrase): phrase is string => typeof phrase === "string")
        .map((phrase) => phrase.trim())
        .filter(Boolean)
    : [];

  const escalationStage =
    typeof obj.escalationStage === "string" &&
    VALID_ESCALATION_STAGES.has(obj.escalationStage as EscalationStage)
      ? (obj.escalationStage as EscalationStage)
      : deriveEscalationStage(redFlags, threatScore);

  const rawCounterScripts = Array.isArray(obj.counterScripts)
    ? obj.counterScripts
        .filter((script): script is string => typeof script === "string")
        .map((script) => script.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const counterScripts = threatScore < 50 ? [] : rawCounterScripts;

  const summary =
    typeof obj.summary === "string" && obj.summary.trim().length > 0
      ? obj.summary.trim()
      : "No behavioral summary returned.";

  const recommendedAction =
    typeof obj.recommendedAction === "string" && obj.recommendedAction.trim().length > 0
      ? obj.recommendedAction.trim()
      : riskLevel === "SAFE"
        ? "No scam indicators detected. Continue the call normally."
        : "Stay cautious. Do not share OTPs, banking details, or install remote-access apps.";

  return {
    threatScore,
    riskLevel,
    escalationStage,
    redFlags,
    flaggedPhrases,
    counterScripts,
    summary,
    recommendedAction,
  };
}

export async function analyzeTranscript(
  transcript: string,
  scenarioTitle?: string,
  language = "en-IN"
): Promise<ThreatAnalysis> {
  const ai = getGeminiClient();

  const thinkingConfig = GEMINI_MODEL.startsWith("gemini-2.5")
    ? { thinkingBudget: 0 }
    : { thinkingLevel: ThinkingLevel.MINIMAL };

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: buildAnalyzeUserPrompt(transcript, scenarioTitle, language),
    config: {
      systemInstruction: SCAM_DETECTION_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: THREAT_ANALYSIS_SCHEMA,
      temperature: 0.1,
      thinkingConfig,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response payload.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini returned malformed JSON output.");
  }

  return normalizeThreatAnalysis(parsed);
}
