"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptChunk } from "@/types/analysis";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow mic access in your browser or use the 1-Click Demo Simulator.";
    case "audio-capture":
      return "No microphone was detected. Check your audio input device or use the 1-Click Demo Simulator.";
    case "network":
      return "Browser speech recognition network error. Check your internet connection and try again.";
    case "no-speech":
      return "No speech detected yet—keep speaking closer to the microphone.";
    default:
      return `Speech recognition error (${errorCode}).`;
  }
}

export interface UseSpeechRecognitionOptions {
  lang?: string;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  chunks: TranscriptChunk[];
  interimTranscript: string;
  fullTranscript: string;
  lang: string;
  error: string | null;
  setLang: (nextLang: string) => void;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
  appendChunk: (text: string, speaker?: TranscriptChunk["speaker"]) => void;
}

export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions = {}
): UseSpeechRecognitionResult {
  const [lang, setLang] = useState(options.lang ?? "en-IN");
  const [isSupported, setIsSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [chunks, setChunks] = useState<TranscriptChunk[]>([]);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const chunkCounterRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsSupported(getSpeechRecognitionConstructor() !== null);
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const cleanupRecognition = useCallback(
    (abortSession: boolean) => {
      clearRestartTimer();
      const instance = recognitionRef.current;
      if (!instance) return;

      instance.onstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;

      try {
        if (abortSession) {
          instance.abort();
        } else {
          instance.stop();
        }
      } catch {
        // Ignore stop/abort errors when already stopped.
      }
      recognitionRef.current = null;
    },
    [clearRestartTimer]
  );

  const createAndStartSession = useCallback(
    (recognitionLang: string) => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        setIsSupported(false);
        setIsListening(false);
        shouldListenRef.current = false;
        setError(
          "Web Speech API is not supported in this browser. Use Google Chrome or Microsoft Edge, or run the 1-Click Demo Simulator."
        );
        return;
      }

      cleanupRecognition(true);

      const recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = recognitionLang;

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let nextInterim = "";
        const newlyFinalized: string[] = [];

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (!text.trim()) continue;

          if (result.isFinal) {
            newlyFinalized.push(text.trim());
          } else {
            nextInterim += text;
          }
        }

        if (newlyFinalized.length > 0) {
          const now = formatTimestamp(new Date());
          setChunks((prev) => [
            ...prev,
            ...newlyFinalized.map((text) => {
              chunkCounterRef.current += 1;
              return {
                id: `mic-${Date.now()}-${chunkCounterRef.current}`,
                text,
                timestamp: now,
                speaker: "caller" as const,
                isFinal: true,
              };
            }),
          ]);
        }

        setInterimTranscript(nextInterim.trimStart());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        // "no-speech" and "aborted" can happen silently during continuous pauses.
        if (event.error === "no-speech") {
          return;
        }
        if (event.error === "aborted" && !shouldListenRef.current) {
          return;
        }

        setError(mapRecognitionError(event.error));

        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed" ||
          event.error === "audio-capture"
        ) {
          shouldListenRef.current = false;
          setIsListening(false);
          setInterimTranscript("");
        }
      };

      recognition.onend = () => {
        setInterimTranscript("");
        if (!shouldListenRef.current) {
          setIsListening(false);
          return;
        }

        // Browsers automatically end continuous sessions after silence; resume seamlessly.
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => {
          if (shouldListenRef.current) {
            createAndStartSession(recognitionLang);
          }
        }, 250);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (err) {
        shouldListenRef.current = false;
        setIsListening(false);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to start microphone recognition."
        );
      }
    },
    [cleanupRecognition, clearRestartTimer]
  );

  const startListening = useCallback(() => {
    setError(null);
    shouldListenRef.current = true;
    createAndStartSession(lang);
  }, [createAndStartSession, lang]);

  const handleSetLang = useCallback(
    (nextLang: string) => {
      setLang(nextLang);
      if (shouldListenRef.current) {
        createAndStartSession(nextLang);
      }
    },
    [createAndStartSession]
  );

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    setIsListening(false);
    setInterimTranscript("");
    cleanupRecognition(false);
  }, [cleanupRecognition]);

  const resetTranscript = useCallback(() => {
    setChunks([]);
    setInterimTranscript("");
    setError(null);
  }, []);

  const appendChunk = useCallback(
    (text: string, speaker: TranscriptChunk["speaker"] = "caller") => {
      const cleaned = text.trim();
      if (!cleaned) return;
      chunkCounterRef.current += 1;
      setChunks((prev) => [
        ...prev,
        {
          id: `sim-${Date.now()}-${chunkCounterRef.current}`,
          text: cleaned,
          timestamp: formatTimestamp(new Date()),
          speaker,
          isFinal: true,
        },
      ]);
    },
    []
  );

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      cleanupRecognition(true);
    };
  }, [cleanupRecognition]);

  const committedText = chunks.map((chunk) => chunk.text).join(" ");
  const fullTranscript = [committedText, interimTranscript.trim()]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    isSupported,
    isListening,
    chunks,
    interimTranscript,
    fullTranscript,
    lang,
    error,
    setLang: handleSetLang,
    startListening,
    stopListening,
    resetTranscript,
    appendChunk,
  };
}
