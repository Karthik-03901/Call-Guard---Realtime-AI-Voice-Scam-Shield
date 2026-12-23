"use client";

import {
  BadgeAlert,
  Banknote,
  Clock,
  EyeOff,
  MonitorSmartphone,
  ShieldCheck,
} from "lucide-react";
import type { RedFlag, RedFlagCategory } from "@/types/analysis";

interface RedFlagsPanelProps {
  redFlags: RedFlag[];
  hasAnalysis: boolean;
}

const CATEGORY_ICON: Record<RedFlagCategory, typeof BadgeAlert> = {
  "Urgency & Fear": Clock,
  "Authority Impersonation": BadgeAlert,
  "Financial / OTP Trap": Banknote,
  "Secrecy & Isolation": EyeOff,
  "Remote Access Request": MonitorSmartphone,
};

const SEVERITY_BADGE: Record<RedFlag["severity"], string> = {
  LOW: "border-amber-500/35 bg-amber-500/10 text-amber-300",
  MEDIUM: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  HIGH: "border-red-500/45 bg-red-500/15 text-red-300",
};

export function RedFlagsPanel({ redFlags, hasAnalysis }: RedFlagsPanelProps) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/25">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
          Detected Manipulation Tactics
        </h2>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-xs text-slate-300">
          {redFlags.length}
        </span>
      </div>

      {redFlags.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-800 bg-[#070b14]/70 p-4 text-xs text-slate-400">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400/80" />
          <span>
            {hasAnalysis
              ? "No social-engineering tactics detected in the current call transcript."
              : "Detected tactics (Impersonation, Urgency, OTP Trap, Isolation, Remote Access) will appear here."}
          </span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {redFlags.map((flag, idx) => {
            const Icon = CATEGORY_ICON[flag.category] ?? BadgeAlert;
            return (
              <div
                key={`${flag.category}-${idx}`}
                className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <Icon className="h-4 w-4 text-red-400" />
                    <span>{flag.category}</span>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${SEVERITY_BADGE[flag.severity]}`}
                  >
                    {flag.severity}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {flag.evidence}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
