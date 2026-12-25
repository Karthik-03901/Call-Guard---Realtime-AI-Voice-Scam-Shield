"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  MessageSquareQuote,
  Square,
  Volume2,
} from "lucide-react";
import type { ThreatAnalysis } from "@/types/analysis";

export interface ScriptAudioState {
  index: number;
  status: "loading" | "speaking";
}

interface CounterScriptCoachProps {
  analysis: ThreatAnalysis | null;
  scriptAudioState?: ScriptAudioState | null;
  ttsNotice?: string | null;
  onSpeakScript: (script: string, index: number) => void;
}

export function CounterScriptCoach({
  analysis,
  scriptAudioState = null,
  ttsNotice,
  onSpeakScript,
}: CounterScriptCoachProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  if (
    !analysis ||
    analysis.threatScore < 60 ||
    analysis.counterScripts.length === 0
  ) {
    return null;
  }

  async function handleCopy(script: string, index: number) {
    try {
      await navigator.clipboard.writeText(script);
      setCopiedIndex(index);
      setTimeout(() => {
        setCopiedIndex((current) => (current === index ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  }

  return (
    <section
      aria-label="Live Counter-Script Coach"
      className="flex flex-col gap-3 rounded-2xl border border-cyan-500/45 bg-gradient-to-br from-[#0f1f33] via-[#0d1422] to-[#131124] p-5 shadow-lg shadow-cyan-950/30"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareQuote className="h-4 w-4 text-cyan-300" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-cyan-100">
            Say This Right Now
          </h2>
        </div>
        <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
          Live Coach
        </span>
      </div>

      <p className="text-xs text-slate-400">
        Firm, safe responses tailored to disarm this caller before hanging up:
      </p>

      {ttsNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{ttsNotice}</span>
        </div>
      )}

      <div className="space-y-2.5">
        {analysis.counterScripts.map((script, idx) => {
          const isCopied = copiedIndex === idx;
          const isActive = scriptAudioState?.index === idx;
          const isLoading = isActive && scriptAudioState?.status === "loading";
          const isSpeaking =
            isActive && scriptAudioState?.status === "speaking";

          return (
            <div
              key={`${idx}-${script.slice(0, 20)}`}
              className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-700/80 bg-[#070b14]/90 p-3.5 sm:flex-row sm:items-center"
            >
              <p className="text-xs font-medium leading-relaxed text-slate-100">
                &ldquo;{script}&rdquo;
              </p>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy(script, idx)}
                  title="Copy response"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                    isCopied
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50 hover:text-white"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3 w-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSpeakScript(script, idx)}
                  title={
                    isLoading
                      ? "Preparing voice..."
                      : isSpeaking
                        ? "Stop speaking"
                        : "Speak response aloud"
                  }
                  aria-label={
                    isLoading
                      ? "Preparing voice"
                      : isSpeaking
                        ? "Stop speaking"
                        : "Speak response aloud"
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                    isSpeaking
                      ? "border-red-400/50 bg-red-500/15 text-red-200 hover:bg-red-500/25"
                      : isLoading
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-cyan-500/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Loading
                    </>
                  ) : isSpeaking ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" />
                      Speak
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
