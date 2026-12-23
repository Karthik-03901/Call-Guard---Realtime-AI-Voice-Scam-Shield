"use client";

import { BellRing, Send, Shield, ShieldCheck, ShieldOff } from "lucide-react";

export interface GuardianDispatchEntry {
  id: string;
  timestamp: string;
  kind: "AUTO" | "MANUAL";
  message: string;
}

interface FamilyGuardianCardProps {
  isArmed: boolean;
  threatScore: number | null;
  dispatchLogs: GuardianDispatchEntry[];
  onToggleArmed: () => void;
  onResendAlert: () => void;
}

export function FamilyGuardianCard({
  isArmed,
  threatScore,
  dispatchLogs,
  onToggleArmed,
  onResendAlert,
}: FamilyGuardianCardProps) {
  const isCriticalTrigger =
    isArmed && threatScore !== null && threatScore >= 75;
  const hasDispatched = dispatchLogs.length > 0;
  const isAlertState = isCriticalTrigger || (isArmed && hasDispatched);

  return (
    <section
      aria-label="Family Guardian Shield"
      className={`flex flex-col gap-3.5 rounded-2xl border p-5 shadow-lg transition-colors duration-300 ${
        isAlertState
          ? "border-red-500/60 bg-gradient-to-br from-red-950/60 via-[#150d16] to-[#0d1422] shadow-red-950/25"
          : isArmed
            ? "border-slate-800/80 bg-[#0d1422]/90 shadow-black/25"
            : "border-slate-800/60 bg-[#0a101b]/90 shadow-black/20"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
              isAlertState
                ? "border-red-500/50 bg-red-500/20 text-red-300"
                : isArmed
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
                  : "border-slate-700 bg-slate-900 text-slate-500"
            }`}
          >
            {isAlertState ? (
              <BellRing className="h-4 w-4 animate-pulse" />
            ) : isArmed ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <ShieldOff className="h-4 w-4" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-100">
              Family Guardian Shield
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleArmed}
          aria-pressed={isArmed}
          title="Toggle Family Guardian auto-dispatch"
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium whitespace-nowrap transition ${
            isAlertState
              ? "border-red-400/55 bg-red-500/20 text-red-100 hover:bg-red-500/30"
              : isArmed
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                : "border-slate-700 bg-slate-900/90 text-slate-400 hover:border-slate-500 hover:text-slate-200"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isAlertState
                ? "bg-red-400 animate-ping"
                : isArmed
                  ? "bg-emerald-400"
                  : "bg-slate-500"
            }`}
          />
          {isArmed
            ? "Armed • +91-98XXX-XXXXX"
            : "Paused • +91-98XXX-XXXXX"}
        </button>
      </div>

      {isAlertState || dispatchLogs.length > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-amber-500/40 bg-[#070b14]/90 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <BellRing className="h-3.5 w-3.5 text-red-400" />
              {isAlertState
                ? "Emergency Guardian Dispatch Active"
                : "Dispatch History"}
            </span>

            <button
              type="button"
              onClick={onResendAlert}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-100 whitespace-nowrap transition hover:bg-amber-500/25"
            >
              <Send className="h-3 w-3" />
              Test / Resend Alert
            </button>
          </div>

          <div className="space-y-1.5">
            {dispatchLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-red-500/25 bg-red-950/25 px-3 py-2 text-xs"
              >
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0 rounded border border-red-400/40 bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-200">
                    {entry.kind}
                  </span>
                  <span className="leading-relaxed text-slate-100">
                    {entry.message}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {entry.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#070b14] px-3.5 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-300">
            <Shield className="h-4 w-4 shrink-0 text-emerald-400/80" />
            <span>
              {isArmed
                ? "Standby: Auto-dispatches SMS & Push alert to trusted contact if risk reaches ≥75%."
                : "Paused: Re-arm shield to enable automatic SMS & Push dispatch at ≥75% risk."}
            </span>
          </div>

          <button
            type="button"
            onClick={onResendAlert}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-300 whitespace-nowrap transition hover:border-cyan-500/50 hover:text-white"
          >
            <Send className="h-3 w-3" />
            Test / Resend Alert
          </button>
        </div>
      )}
    </section>
  );
}
