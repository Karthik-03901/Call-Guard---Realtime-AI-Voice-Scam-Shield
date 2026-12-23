"use client";

interface WindowWithAudioContext extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioCtx) return sharedAudioCtx;

  const win = window as WindowWithAudioContext;
  const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtx) return null;

  sharedAudioCtx = new AudioCtx();
  return sharedAudioCtx;
}

/**
 * Unlocks the browser AudioContext during a user click gesture so delayed
 * threat-score chimes can play automatically after async API responses.
 */
export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Ignore autoplay errors when audio device is unavailable.
    });
  }
}

/**
 * Plays a crisp, subtle two-pulse SOC warning chime via Web Audio API.
 */
export function playAlertChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const tones = [
    { start: 0, freq: 880, duration: 0.14 },
    { start: 0.16, freq: 660, duration: 0.18 },
    { start: 0.38, freq: 880, duration: 0.22 },
  ];

  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(tone.freq, now + tone.start);

    gain.gain.setValueAtTime(0.0001, now + tone.start);
    gain.gain.exponentialRampToValueAtTime(0.14, now + tone.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + tone.start + tone.duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + tone.start);
    osc.stop(now + tone.start + tone.duration + 0.02);
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeechSynthesis(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors in restricted environments.
  }
}

function pickPreferredVoice(preferIndianAccent: boolean): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  if (preferIndianAccent) {
    const indianVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith("en-in")
    );
    if (indianVoice) return indianVoice;
  }

  const englishVoice = voices.find((voice) =>
    voice.lang.toLowerCase().startsWith("en")
  );
  return englishVoice ?? voices[0] ?? null;
}

export interface SpeakUtteranceOptions {
  text: string;
  tone?: "scammer" | "friendly" | "warning";
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Speaks a line using the browser's free window.speechSynthesis API and returns
 * the active SpeechSynthesisUtterance (or null if unsupported).
 */
export function speakUtterance({
  text,
  tone = "scammer",
  onStart,
  onEnd,
}: SpeakUtteranceOptions): SpeechSynthesisUtterance | null {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onStart?.();
    onEnd?.();
    return null;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickPreferredVoice(true);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = "en-IN";
  }

  if (tone === "scammer") {
    utterance.rate = 1.03;
    utterance.pitch = 0.9;
  } else if (tone === "warning") {
    utterance.rate = 1.05;
    utterance.pitch = 1.05;
  } else {
    utterance.rate = 1.02;
    utterance.pitch = 1.04;
  }

  utterance.volume = 0.95;

  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd?.();
  };

  utterance.onstart = () => {
    onStart?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    finish();
    return null;
  }

  return utterance;
}
