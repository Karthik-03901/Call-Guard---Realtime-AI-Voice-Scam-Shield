"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  RotateCcw,
  X,
} from "lucide-react";
import {
  buildChakshuDraft,
  sanitizeChakshuText,
} from "@/lib/chakshuDraft";
import type { ExtractedIndicators } from "@/lib/extractIndicators";
import type { ThreatAnalysis } from "@/types/analysis";

interface ChakshuDraftModalProps {
  isOpen: boolean;
  callerLabel?: string;
  analysis: ThreatAnalysis | null;
  indicators: ExtractedIndicators;
  onClose: () => void;
}

export function ChakshuDraftModal({
  isOpen,
  callerLabel,
  analysis,
  indicators,
  onClose,
}: ChakshuDraftModalProps) {
  const generated = buildChakshuDraft({
    callerLabel,
    analysis,
    indicators,
  });

  const [editedText, setEditedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) {
    return null;
  }

  const activeText = editedText ?? generated.summaryText;
  const charCount = activeText.length;
  const isLengthValid =
    charCount >= generated.minChars && charCount <= generated.maxChars;

  async function handleCopy() {
    const cleanToCopy = sanitizeChakshuText(activeText).slice(
      0,
      generated.maxChars
    );
    try {
      await navigator.clipboard.writeText(cleanToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chakshu-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0d1422] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-cyan-400" />
            <div>
              <h2
                id="chakshu-modal-title"
                className="text-base font-semibold text-white"
              >
                Chakshu-Ready Incident Draft
              </h2>
              <p className="text-xs text-slate-400">
                Pre-formatted plain English summary for Sanchar Saathi Chakshu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chakshu draft modal"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#070b14] px-3.5 py-2.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Suggested Category
          </span>
          <span className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-cyan-200">
            {generated.category}
          </span>
        </div>

        <div className="mt-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="chakshu-draft-textarea"
              className="font-mono text-[11px] uppercase tracking-wider text-slate-400"
            >
              Sanitized Summary (A-Z, 0-9, space, . , -)
            </label>
            <span
              className={`font-mono text-xs font-semibold ${
                isLengthValid ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {charCount} / {generated.maxChars} chars
            </span>
          </div>

          <textarea
            id="chakshu-draft-textarea"
            name="chakshuDraft"
            rows={5}
            maxLength={generated.maxChars}
            value={activeText}
            onChange={(event) =>
              setEditedText(
                event.target.value.replace(/[^A-Za-z0-9 .,-]/g, " ")
              )
            }
            className="w-full rounded-xl border border-slate-700/80 bg-[#070b14] p-3.5 font-mono text-xs leading-relaxed text-slate-100 outline-none transition focus:border-cyan-500/60"
          />
        </div>

        <p className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100">
          No money lost yet? Report on Sanchar Saathi Chakshu. Money already
          lost? Call 1930 or report at cybercrime.gov.in.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                copied
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Chakshu Draft
                </>
              )}
            </button>

            {editedText !== null && (
              <button
                type="button"
                onClick={() => setEditedText(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 font-mono text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <span>Open Sanchar Saathi Chakshu</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
