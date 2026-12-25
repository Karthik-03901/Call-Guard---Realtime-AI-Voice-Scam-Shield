"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertBanner } from "@/components/AlertBanner";
import { ChakshuDraftModal } from "@/components/ChakshuDraftModal";
import { ControlBar } from "@/components/ControlBar";
import {
  CounterScriptCoach,
  type ScriptAudioState,
} from "@/components/CounterScriptCoach";
import { ExtractedIndicatorsCard } from "@/components/ExtractedIndicatorsCard";
import {
  FamilyGuardianCard,
  type GuardianDispatchEntry,
} from "@/components/FamilyGuardianCard";
import { Header } from "@/components/Header";
import { LiveTranscript } from "@/components/LiveTranscript";
import { RedFlagsPanel } from "@/components/RedFlagsPanel";
import { ThreatMeter } from "@/components/ThreatMeter";
import { VerificationHubCard } from "@/components/VerificationHubCard";
import { useScamAnalyzer } from "@/hooks/useScamAnalyzer";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  isSpeechSynthesisSupported,
  playAlertChime,
  prefetchCounterScripts,
  preloadSpeechVoices,
  speakUtterance,
  stopSpeechSynthesis,
  unlockAudioContext,
  type VoiceGender,
} from "@/lib/audioAlerts";
import type { DemoScenario } from "@/lib/demoScenarios";
import { downloadEvidenceReport } from "@/lib/exportEvidence";
import { extractIndicators } from "@/lib/extractIndicators";
import { runInstantPreFilter } from "@/lib/instantPreFilter";
import type { ThreatAnalysis } from "@/types/analysis";

interface HealthResponse {
  status: string;
  model: string;
  apiKeyConfigured: boolean;
}

