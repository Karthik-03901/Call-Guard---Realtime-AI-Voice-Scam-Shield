"use client";

import { Gauge, Loader2, ShieldCheck, Zap } from "lucide-react";
import { ThreatTimelineSparkline } from "@/components/ThreatTimelineSparkline";
import type { InstantPreFilterResult } from "@/lib/instantPreFilter";
import type {
  EscalationStage,
  RiskLevel,
  ThreatAnalysis,
  ThreatTimelinePoint,
} from "@/types/analysis";

const ESCALATION_STEPS: Array<{
  stage: Exclude<EscalationStage, "NONE">;
  step: number;
  label: string;
}> = [
  { stage: "HOOK", step: 1, label: "Hook (Fake Identity)" },
  { stage: "URGENCY_FEAR", step: 2, label: "Urgency & Fear" },
  { stage: "ISOLATION", step: 3, label: "Isolation" },
  { stage: "EXTRACTION", step: 4, label: "Financial / OTP Trap" },
];

const STAGE_ORDER: Record<EscalationStage, number> = {
  NONE: 0,
  HOOK: 1,
  URGENCY_FEAR: 2,
  ISOLATION: 3,
  EXTRACTION: 4,
};

interface ThreatMeterProps {
  analysis: ThreatAnalysis | null;
  timeline: ThreatTimelinePoint[];
  instantSignal?: InstantPreFilterResult;
  isAnalyzing: boolean;
  model: string | null;
  latencyMs: number | null;
  error: string | null;
}

const RISK_META: Record<
  RiskLevel,
  {
    stroke: string;
    badge: string;
    text: string;
    label: string;
  }
> = {
  SAFE: {
    stroke: "#10b981",
    badge: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    text: "text-emerald-400",
    label: "SAFE CALL",
  },
  SUSPICIOUS: {
    stroke: "#f59e0b",
    badge: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    text: "text-amber-400",
    label: "SUSPICIOUS",
  },
  HIGH: {
    stroke: "#f97316",
    badge: "border-orange-500/40 bg-orange-500/10 text-orange-300",
    text: "text-orange-400",
    label: "HIGH RISK",
  },
  CRITICAL: {
    stroke: "#ef4444",
    badge: "border-red-500/50 bg-red-500/15 text-red-300",
    text: "text-red-400",
    label: "CRITICAL SCAM",
  },
};

