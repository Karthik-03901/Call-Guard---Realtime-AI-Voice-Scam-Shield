import { NextResponse } from "next/server";
import {
  analyzeTranscript,
  GEMINI_MODEL,
  GeminiConfigError,
  isGeminiConfigured,
} from "@/lib/gemini";
import type { AnalyzeRequest, AnalyzeResponse } from "@/types/analysis";

export const runtime = "nodejs";

const MAX_TRANSCRIPT_LENGTH = 16_000;

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "CallGuard Live Analysis Engine",
    model: GEMINI_MODEL,
    apiKeyConfigured: isGeminiConfigured(),
  });
}

export async function POST(request: Request) {
  let body: Partial<AnalyzeRequest>;
  try {
    body = (await request.json()) as Partial<AnalyzeRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  if (!transcript) {
    return NextResponse.json(
      { error: "Field 'transcript' must be a non-empty string." },
      { status: 400 }
    );
  }

  if (transcript.length > MAX_TRANSCRIPT_LENGTH) {
    return NextResponse.json(
      {
        error: `Transcript exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters.`,
      },
      { status: 400 }
    );
  }

  const scenarioTitle =
    typeof body.scenarioTitle === "string" && body.scenarioTitle.trim().length > 0
      ? body.scenarioTitle.trim().slice(0, 120)
      : undefined;

  const language =
    typeof body.language === "string" && body.language.trim().length > 0
      ? body.language.trim().slice(0, 32)
      : "en-IN";

  const startedAt = Date.now();

  try {
    const analysis = await analyzeTranscript(transcript, scenarioTitle, language);
    const payload: AnalyzeResponse = {
      analysis,
      model: GEMINI_MODEL,
      latencyMs: Date.now() - startedAt,
      analyzedAt: new Date().toISOString(),
    };
    return NextResponse.json(payload);
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "GEMINI_API_KEY_MISSING",
        },
        { status: 503 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to analyze transcript.";
    console.error("[/api/analyze] Analysis error:", message);

    return NextResponse.json(
      {
        error: "Unable to complete behavioral threat analysis.",
        code: "ANALYSIS_FAILED",
      },
      { status: 502 }
    );
  }
}
