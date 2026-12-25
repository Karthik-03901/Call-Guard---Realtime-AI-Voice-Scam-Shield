"use client";

import {
  FileDown,
  FileText,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AudioWaveform } from "@/components/AudioWaveform";
import type { VoiceGender } from "@/lib/audioAlerts";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demoScenarios";

interface ControlBarProps {
  isListening: boolean;
  isSimulating: boolean;
  isAnalyzing: boolean;
  isMicSupported: boolean;
  isAudioEnabled: boolean;
  voiceGender: VoiceGender;
  hasTranscript: boolean;
  lang: string;
  activeScenarioId: string | null;
  onChangeLang: (lang: string) => void;
  onToggleAudio: () => void;
  onChangeVoiceGender: (gender: VoiceGender) => void;
  onStartMic: () => void;
  onStopMic: () => void;
  onStartScenario: (scenario: DemoScenario) => void;
  onStopScenario: () => void;
  onAnalyzeNow: () => void;
  onExportReport: () => void;
  onOpenChakshuDraft: () => void;
  onReset: () => void;
}

const LANG_OPTIONS = [
  { value: "en-IN", label: "en-IN (India)" },
  { value: "ta-IN", label: "ta-IN (Tamil / Tanglish)" },
  { value: "en-US", label: "en-US (US)" },
  { value: "hi-IN", label: "hi-IN (Hindi)" },
];

export function ControlBar({
  isListening,
  isSimulating,
  isAnalyzing,
  isMicSupported,
  isAudioEnabled,
  voiceGender,
  hasTranscript,
  lang,
  activeScenarioId,
  onChangeLang,
  onToggleAudio,
  onChangeVoiceGender,
  onStartMic,
  onStopMic,
  onStartScenario,
  onStopScenario,
  onAnalyzeNow,
  onExportReport,
  onOpenChakshuDraft,
  onReset,
}: ControlBarProps) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-[#0d1422]/90 p-4 sm:p-5 shadow-lg shadow-black/25">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {isListening ? (
            <button
              type="button"
              onClick={onStopMic}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-red-500/60 bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-100 shadow-lg shadow-red-950/40 transition hover:bg-red-500/30"
            >
              <MicOff className="h-4 w-4 text-red-300" />
              Stop Monitoring
            </button>
          ) : (
            <button
              type="button"
              disabled={!isMicSupported}
              onClick={onStartMic}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-950/40 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic className="h-4 w-4" />
              Start Live Monitoring
            </button>
          )}

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#070b14] px-3 py-1">
            <AudioWaveform
              active={isListening || isSimulating}
              variant={isSimulating ? "simulator" : "mic"}
            />
            <span className="whitespace-nowrap font-mono text-xs text-slate-300">
              {isListening
                ? "Streaming mic..."
                : isSimulating
                  ? isAudioEnabled
                    ? "Caller TTS..."
                    : "Streaming..."
                  : "Mic idle"}
            </span>
          </div>

          <select
            id="speech-language-select"
            name="speechLanguage"
            aria-label="Speech recognition language"
            value={lang}
            disabled={isListening}
            onChange={(event) => onChangeLang(event.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-slate-200 outline-none transition focus:border-cyan-500/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {LANG_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={isAudioEnabled}
            title="Toggle Simulator TTS Voice and 70% Alert Chime"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isAudioEnabled
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                : "border-slate-700/80 bg-slate-900/70 text-slate-400 hover:border-slate-500 hover:text-slate-200"
            }`}
          >
            {isAudioEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
            {isAudioEnabled ? "Audio: ON" : "Muted"}
          </button>

          <div
            role="group"
            aria-label="TTS voice gender"
            title="Switch between Female and Male spoken voice"
            className="inline-flex items-center rounded-xl border border-slate-700/80 bg-[#070b14] p-0.5 font-mono text-xs"
          >
            <button
              type="button"
              onClick={() => onChangeVoiceGender("female")}
              aria-pressed={voiceGender === "female"}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 transition ${
                voiceGender === "female"
                  ? "bg-cyan-500/20 font-semibold text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Female
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceGender("male")}
              aria-pressed={voiceGender === "male"}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 transition ${
                voiceGender === "male"
                  ? "bg-cyan-500/20 font-semibold text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Male
            </button>
          </div>

          <button
            type="button"
            disabled={!hasTranscript || isAnalyzing}
            onClick={onAnalyzeNow}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isAnalyzing ? "Analyzing..." : "Analyze Now"}
          </button>

          <button
            type="button"
            disabled={!hasTranscript}
            onClick={onExportReport}
            title="Download timestamped 1930 Cybercrime evidence report (.txt)"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileDown className="h-3.5 w-3.5" />
            Export 1930 Report
          </button>

          <button
            type="button"
            disabled={!hasTranscript}
            onClick={onOpenChakshuDraft}
            title="Generate Chakshu-ready suspected fraud draft (no money lost)"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileText className="h-3.5 w-3.5" />
            Chakshu Draft
          </button>

          <button
            type="button"
            disabled={!hasTranscript && !isListening && !isSimulating}
            onClick={onReset}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-800/80 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
          1-Click Demo Simulator (With Live Voice TTS)
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {DEMO_SCENARIOS.map((scenario) => {
            const isCurrent = isSimulating && activeScenarioId === scenario.id;
            const isSafe = scenario.expectedOutcome === "SAFE";

            return isCurrent ? (
              <button
                key={scenario.id}
                type="button"
                onClick={onStopScenario}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/25"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop {scenario.label}
              </button>
            ) : (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onStartScenario(scenario)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isSafe
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-500/20"
                    : "border-slate-700/90 bg-slate-900/80 text-slate-200 hover:border-cyan-500/50 hover:text-white"
                }`}
              >
                <Play className="h-3 w-3" />
                {scenario.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
