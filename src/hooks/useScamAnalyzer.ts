"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AnalyzeResponse,
  ThreatAnalysis,
  ThreatTimelinePoint,
} from "@/types/analysis";

function formatElapsedTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface UseScamAnalyzerOptions {
  transcript: string;
  scenarioTitle?: string;
  language?: string;
  isActive: boolean;
  instantSignalKey?: string;
  intervalMs?: number;
  minCharacters?: number;
  onAnalysisResult?: (analysis: ThreatAnalysis) => void;
}

export interface UseScamAnalyzerResult {
  analysis: ThreatAnalysis | null;
  timeline: ThreatTimelinePoint[];
  model: string | null;
  latencyMs: number | null;
  analyzedAt: string | null;
  isAnalyzing: boolean;
  error: string | null;
  analyzeNow: (overrideTranscript?: string) => Promise<void>;
  resetAnalysis: () => void;
}

export function useScamAnalyzer({
  transcript,
  scenarioTitle,
  language = "en-IN",
  isActive,
  instantSignalKey = "",
  intervalMs = 4500,
  minCharacters = 20,
  onAnalysisResult,
}: UseScamAnalyzerOptions): UseScamAnalyzerResult {
  const [analysis, setAnalysis] = useState<ThreatAnalysis | null>(null);
  const [timeline, setTimeline] = useState<ThreatTimelinePoint[]>([]);
  const [model, setModel] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latestTranscriptRef = useRef(transcript);
  const lastAnalyzedTextRef = useRef("");
  const lastTriggeredSignalKeyRef = useRef("");
  const sessionStartMsRef = useRef<number | null>(null);
  const onAnalysisResultRef = useRef(onAnalysisResult);
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onAnalysisResultRef.current = onAnalysisResult;
  }, [onAnalysisResult]);

  useEffect(() => {
    if (isActive && sessionStartMsRef.current === null) {
      sessionStartMsRef.current = Date.now();
    }
  }, [isActive]);

  useEffect(() => {
    latestTranscriptRef.current = transcript;
  }, [transcript]);

  const runAnalysis = useCallback(
    async (textToAnalyze: string, force = false) => {
      const cleaned = textToAnalyze.trim();
      if (cleaned.length < minCharacters) return;
      if (!force && cleaned === lastAnalyzedTextRef.current) return;
      if (inFlightRef.current && !force) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const seq = ++requestSeqRef.current;
      inFlightRef.current = true;
      setIsAnalyzing(true);
      setError(null);

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: cleaned,
            scenarioTitle,
            language,
          }),
          signal: controller.signal,
        });

        const payload = (await response.json()) as AnalyzeResponse & {
          error?: string;
        };

        if (seq !== requestSeqRef.current) return;

        if (!response.ok) {
          setError(payload.error ?? "Unable to analyze transcript.");
          return;
        }

        if (sessionStartMsRef.current === null) {
          sessionStartMsRef.current = Date.now();
        }
        const elapsedSeconds = Math.max(
          1,
          Math.round((Date.now() - sessionStartMsRef.current) / 1000)
        );
        const point: ThreatTimelinePoint = {
          elapsedLabel: formatElapsedTime(elapsedSeconds),
          elapsedSeconds,
          score: payload.analysis.threatScore,
          riskLevel: payload.analysis.riskLevel,
        };

        lastAnalyzedTextRef.current = cleaned;
        setAnalysis(payload.analysis);
        setTimeline((prev) => [...prev.slice(-23), point]);
        setModel(payload.model);
        setLatencyMs(payload.latencyMs);
        setAnalyzedAt(payload.analyzedAt);
        onAnalysisResultRef.current?.(payload.analysis);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (seq === requestSeqRef.current) {
          setError("Network error while reaching /api/analyze.");
        }
      } finally {
        if (seq === requestSeqRef.current) {
          inFlightRef.current = false;
          setIsAnalyzing(false);
        }
      }
    },
    [language, minCharacters, scenarioTitle]
  );

  // Periodic live scan while mic monitoring or simulator playback is active.
  useEffect(() => {
    if (!isActive) return;

    const timer = setInterval(() => {
      const cleaned = latestTranscriptRef.current.trim();
      if (
        cleaned.length >= minCharacters &&
        cleaned !== lastAnalyzedTextRef.current
      ) {
        void runAnalysis(cleaned);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs, isActive, minCharacters, runAnalysis]);

  // Also trigger initial scan quickly once enough speech accumulates.
  useEffect(() => {
    if (!isActive) return;
    const cleaned = transcript.trim();
    if (
      cleaned.length >= minCharacters &&
      lastAnalyzedTextRef.current === "" &&
      !inFlightRef.current
    ) {
      void runAnalysis(cleaned);
    }
  }, [isActive, minCharacters, runAnalysis, transcript]);

  // Accelerate background Gemini scan whenever a new 0ms keyword signal appears.
  useEffect(() => {
    if (!isActive || !instantSignalKey) return;
    if (instantSignalKey === lastTriggeredSignalKeyRef.current) return;

    const timer = setTimeout(() => {
      const cleaned = latestTranscriptRef.current.trim();
      if (
        cleaned.length >= minCharacters &&
        cleaned !== lastAnalyzedTextRef.current &&
        !inFlightRef.current
      ) {
        lastTriggeredSignalKeyRef.current = instantSignalKey;
        void runAnalysis(cleaned);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [instantSignalKey, isActive, minCharacters, runAnalysis]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const analyzeNow = useCallback(
    async (overrideTranscript?: string) => {
      await runAnalysis(overrideTranscript ?? transcript, true);
    },
    [runAnalysis, transcript]
  );

  const resetAnalysis = useCallback(() => {
    abortRef.current?.abort();
    inFlightRef.current = false;
    lastAnalyzedTextRef.current = "";
    lastTriggeredSignalKeyRef.current = "";
    sessionStartMsRef.current = null;
    requestSeqRef.current += 1;
    setAnalysis(null);
    setTimeline([]);
    setModel(null);
    setLatencyMs(null);
    setAnalyzedAt(null);
    setIsAnalyzing(false);
    setError(null);
  }, []);

  return {
    analysis,
    timeline,
    model,
    latencyMs,
    analyzedAt,
    isAnalyzing,
    error,
    analyzeNow,
    resetAnalysis,
  };
}
