"use client";

import { AlertOctagon, BellRing, PhoneOff, ShieldAlert, Volume2 } from "lucide-react";
import type { ThreatAnalysis } from "@/types/analysis";

interface AlertBannerProps {
  analysis: ThreatAnalysis | null;
  chimeTriggered: boolean;
  onSpeakWarning?: () => void;
}

export function AlertBanner({
  analysis,
  chimeTriggered,
  onSpeakWarning,
}: AlertBannerProps) {
  if (
    !analysis ||
    (analysis.riskLevel !== "HIGH" && analysis.riskLevel !== "CRITICAL")
  ) {
    return null;
  }

  const isCritical = analysis.riskLevel === "CRITICAL";

  return (
    <div
      role="alert"
      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 lg:flex-row lg:items-center ${
        isCritical
          ? "animate-alert-pulse border-red-500/70 bg-gradient-to-r from-red-950/90 via-red-900/50 to-[#140a0e] text-red-100"
          : "border-orange-500/60 bg-gradient-to-r from-orange-950/80 via-orange-900/35 to-[#140e0a] text-orange-100"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
            isCritical
              ? "border-red-400/50 bg-red-500/20 text-red-300"
              : "border-orange-400/50 bg-orange-500/20 text-orange-300"
          }`}
        >
          {isCritical ? (
            <AlertOctagon className="h-6 w-6" />
          ) : (
            <ShieldAlert className="h-6 w-6" />
          )}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-red-300">
              {isCritical
                ? "CRITICAL SCAM DETECTED — HANG UP IMMEDIATELY"
                : "HIGH SCAM RISK — DO NOT SHARE DETAILS"}
            </span>
            <span className="rounded-md bg-black/40 px-2 py-0.5 font-mono text-xs font-semibold text-white">
              {analysis.threatScore}% Risk
            </span>
            {chimeTriggered && (
              <span className="inline-flex items-center gap-1 rounded-md border border-red-400/30 bg-red-500/15 px-2 py-0.5 font-mono text-[11px] text-red-200">
                <BellRing className="h-3 w-3" />
                Alert Chime
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-medium text-white">
            {analysis.recommendedAction}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onSpeakWarning && (
          <button
            type="button"
            onClick={onSpeakWarning}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 font-mono text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25"
          >
            <Volume2 className="h-3.5 w-3.5 text-amber-300" />
            Voice Warning
          </button>
        )}

        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/20 px-3.5 py-2 font-mono text-xs font-semibold text-red-100">
          <PhoneOff className="h-4 w-4 text-red-300" />
          <span>Cut Call &amp; Verify Independently</span>
        </div>
      </div>
    </div>
  );
}
