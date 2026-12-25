"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Fingerprint,
  Globe,
  Laptop,
  Phone,
  QrCode,
} from "lucide-react";
import type {
  ExtractedIndicators,
  IndicatorType,
} from "@/lib/extractIndicators";

interface ExtractedIndicatorsCardProps {
  indicators: ExtractedIndicators;
}

const TYPE_META: Record<
  IndicatorType,
  {
    icon: typeof Phone;
    badgeClass: string;
  }
> = {
  Phone: {
    icon: Phone,
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  },
  "UPI ID": {
    icon: QrCode,
    badgeClass: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  },
  URL: {
    icon: Globe,
    badgeClass: "border-red-500/45 bg-red-500/10 text-red-200",
  },
  "Remote App": {
    icon: Laptop,
    badgeClass: "border-purple-500/45 bg-purple-500/10 text-purple-200",
  },
};

export function ExtractedIndicatorsCard({
  indicators,
}: ExtractedIndicatorsCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyValue(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  }

  function handleCopyAll() {
    if (indicators.all.length === 0) return;
    const formatted = indicators.all
      .map((item) => `${item.type}: ${item.value}`)
      .join("\n");
    void copyValue("__ALL__", formatted);
  }

  return (
    <section
      aria-label="Extracted Indicators"
      className="flex flex-col gap-3.5 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Fingerprint className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Extracted Indicators
          </h2>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-300">
            {indicators.totalCount}
          </span>
        </div>

        {indicators.totalCount > 0 && (
          <button
            type="button"
            onClick={handleCopyAll}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
              copiedKey === "__ALL__"
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50 hover:text-white"
            }`}
          >
            {copiedKey === "__ALL__" ? (
              <>
                <Check className="h-3 w-3" />
                Copied All
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy All
              </>
            )}
          </button>
        )}
      </div>

      {indicators.totalCount === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#070b14]/70 px-3.5 py-3 text-xs text-slate-400">
          No phone numbers, UPI IDs, links, or remote-access apps mentioned yet.
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {indicators.all.map((item) => {
            const key = `${item.type}:${item.value}`;
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            const isCopied = copiedKey === key;

            return (
              <div
                key={key}
                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 font-mono text-xs ${meta.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                <span className="text-[10px] uppercase opacity-75">
                  {item.type}
                </span>
                <span className="font-semibold text-white break-all">
                  {item.value}
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue(key, item.value)}
                  title={`Copy ${item.type}`}
                  aria-label={`Copy ${item.value}`}
                  className="ml-0.5 rounded-md border border-white/10 bg-black/25 p-1 text-slate-200 transition hover:bg-black/45 hover:text-white"
                >
                  {isCopied ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
