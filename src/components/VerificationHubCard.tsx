"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";

const OFFICIAL_PORTALS = [
  {
    label: "Verify Notice (CBI / ABHAY)",
    href: "https://www.cbi.gov.in",
    style:
      "border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:border-cyan-400/70 hover:bg-cyan-500/20",
  },
  {
    label: "Report Suspected Call (Chakshu)",
    href: "https://sancharsaathi.gov.in/sfc/",
    style:
      "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/65 hover:bg-emerald-500/20",
  },
  {
    label: "Report Financial Fraud (1930)",
    href: "https://cybercrime.gov.in",
    style:
      "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:border-amber-400/70 hover:bg-amber-500/20",
  },
];

export function VerificationHubCard() {
  return (
    <section
      aria-label="Official Verification Hub"
      className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-5 shadow-lg shadow-black/25"
    >
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-cyan-400" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-100">
          Received a Notice / Arrest Warrant?
        </h2>
      </div>

      <p className="text-xs leading-relaxed text-slate-300">
        Real agencies do not conduct digital arrest calls or demand
        OTP/transfers. Verify suspicious PDF or WhatsApp notices on the
        official CBI portal (ABHAY notice verification) before responding.
      </p>

      <div className="flex flex-wrap gap-2 pt-0.5">
        {OFFICIAL_PORTALS.map((portal) => (
          <a
            key={portal.label}
            href={portal.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[11px] font-semibold transition ${portal.style}`}
          >
            <span>{portal.label}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        ))}
      </div>
    </section>
  );
}
