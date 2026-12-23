import type {
  EscalationStage,
  ThreatAnalysis,
  TranscriptChunk,
} from "@/types/analysis";

export interface EvidenceExportPayload {
  chunks: TranscriptChunk[];
  interimTranscript: string;
  analysis: ThreatAnalysis | null;
  lang: string;
  mode: "idle" | "mic" | "simulator";
  callerLabel?: string;
  scenarioTitle?: string;
  analyzedAt: string | null;
}

const STAGE_LABELS: Record<EscalationStage, string> = {
  NONE: "NONE (No Scam Progression)",
  HOOK: "STAGE 1 - HOOK (Fake Identity / Authority)",
  URGENCY_FEAR: "STAGE 2 - URGENCY & FEAR",
  ISOLATION: "STAGE 3 - ISOLATION / DIGITAL ARREST",
  EXTRACTION: "STAGE 4 - FINANCIAL / OTP TRAP",
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function buildEvidenceFilename(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `CallGuard_1930_Evidence_${year}${month}${day}_${hours}${minutes}.txt`;
}

export function buildEvidenceReportText({
  chunks,
  interimTranscript,
  analysis,
  lang,
  mode,
  callerLabel,
  scenarioTitle,
  analyzedAt,
}: EvidenceExportPayload): string {
  const exportedAt = new Date();
  const lines: string[] = [];

  lines.push("======================================================================");
  lines.push("CALLGUARD LIVE - 1930 CYBERCRIME EVIDENCE REPORT");
  lines.push("======================================================================");
  lines.push(`Report Generated : ${exportedAt.toLocaleString()} (${exportedAt.toISOString()})`);
  lines.push(`Speech Language  : ${lang}`);
  lines.push(
    `Capture Mode     : ${
      mode === "simulator"
        ? "Demo Simulator"
        : mode === "mic"
          ? "Live Microphone"
          : "Recorded Session"
    }`
  );
  if (callerLabel) {
    lines.push(`Caller / Source  : ${callerLabel}`);
  }
  if (scenarioTitle) {
    lines.push(`Call Context     : ${scenarioTitle}`);
  }
  lines.push(
    `Final Risk Score : ${
      analysis ? `${analysis.threatScore}%` : "Pending Analysis"
    }`
  );
  lines.push(`Risk Level       : ${analysis ? analysis.riskLevel : "PENDING"}`);
  lines.push(
    `Escalation Stage : ${
      analysis ? STAGE_LABELS[analysis.escalationStage] : "PENDING"
    }`
  );
  if (analyzedAt) {
    lines.push(`Last Scored At   : ${analyzedAt}`);
  }

  lines.push("");
  lines.push("----------------------------------------------------------------------");
  lines.push("AI BEHAVIORAL ASSESSMENT & RECOMMENDED ACTION");
  lines.push("----------------------------------------------------------------------");
  if (analysis) {
    lines.push(`Assessment : ${analysis.summary}`);
    lines.push(`Action     : ${analysis.recommendedAction}`);
  } else {
    lines.push("Assessment : Transcript exported before AI analysis completed.");
  }

  lines.push("");
  lines.push("----------------------------------------------------------------------");
  lines.push("DETECTED MANIPULATION TACTICS");
  lines.push("----------------------------------------------------------------------");
  if (analysis && analysis.redFlags.length > 0) {
    analysis.redFlags.forEach((flag, index) => {
      lines.push(
        `${index + 1}. [${flag.severity}] ${flag.category} - ${flag.evidence}`
      );
    });
  } else {
    lines.push("None detected.");
  }

  lines.push("");
  lines.push("----------------------------------------------------------------------");
  lines.push("FLAGGED PHRASES");
  lines.push("----------------------------------------------------------------------");
  if (analysis && analysis.flaggedPhrases.length > 0) {
    analysis.flaggedPhrases.forEach((phrase, index) => {
      lines.push(`${index + 1}. "${phrase}"`);
    });
  } else {
    lines.push("None flagged.");
  }

  lines.push("");
  lines.push("----------------------------------------------------------------------");
  lines.push("FULL TIMESTAMPED CALL TRANSCRIPT");
  lines.push("----------------------------------------------------------------------");

  const flaggedLower = (analysis?.flaggedPhrases ?? [])
    .map((phrase) => phrase.trim())
    .filter(Boolean);

  if (chunks.length === 0 && !interimTranscript.trim()) {
    lines.push("(No transcript captured)");
  } else {
    chunks.forEach((chunk) => {
      const matched = flaggedLower.filter((phrase) =>
        chunk.text.toLowerCase().includes(phrase.toLowerCase())
      );
      lines.push(`[${chunk.timestamp}] ${chunk.text}`);
      if (matched.length > 0) {
        lines.push(
          `   -> Flagged phrases: ${matched.map((p) => `"${p}"`).join(", ")}`
        );
      }
    });

    if (interimTranscript.trim()) {
      lines.push(`[LIVE] ${interimTranscript.trim()}`);
    }
  }

  lines.push("");
  lines.push("======================================================================");
  lines.push(
    "INCIDENT REPORTING REFERENCE (INDIA): Call 1930 (National Cybercrime"
  );
  lines.push(
    "Helpline) or file an online complaint at https://cybercrime.gov.in"
  );
  lines.push("======================================================================");
  lines.push("");

  return lines.join("\n");
}

export function downloadEvidenceReport(payload: EvidenceExportPayload): string {
  const filename = buildEvidenceFilename(new Date());
  const content = buildEvidenceReportText(payload);

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
