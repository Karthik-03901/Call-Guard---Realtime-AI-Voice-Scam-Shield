"use client";

import { useState } from "react";
import { Info, Radar, Shield, X } from "lucide-react";

interface HeaderProps {
  mode: "idle" | "mic" | "simulator";
  modelName: string;
  apiKeyConfigured: boolean | null;
}

export function Header({ mode, modelName, apiKeyConfigured }: HeaderProps) {
  const [showVisionModal, setShowVisionModal] = useState(false);

  const statusBadge =
    mode === "mic"
      ? {
          label: "LIVE MIC ACTIVE",
          classes:
            "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
          dot: "bg-emerald-400 animate-ping",
        }
      : mode === "simulator"
        ? {
            label: "SIMULATOR STREAMING",
            classes: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
            dot: "bg-cyan-400 animate-ping",
          }
        : {
            label: "STANDBY",
            classes: "border-slate-700 bg-slate-900/80 text-slate-400",
            dot: "bg-slate-500",
          };

  return (
    <>
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/30 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-inner shadow-emerald-500/10">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white">
                CallGuard Live
              </h1>
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${statusBadge.classes}`}
              >
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${statusBadge.dot}`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      mode === "mic"
                        ? "bg-emerald-400"
                        : mode === "simulator"
                          ? "bg-cyan-400"
                          : "bg-slate-500"
                    }`}
                  />
                </span>
                {statusBadge.label}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-400">
              Real-Time AI Voice-Scam &amp; Digital Arrest Behavioral Shield
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setShowVisionModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/20"
          >
            <Radar className="h-3.5 w-3.5 text-cyan-400" />
            <span>Vision: Auto-Trigger for Unknown Calls</span>
            <Info className="h-3.5 w-3.5 text-cyan-400/80" />
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${
              apiKeyConfigured
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : apiKeyConfigured === false
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-slate-700 bg-slate-900/80 text-slate-400"
            }`}
          >
            {apiKeyConfigured === null
              ? "Checking Engine..."
              : apiKeyConfigured
                ? `Engine: ${modelName}`
                : "API Key Missing (.env.local)"}
          </span>
        </div>
      </header>

      {showVisionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vision-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-[#0d1422] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Radar className="h-5 w-5 text-cyan-400" />
                <h2
                  id="vision-modal-title"
                  className="text-base font-semibold text-white"
                >
                  Production Deployment Vision
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowVisionModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              In production, CallGuard Live operates as a zero-friction{" "}
              <span className="font-semibold text-white">
                OS-level dialer plugin &amp; VoIP browser extension
              </span>{" "}
              that stays dormant for saved contacts and auto-triggers silently
              only when an unknown caller connects.
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              This web dashboard demonstrates the live detection pipeline:
              zero-latency browser transcription, behavioral Gemini scoring,
              verbatim phrase highlighting, and instant actionable warnings.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowVisionModal(false)}
                className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
