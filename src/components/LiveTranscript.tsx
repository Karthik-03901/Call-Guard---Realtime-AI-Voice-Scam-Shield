"use client";

import { Fragment, useEffect, useRef } from "react";
import { AlertCircle, MessageSquareText, Mic, Zap } from "lucide-react";
import type { InstantPreFilterResult } from "@/lib/instantPreFilter";
import type { TranscriptChunk } from "@/types/analysis";

interface LiveTranscriptProps {
  chunks: TranscriptChunk[];
  interimTranscript: string;
  flaggedPhrases: string[];
  instantSignal?: InstantPreFilterResult;
  isListening: boolean;
  isSimulating: boolean;
  callerLabel?: string;
  micError: string | null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(
  text: string,
  flaggedPhrases: string[],
  instantPhrases: string[]
) {
  const deepList = Array.from(
    new Set(
      flaggedPhrases
        .map((phrase) => phrase.trim())
        .filter((phrase) => phrase.length >= 3)
    )
  );
  const instantList = Array.from(
    new Set(
      instantPhrases
        .map((phrase) => phrase.trim())
        .filter((phrase) => phrase.length >= 3)
    )
  );

  const combined = Array.from(new Set([...deepList, ...instantList])).sort(
    (a, b) => b.length - a.length
  );

  if (combined.length === 0) {
    return text;
  }

  const pattern = new RegExp(
    `(${combined.map(escapeRegExp).join("|")})`,
    "gi"
  );
  const parts = text.split(pattern);

  return parts.map((part, index) => {
    const lower = part.toLowerCase();
    const isDeepFlagged = deepList.some(
      (phrase) => phrase.toLowerCase() === lower
    );
    const isInstantFlagged = instantList.some(
      (phrase) => phrase.toLowerCase() === lower
    );

    if (!isDeepFlagged && !isInstantFlagged) {
      return <Fragment key={index}>{part}</Fragment>;
    }

    if (isDeepFlagged) {
      return (
        <mark
          key={index}
          className="rounded border border-red-500/50 bg-red-500/25 px-1 py-0.5 font-medium text-red-100"
        >
          {part}
        </mark>
      );
    }

    return (
      <mark
        key={index}
        className="rounded border border-amber-400/60 bg-amber-500/25 px-1 py-0.5 font-medium text-amber-100"
      >
        {part}
      </mark>
    );
  });
}

export function LiveTranscript({
  chunks,
  interimTranscript,
  flaggedPhrases,
  instantSignal,
  isListening,
  isSimulating,
  callerLabel,
  micError,
}: LiveTranscriptProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: "smooth",
    });
  }, [chunks.length, interimTranscript]);

  const hasContent = chunks.length > 0 || interimTranscript.trim().length > 0;
  const instantPhrases = instantSignal?.matchedPhrases ?? [];

  return (
    <section className="flex flex-col rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/25">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800/80 pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <MessageSquareText className="h-4 w-4 shrink-0 text-cyan-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Live Call Transcript
          </h2>
          {instantSignal?.triggered && (
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold animate-pulse ${
                instantSignal.severity === "CRITICAL"
                  ? "border-red-400/70 bg-red-500/25 text-red-100"
                  : "border-amber-400/70 bg-amber-500/25 text-amber-100"
              }`}
            >
              <Zap className="h-3 w-3 shrink-0" />
              Instant Signal Spotted
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {callerLabel && (
            <span className="rounded-md border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 text-slate-300">
              {callerLabel}
            </span>
          )}
          {isListening && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
              <Mic className="h-3 w-3 animate-pulse" />
              Mic Live
            </span>
          )}
          {isSimulating && (
            <span className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-cyan-300">
              Demo Feed
            </span>
          )}
        </div>
      </div>

      {micError && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{micError}</span>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className="soc-scrollbar mt-4 h-[420px] overflow-y-auto rounded-xl border border-slate-800/90 bg-[#070b14] p-4 lg:h-[460px]"
      >
        {!hasContent ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-800 bg-slate-900/70 text-slate-500">
              <Mic className="h-5 w-5" />
            </div>
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-medium text-slate-300">
                Ready to transcribe live call speech
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                Click <span className="text-emerald-300">Start Live Monitoring</span>{" "}
                and speak into your microphone—or launch a{" "}
                <span className="text-cyan-300">1-Click Demo Scenario</span>{" "}
                above to watch real-time detection.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 font-sans text-sm leading-relaxed text-slate-200">
            {chunks.map((chunk) => (
              <div
                key={chunk.id}
                className="flex gap-3 rounded-lg border border-slate-800/60 bg-slate-900/40 px-3 py-2.5"
              >
                <span className="mt-0.5 shrink-0 font-mono text-[11px] text-slate-500">
                  {chunk.timestamp}
                </span>
                <p className="flex-1 text-slate-100">
                  {renderHighlightedText(
                    chunk.text,
                    flaggedPhrases,
                    instantPhrases
                  )}
                </p>
              </div>
            ))}

            {interimTranscript.trim().length > 0 && (
              <div className="flex gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] text-emerald-400">
                  LIVE
                </span>
                <p className="flex-1 italic text-emerald-200/90">
                  {renderHighlightedText(
                    interimTranscript,
                    flaggedPhrases,
                    instantPhrases
                  )}
                  <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-emerald-400 align-middle" />
                </p>
              </div>
            )}

            <div className="h-px" />
          </div>
        )}
      </div>

      {flaggedPhrases.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-mono text-[11px] uppercase text-slate-400">
            Highlighted Triggers:
          </span>
          {flaggedPhrases.map((phrase, idx) => (
            <span
              key={`${phrase}-${idx}`}
              className="rounded-md border border-red-500/35 bg-red-500/10 px-2 py-0.5 font-mono text-[11px] text-red-200"
            >
              &ldquo;{phrase}&rdquo;
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