export function ThreatMeter({
  analysis,
  timeline,
  instantSignal,
  isAnalyzing,
  model,
  latencyMs,
  error,
}: ThreatMeterProps) {
  const score = analysis?.threatScore ?? 0;
  const riskLevel: RiskLevel = analysis?.riskLevel ?? "SAFE";
  const meta = RISK_META[riskLevel];
  const currentStage: EscalationStage = analysis?.escalationStage ?? "NONE";
  const currentStageRank = STAGE_ORDER[currentStage];
  const isCriticalProgression =
    riskLevel === "CRITICAL" || currentStageRank >= 3;

  // Semicircle arc length for r=74: pi * 74 ≈ 232.48
  const arcLength = 232.48;
  const clampedScore = Math.max(0, Math.min(100, score));
  const strokeOffset = arcLength - (clampedScore / 100) * arcLength;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/25">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-200">
          <Gauge className="h-4 w-4 text-cyan-400" />
          Live Threat Score
        </h2>

        {isAnalyzing ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] text-cyan-300">
            <Loader2 className="h-3 w-3 animate-spin" />
            Scoring...
          </span>
        ) : analysis ? (
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${meta.badge}`}
          >
            {meta.label}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-400">
            <ShieldCheck className="h-3 w-3" />
            Awaiting Speech
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 items-center gap-3 pt-1 sm:grid-cols-2">
        <div className="flex flex-col items-center justify-center">
          <div className="relative flex w-full max-w-[205px] flex-col items-center">
            <svg viewBox="0 0 180 105" className="w-full overflow-visible">
              <path
                d="M 16 90 A 74 74 0 0 1 164 90"
                fill="none"
                stroke="rgba(51, 65, 85, 0.55)"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M 16 90 A 74 74 0 0 1 164 90"
                fill="none"
                stroke={analysis ? meta.stroke : "#334155"}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                strokeDashoffset={analysis ? strokeOffset : arcLength}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="-mt-11 text-center">
              <div
                className={`font-mono text-3xl font-bold tracking-tight ${
                  analysis ? meta.text : "text-slate-500"
                }`}
              >
                {analysis ? `${clampedScore}%` : "--"}
              </div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Scam Probability
              </div>
            </div>
          </div>
        </div>

        <ThreatTimelineSparkline timeline={timeline} />
      </div>

      {instantSignal?.triggered && (
        <div
          role="status"
          className={`flex flex-col gap-2 rounded-xl border p-3.5 ${
            instantSignal.severity === "CRITICAL"
              ? "border-red-500/65 bg-red-500/20 text-red-50"
              : "border-amber-400/65 bg-amber-500/20 text-amber-50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-wider">
              <Zap
                className={`h-3.5 w-3.5 shrink-0 animate-pulse ${
                  instantSignal.severity === "CRITICAL"
                    ? "text-red-300"
                    : "text-amber-300"
                }`}
              />
              Instant Signal Spotted (0ms)
            </span>
            <span className="whitespace-nowrap font-mono text-[10px] font-medium text-slate-200">
              {isAnalyzing || !analysis
                ? "Deep AI scoring..."
                : "Verified with Gemini"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {instantSignal.hits.map((hit) => (
              <span
                key={hit.label}
                className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  hit.severity === "CRITICAL"
                    ? "border-red-400/60 bg-red-950/70 text-red-100"
                    : "border-amber-400/60 bg-amber-950/60 text-amber-100"
                }`}
              >
                {hit.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          {error}
        </div>
      )}

      <div
        aria-label="4-Stage Scam Escalation Tracker"
        className="rounded-xl border border-slate-800/90 bg-[#070b14] p-3.5"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Scam Escalation Tracker
          </span>
          <span
            className={`font-mono text-[11px] font-semibold ${
              currentStageRank === 0
                ? "text-slate-500"
                : isCriticalProgression
                  ? "text-red-300"
                  : "text-amber-300"
            }`}
          >
            {currentStageRank === 0
              ? "Stage 0 / 4"
              : `Stage ${currentStageRank} / 4`}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {ESCALATION_STEPS.map((item) => {
            const isActive = currentStageRank === item.step;
            const isCompleted = currentStageRank > item.step;
            const isLit = isActive || isCompleted;

            const barColor = !isLit
              ? "bg-slate-800"
              : isCriticalProgression && (item.step >= 3 || isActive)
                ? "bg-red-500"
                : "bg-amber-400";

            const cardClass = !isLit
              ? "border-slate-800/80 bg-slate-900/40 text-slate-500"
              : isCriticalProgression && (item.step >= 3 || isActive)
                ? isActive
                  ? "border-red-500/70 bg-red-500/20 text-red-100"
                  : "border-red-500/40 bg-red-500/10 text-red-200"
                : isActive
                  ? "border-amber-500/70 bg-amber-500/20 text-amber-100"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-200";

            return (
              <div key={item.stage} className="flex flex-col gap-1.5">
                <div
                  className={`h-1.5 w-full rounded-full transition-colors duration-500 ${barColor} ${
                    isActive ? "animate-pulse" : ""
                  }`}
                />
                <div
                  className={`flex min-h-[46px] flex-col justify-between rounded-lg border px-2 py-1.5 transition-colors duration-300 ${cardClass}`}
                >
                  <span className="font-mono text-[9px] uppercase opacity-80">
                    Step {item.step}
                  </span>
                  <span className="text-[10px] font-medium leading-tight">
                    {item.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-800/90 bg-[#070b14] p-4 text-xs">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Behavioral Assessment
          </span>
          <p className="mt-1 leading-relaxed text-slate-200">
            {analysis?.summary ??
              "Speak into the microphone or start a demo scenario. Every ~4.5 seconds of conversation is scored for social engineering."}
          </p>
        </div>

        {analysis && (
          <div className="border-t border-slate-800/80 pt-2.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
              Recommended Action
            </span>
            <p className="mt-1 font-medium leading-relaxed text-cyan-100">
              {analysis.recommendedAction}
            </p>
          </div>
        )}
      </div>

      {analysis && (
        <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
          <span>{model ?? "gemini-3.5-flash-lite"}</span>
          <span>{latencyMs !== null ? `${latencyMs} ms` : ""}</span>
        </div>
      )}
    </section>
  );
}