function formatDispatchTime(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function Home() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [voiceGender, setVoiceGender] = useState<VoiceGender>("female");
  const [guardianArmed, setGuardianArmed] = useState(true);
  const [guardianLogs, setGuardianLogs] = useState<GuardianDispatchEntry[]>([]);
  const [scriptAudioState, setScriptAudioState] =
    useState<ScriptAudioState | null>(null);
  const [counterTtsNotice, setCounterTtsNotice] = useState<string | null>(null);
  const [isChakshuOpen, setIsChakshuOpen] = useState(false);
  const [activeScenario, setActiveScenario] = useState<DemoScenario | null>(
    null
  );

  const simTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simFallbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const simSessionIdRef = useRef(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const alertChimeFiredRef = useRef(false);
  const audioEnabledRef = useRef(true);
  const voiceGenderRef = useRef<VoiceGender>("female");
  const guardianArmedRef = useRef(true);
  const guardianAutoDispatchedRef = useRef(false);

  useEffect(() => {
    audioEnabledRef.current = isAudioEnabled;
  }, [isAudioEnabled]);

  useEffect(() => {
    voiceGenderRef.current = voiceGender;
  }, [voiceGender]);

  useEffect(() => {
    guardianArmedRef.current = guardianArmed;
  }, [guardianArmed]);

  const {
    isSupported,
    isListening,
    chunks,
    interimTranscript,
    fullTranscript,
    lang,
    error: micError,
    setLang,
    startListening,
    stopListening,
    resetTranscript,
    appendChunk,
  } = useSpeechRecognition({ lang: "en-IN" });

  const instantSignal = useMemo(
    () => runInstantPreFilter(fullTranscript),
    [fullTranscript]
  );

  const handleAnalysisResult = useCallback((nextAnalysis: ThreatAnalysis) => {
    setCounterTtsNotice(null);
    setScriptAudioState(null);
    if (
      guardianArmedRef.current &&
      nextAnalysis.threatScore >= 75 &&
      !guardianAutoDispatchedRef.current
    ) {
      guardianAutoDispatchedRef.current = true;
      const now = new Date();
      setGuardianLogs((prev) => [
        {
          id: `auto-${now.getTime()}`,
          timestamp: formatDispatchTime(now),
          kind: "AUTO",
          message: `SMS & Push Alert Dispatched to Family Guardian — High-risk scam detected (${nextAnalysis.threatScore}%)`,
        },
        ...prev.slice(0, 4),
      ]);
    } else if (nextAnalysis.threatScore < 50) {
      guardianAutoDispatchedRef.current = false;
    }
  }, []);

  const {
    analysis,
    timeline,
    model,
    latencyMs,
    analyzedAt,
    isAnalyzing,
    error: analyzerError,
    analyzeNow,
    resetAnalysis,
  } = useScamAnalyzer({
    transcript: fullTranscript,
    scenarioTitle: activeScenario?.title,
    language: lang,
    isActive: isListening || isSimulating,
    instantSignalKey: instantSignal.signalKey,
    intervalMs: 4500,
    minCharacters: 20,
    onAnalysisResult: handleAnalysisResult,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/analyze")
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Pre-warm speechSynthesis voice list in Chromium browsers.
  useEffect(() => {
    return preloadSpeechVoices();
  }, []);

  // Warm server TTS cache for high-risk counter-scripts so Speak has ~0ms delay.
  useEffect(() => {
    if (!analysis || analysis.threatScore < 60 || analysis.counterScripts.length === 0) {
      return;
    }
    prefetchCounterScripts(analysis.counterScripts, voiceGender);
  }, [analysis, voiceGender]);

  // Play subtle alert chime once threat score crosses 70%.
  useEffect(() => {
    if (!analysis) return;

    if (analysis.threatScore >= 70 && !alertChimeFiredRef.current) {
      alertChimeFiredRef.current = true;
      if (audioEnabledRef.current) {
        playAlertChime();
      }
    } else if (analysis.threatScore < 50) {
      alertChimeFiredRef.current = false;
    }
  }, [analysis]);

  const stopSimulator = useCallback(() => {
    simSessionIdRef.current += 1;
    if (simTimeoutRef.current) {
      clearTimeout(simTimeoutRef.current);
      simTimeoutRef.current = null;
    }
    if (simFallbackTimeoutRef.current) {
      clearTimeout(simFallbackTimeoutRef.current);
      simFallbackTimeoutRef.current = null;
    }
    activeUtteranceRef.current = null;
    stopSpeechSynthesis();
    setIsSimulating(false);
  }, []);

  useEffect(() => {
    return () => {
      simSessionIdRef.current += 1;
      if (simTimeoutRef.current) clearTimeout(simTimeoutRef.current);
      if (simFallbackTimeoutRef.current) clearTimeout(simFallbackTimeoutRef.current);
      stopSpeechSynthesis();
    };
  }, []);

  const handleToggleAudio = useCallback(() => {
    setIsAudioEnabled((prev) => {
      const next = !prev;
      if (next) {
        unlockAudioContext();
      } else {
        stopSpeechSynthesis();
      }
      return next;
    });
  }, []);

  const handleStartMic = useCallback(() => {
    unlockAudioContext();
    stopSimulator();
    setActiveScenario(null);
    alertChimeFiredRef.current = false;
    guardianAutoDispatchedRef.current = false;
    setCounterTtsNotice(null);
    setScriptAudioState(null);
    startListening();
  }, [startListening, stopSimulator]);

  const handleStopMic = useCallback(() => {
    stopListening();
    if (fullTranscript.trim().length >= 20) {
      void analyzeNow(fullTranscript);
    }
  }, [analyzeNow, fullTranscript, stopListening]);

  const handleStartScenario = useCallback(
    (scenario: DemoScenario) => {
      unlockAudioContext();
      stopListening();
      stopSimulator();
      resetTranscript();
      resetAnalysis();
      setCounterTtsNotice(null);
      setScriptAudioState(null);

      alertChimeFiredRef.current = false;
      guardianAutoDispatchedRef.current = false;
      setGuardianLogs([]);
      setActiveScenario(scenario);
      setIsSimulating(true);

      const sessionId = ++simSessionIdRef.current;
      const accumulated: string[] = [];

      const playStep = (index: number) => {
        if (sessionId !== simSessionIdRef.current) return;

        if (index >= scenario.lines.length) {
          setIsSimulating(false);
          if (accumulated.length > 0) {
            void analyzeNow(accumulated.join(" "));
          }
          return;
        }

        const line = scenario.lines[index];
        accumulated.push(line);
        appendChunk(line, "caller");

        let advanced = false;
        const scheduleNext = (delayMs: number) => {
          if (advanced || sessionId !== simSessionIdRef.current) return;
          advanced = true;
          if (simFallbackTimeoutRef.current) {
            clearTimeout(simFallbackTimeoutRef.current);
            simFallbackTimeoutRef.current = null;
          }
          simTimeoutRef.current = setTimeout(() => {
            playStep(index + 1);
          }, delayMs);
        };

        if (audioEnabledRef.current && isSpeechSynthesisSupported()) {
          const fallbackDelay = Math.max(4500, line.length * 95);
          simFallbackTimeoutRef.current = setTimeout(() => {
            scheduleNext(200);
          }, fallbackDelay);

          activeUtteranceRef.current = speakUtterance({
            text: line,
            tone: scenario.expectedOutcome === "SAFE" ? "friendly" : "scammer",
            gender: voiceGenderRef.current,
            onEnd: () => scheduleNext(450),
          });
        } else {
          scheduleNext(2200);
        }
      };

      playStep(0);
    },
    [
      analyzeNow,
      appendChunk,
      resetAnalysis,
      resetTranscript,
      stopListening,
      stopSimulator,
    ]
  );

  const handleSpeakWarning = useCallback(() => {
    if (!analysis) return;
    unlockAudioContext();
    playAlertChime();
    stopSpeechSynthesis();
    activeUtteranceRef.current = speakUtterance({
      text: `Warning! ${analysis.threatScore} percent scam risk detected. ${analysis.recommendedAction}`,
      tone: "warning",
      gender: voiceGender,
    });
  }, [analysis, voiceGender]);

  const handleChangeVoiceGender = useCallback(
    (nextGender: VoiceGender) => {
      unlockAudioContext();
      setVoiceGender(nextGender);
      if (scriptAudioState !== null) {
        stopSpeechSynthesis();
        setScriptAudioState(null);
      }
    },
    [scriptAudioState]
  );

  const handleSpeakCounterScript = useCallback(
    (script: string, index: number) => {
      unlockAudioContext();
      if (scriptAudioState?.index === index) {
        stopSpeechSynthesis();
        setScriptAudioState(null);
        return;
      }

      stopSpeechSynthesis();
      setCounterTtsNotice(null);
      setScriptAudioState({ index, status: "loading" });

      activeUtteranceRef.current = speakUtterance({
        text: script,
        tone: "warning",
        gender: voiceGender,
        onStart: () => {
          setCounterTtsNotice(null);
          setScriptAudioState({ index, status: "speaking" });
        },
        onEnd: () => {
          setScriptAudioState((current) =>
            current?.index === index ? null : current
          );
        },
        onUnavailable: (message) => {
          setCounterTtsNotice(message);
          setScriptAudioState((current) =>
            current?.index === index ? null : current
          );
        },
      });
    },
    [scriptAudioState, voiceGender]
  );

  const handleReset = useCallback(() => {
    stopListening();
    stopSimulator();
    setActiveScenario(null);
    alertChimeFiredRef.current = false;
    guardianAutoDispatchedRef.current = false;
    setGuardianArmed(true);
    setGuardianLogs([]);
    setCounterTtsNotice(null);
    setScriptAudioState(null);
    setIsChakshuOpen(false);
    resetTranscript();
    resetAnalysis();
  }, [resetAnalysis, resetTranscript, stopListening, stopSimulator]);

  const handleToggleGuardian = useCallback(() => {
    setGuardianArmed((prev) => !prev);
  }, []);

  const handleResendGuardianAlert = useCallback(() => {
    const now = new Date();
    const scoreNote =
      analysis && analysis.threatScore >= 75
        ? `High-risk scam detected (${analysis.threatScore}%)`
        : analysis
          ? `Manual guardian alert (${analysis.threatScore}% risk)`
          : "Manual guardian verification test";
    setGuardianLogs((prev) => [
      {
        id: `manual-${now.getTime()}`,
        timestamp: formatDispatchTime(now),
        kind: "MANUAL",
        message: `SMS & Push Alert Dispatched to Family Guardian — ${scoreNote}`,
      },
      ...prev.slice(0, 4),
    ]);
  }, [analysis]);

  const mode = isListening ? "mic" : isSimulating ? "simulator" : "idle";
  const callerLabel =
    activeScenario?.callerLabel ??
    (isListening ? "Live Microphone Input" : undefined);

  const indicators = useMemo(() => {
    const lines = chunks.map((chunk) => chunk.text);
    if (interimTranscript.trim()) {
      lines.push(interimTranscript.trim());
    }
    return extractIndicators(lines, activeScenario?.callerLabel);
  }, [activeScenario?.callerLabel, chunks, interimTranscript]);

  const handleExportReport = useCallback(() => {
    if (fullTranscript.trim().length === 0) return;
    downloadEvidenceReport({
      chunks,
      interimTranscript,
      analysis,
      lang,
      mode,
      callerLabel,
      scenarioTitle: activeScenario?.title,
      analyzedAt,
    });
  }, [
    activeScenario?.title,
    analysis,
    analyzedAt,
    callerLabel,
    chunks,
    fullTranscript,
    interimTranscript,
    lang,
    mode,
  ]);
  const chimeTriggered = Boolean(
    analysis && analysis.threatScore >= 70 && isAudioEnabled
  );

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <main className="mx-auto flex max-w-7xl flex-col gap-5">
        <Header
          mode={mode}
          modelName={health?.model ?? "gemini-3.5-flash-lite"}
          apiKeyConfigured={health ? health.apiKeyConfigured : null}
        />

        <AlertBanner
          analysis={analysis}
          chimeTriggered={chimeTriggered}
          onSpeakWarning={handleSpeakWarning}
        />

        <ControlBar
          isListening={isListening}
          isSimulating={isSimulating}
          isAnalyzing={isAnalyzing}
          isMicSupported={isSupported}
          isAudioEnabled={isAudioEnabled}
          voiceGender={voiceGender}
          hasTranscript={fullTranscript.length > 0}
          lang={lang}
          activeScenarioId={activeScenario?.id ?? null}
          onChangeLang={setLang}
          onToggleAudio={handleToggleAudio}
          onChangeVoiceGender={handleChangeVoiceGender}
          onStartMic={handleStartMic}
          onStopMic={handleStopMic}
          onStartScenario={handleStartScenario}
          onStopScenario={stopSimulator}
          onAnalyzeNow={() => void analyzeNow()}
          onExportReport={handleExportReport}
          onOpenChakshuDraft={() => setIsChakshuOpen(true)}
          onReset={handleReset}
        />

        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <LiveTranscript
              chunks={chunks}
              interimTranscript={interimTranscript}
              flaggedPhrases={analysis?.flaggedPhrases ?? []}
              instantSignal={instantSignal}
              isListening={isListening}
              isSimulating={isSimulating}
              callerLabel={callerLabel}
              micError={micError}
            />
            <FamilyGuardianCard
              isArmed={guardianArmed}
              threatScore={analysis?.threatScore ?? null}
              dispatchLogs={guardianLogs}
              onToggleArmed={handleToggleGuardian}
              onResendAlert={handleResendGuardianAlert}
            />
            <ExtractedIndicatorsCard indicators={indicators} />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <ThreatMeter
              analysis={analysis}
              timeline={timeline}
              instantSignal={instantSignal}
              isAnalyzing={isAnalyzing}
              model={model}
              latencyMs={latencyMs}
              error={analyzerError}
            />
            <CounterScriptCoach
              analysis={analysis}
              scriptAudioState={scriptAudioState}
              ttsNotice={counterTtsNotice}
              onSpeakScript={handleSpeakCounterScript}
            />
            <RedFlagsPanel
              redFlags={analysis?.redFlags ?? []}
              hasAnalysis={analysis !== null}
            />
            <VerificationHubCard />
          </div>
        </div>
      </main>

      {isChakshuOpen && (
        <ChakshuDraftModal
          isOpen={isChakshuOpen}
          callerLabel={callerLabel}
          analysis={analysis}
          indicators={indicators}
          onClose={() => setIsChakshuOpen(false)}
        />
      )}
    </div>
  );
}
