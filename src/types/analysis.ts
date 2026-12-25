export type RiskLevel = "SAFE" | "SUSPICIOUS" | "HIGH" | "CRITICAL";

export type EscalationStage =
  | "NONE"
  | "HOOK"
  | "URGENCY_FEAR"
  | "ISOLATION"
  | "EXTRACTION";

export type RedFlagCategory =
  | "Urgency & Fear"
  | "Authority Impersonation"
  | "Financial / OTP Trap"
  | "Secrecy & Isolation"
  | "Remote Access Request";

export type RedFlagSeverity = "LOW" | "MEDIUM" | "HIGH";

export interface RedFlag {
  category: RedFlagCategory;
  severity: RedFlagSeverity;
  evidence: string;
}

export interface ThreatAnalysis {
  threatScore: number; // 0 to 100
  riskLevel: RiskLevel;
  escalationStage: EscalationStage;
  redFlags: RedFlag[];
  flaggedPhrases: string[];
  counterScripts: string[];
  summary: string;
  recommendedAction: string;
}

export interface TranscriptChunk {
  id: string;
  text: string;
  timestamp: string;
  speaker?: "caller" | "user" | "unknown";
  isFinal?: boolean;
}

export interface AnalyzeRequest {
  transcript: string;
  scenarioTitle?: string;
  language?: string;
}

export interface AnalyzeResponse {
  analysis: ThreatAnalysis;
  model: string;
  latencyMs: number;
  analyzedAt: string;
}

export interface ThreatTimelinePoint {
  elapsedLabel: string;
  elapsedSeconds: number;
  score: number;
  riskLevel: RiskLevel;
}
