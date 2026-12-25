"use client";

export type VoiceGender = "female" | "male";

interface WindowWithAudioContext extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface CachedTtsAudio {
  buffer: ArrayBuffer;
  contentType: string;
  sourceGender: VoiceGender;
}

const TAMIL_SCRIPT_REGEX = /[\u0B80-\u0BFF]/;
const MAX_TTS_CACHE_ENTRIES = 30;

const MALE_VOICE_HINTS = [
  "male",
  "david",
  "mark",
  "ravi",
  "prabhat",
  "valluvar",
  "george",
  "daniel",
  "rishi",
  "alex",
  "guy",
  "ryan",
  "madhur",
  "fred",
  "andrew",
  "christopher",
  "eric",
];

const FEMALE_VOICE_HINTS = [
  "female",
  "google us english",
  "zira",
  "heera",
  "neerja",
  "pallavi",
  "hazel",
  "susan",
  "samantha",
  "victoria",
  "karen",
  "veena",
  "aria",
  "jenny",
  "swara",
  "ava",
  "emma",
  "sonia",
];

let sharedAudioCtx: AudioContext | null = null;
let lastActiveUtterance: SpeechSynthesisUtterance | null = null;
let activeAudioSource: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeAudioObjectUrl: string | null = null;
let activeSpeechDelayTimer: ReturnType<typeof setTimeout> | null = null;
let activeTtsRequestId = 0;

const ttsResponseCache = new Map<string, CachedTtsAudio>();
const ttsInFlightCache = new Map<string, Promise<CachedTtsAudio | null>>();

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
 * threat-score chimes and fetched TTS audio can play without autoplay blocks.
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

export function containsTamilScript(text: string): boolean {
  return TAMIL_SCRIPT_REGEX.test(text);
}

/**
 * Pre-warms browser voices and listens for asynchronous voice loading on Chromium.
 */
export function preloadSpeechVoices(): () => void {
  if (!isSpeechSynthesisSupported()) return () => {};
  const synth = window.speechSynthesis;
  synth.getVoices();

  const handleVoicesChanged = () => {
    synth.getVoices();
  };

  synth.addEventListener?.("voiceschanged", handleVoicesChanged);
  return () => {
    synth.removeEventListener?.("voiceschanged", handleVoicesChanged);
  };
}

function stopFallbackAudio(): void {
  if (activeAudioSource) {
    try {
      activeAudioSource.onended = null;
      activeAudioSource.stop();
      activeAudioSource.disconnect();
    } catch {
      // Ignore already-stopped source errors.
    }
    activeAudioSource = null;
  }

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore HTMLAudio cleanup errors.
    }
    activeHtmlAudio = null;
  }

  if (activeAudioObjectUrl) {
    URL.revokeObjectURL(activeAudioObjectUrl);
    activeAudioObjectUrl = null;
  }
}

export function stopSpeechSynthesis(): void {
  activeTtsRequestId += 1;
  lastActiveUtterance = null;

  if (activeSpeechDelayTimer) {
    clearTimeout(activeSpeechDelayTimer);
    activeSpeechDelayTimer = null;
  }

  stopFallbackAudio();

  if (!isSpeechSynthesisSupported()) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
  } catch {
    // Ignore cancellation errors in restricted environments.
  }
}

function matchesGenderHint(
  voice: SpeechSynthesisVoice,
  gender: VoiceGender
): boolean {
  const name = voice.name.toLowerCase();
  const hints = gender === "male" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  return hints.some((hint) => name.includes(hint));
}

function matchesOppositeGenderHint(
  voice: SpeechSynthesisVoice,
  gender: VoiceGender
): boolean {
  const name = voice.name.toLowerCase();
  const oppositeHints =
    gender === "male" ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  return oppositeHints.some((hint) => name.includes(hint));
}

function pickBestMatchingVoice(
  candidates: SpeechSynthesisVoice[],
  gender: VoiceGender
): { voice: SpeechSynthesisVoice | null; matchedGender: boolean } {
  if (candidates.length === 0) {
    return { voice: null, matchedGender: false };
  }

  const genderMatch = candidates.find((voice) =>
    matchesGenderHint(voice, gender)
  );
  if (genderMatch) {
    return { voice: genderMatch, matchedGender: true };
  }

  const neutralMatch = candidates.find(
    (voice) => !matchesOppositeGenderHint(voice, gender)
  );
  return { voice: neutralMatch ?? candidates[0], matchedGender: false };
}

function pickTamilVoice(
  voices: SpeechSynthesisVoice[],
  gender: VoiceGender
): { voice: SpeechSynthesisVoice | null; matchedGender: boolean } {
  const exactTamilIn = voices.filter(
    (voice) => voice.lang.toLowerCase() === "ta-in"
  );
  const anyTamil = voices.filter((voice) => {
    const lang = voice.lang.toLowerCase();
    return lang === "ta" || lang.startsWith("ta-");
  });

  const pool = exactTamilIn.length > 0 ? exactTamilIn : anyTamil;
  return pickBestMatchingVoice(pool, gender);
}

function pickEnglishVoice(
  voices: SpeechSynthesisVoice[],
  gender: VoiceGender
): { voice: SpeechSynthesisVoice | null; matchedGender: boolean } {
  if (voices.length === 0) {
    return { voice: null, matchedGender: false };
  }

  const indianVoices = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith("en-in")
  );
  const englishVoices = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith("en")
  );

  const indianMatch = pickBestMatchingVoice(indianVoices, gender);
  if (indianMatch.matchedGender && indianMatch.voice) {
    return indianMatch;
  }

  const englishMatch = pickBestMatchingVoice(englishVoices, gender);
  if (englishMatch.matchedGender && englishMatch.voice) {
    return englishMatch;
  }

  return indianMatch.voice ? indianMatch : englishMatch;
}

function makeCacheKey(
  text: string,
  lang: "ta-IN" | "en-IN",
  gender: VoiceGender
): string {
  return `${lang}:${gender}:${text}`;
}

async function fetchTtsAudioCached(
  text: string,
  lang: "ta-IN" | "en-IN",
  gender: VoiceGender
): Promise<CachedTtsAudio | null> {
  const key = makeCacheKey(text, lang, gender);
  const cached = ttsResponseCache.get(key);
  if (cached) {
    return cached;
  }

  const inFlight = ttsInFlightCache.get(key);
  if (inFlight) {
    return inFlight;
  }

  const promise = (async (): Promise<CachedTtsAudio | null> => {
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang, gender }),
      });

      if (!response.ok) {
        return null;
      }

      const buffer = await response.arrayBuffer();
      if (buffer.byteLength === 0) {
        return null;
      }

      const headerGender = response.headers.get("x-tts-gender");
      const sourceGender: VoiceGender =
        headerGender === "male" ? "male" : "female";
      const contentType = response.headers.get("content-type") ?? "audio/mpeg";
      const entry: CachedTtsAudio = { buffer, contentType, sourceGender };

      if (ttsResponseCache.size >= MAX_TTS_CACHE_ENTRIES) {
        const oldestKey = ttsResponseCache.keys().next().value;
        if (oldestKey) {
          ttsResponseCache.delete(oldestKey);
        }
      }
      ttsResponseCache.set(key, entry);
      return entry;
    } catch {
      return null;
    } finally {
      ttsInFlightCache.delete(key);
    }
  })();

  ttsInFlightCache.set(key, promise);
  return promise;
}

/**
 * Warms the browser TTS audio cache in the background for counter-scripts that
 * require server TTS (e.g., Tamil on Windows Chrome) so Speak plays with ~0ms delay.
 */
export function prefetchCounterScripts(
  scripts: string[],
  gender: VoiceGender
): void {
  if (typeof window === "undefined" || scripts.length === 0) return;

  const voices = isSpeechSynthesisSupported()
    ? window.speechSynthesis.getVoices()
    : [];

  for (const raw of scripts) {
    const text = raw.trim();
    if (!text) continue;

    const isTamil = containsTamilScript(text);
    if (isTamil) {
      const localTamil = pickTamilVoice(voices, gender);
      if (localTamil.voice && (localTamil.matchedGender || gender === "female")) {
        continue;
      }
      void fetchTtsAudioCached(text, "ta-IN", gender);
    }
  }
}

async function playServerTtsAudio(
  text: string,
  lang: "ta-IN" | "en-IN",
  gender: VoiceGender,
  requestId: number,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void
): Promise<void> {
  try {
    const entry = await fetchTtsAudioCached(text, lang, gender);
    if (requestId !== activeTtsRequestId) return;

    if (!entry) {
      onUnavailable?.(
        lang === "ta-IN"
          ? "Tamil voice is not available on this device—use Copy to read aloud."
          : "Voice playback failed—use Copy to read aloud."
      );
      onEnd?.();
      return;
    }

    const shouldDeepenToMale =
      gender === "male" && entry.sourceGender !== "male";

    const ctx = getAudioContext();
    if (ctx) {
      try {
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        const decoded = await ctx.decodeAudioData(entry.buffer.slice(0));
        if (requestId !== activeTtsRequestId) return;

        stopFallbackAudio();
        const source = ctx.createBufferSource();
        source.buffer = decoded;

        if (shouldDeepenToMale) {
          source.playbackRate.value = 0.87;
          const bassBoost = ctx.createBiquadFilter();
          bassBoost.type = "lowshelf";
          bassBoost.frequency.value = 180;
          bassBoost.gain.value = 4.5;
          source.connect(bassBoost);
          bassBoost.connect(ctx.destination);
        } else {
          source.connect(ctx.destination);
        }

        activeAudioSource = source;
        source.onended = () => {
          if (activeAudioSource === source) {
            activeAudioSource = null;
          }
          if (requestId === activeTtsRequestId) {
            onEnd?.();
          }
        };

        onStart?.();
        source.start(0);
        return;
      } catch {
        // Fall through to HTMLAudioElement playback if decodeAudioData fails.
      }
    }

    if (requestId !== activeTtsRequestId) return;

    const blob = new Blob([entry.buffer.slice(0)], {
      type: entry.contentType,
    });
    const objectUrl = URL.createObjectURL(blob);
    stopFallbackAudio();
    activeAudioObjectUrl = objectUrl;

    const audio = new Audio(objectUrl);
    if (shouldDeepenToMale) {
      audio.preservesPitch = false;
      audio.playbackRate = 0.87;
    }

    activeHtmlAudio = audio;
    audio.onended = () => {
      stopFallbackAudio();
      if (requestId === activeTtsRequestId) {
        onEnd?.();
      }
    };
    audio.onerror = () => {
      stopFallbackAudio();
      if (requestId === activeTtsRequestId) {
        onUnavailable?.(
          lang === "ta-IN"
            ? "Tamil voice is not available on this device—use Copy to read aloud."
            : "Voice playback failed—use Copy to read aloud."
        );
        onEnd?.();
      }
    };

    onStart?.();
    await audio.play();
  } catch {
    if (requestId === activeTtsRequestId) {
      onUnavailable?.(
        lang === "ta-IN"
          ? "Tamil voice is not available on this device—use Copy to read aloud."
          : "Voice playback failed—use Copy to read aloud."
      );
      onEnd?.();
    }
  }
}

export interface SpeakUtteranceOptions {
  text: string;
  tone?: "scammer" | "friendly" | "warning";
  gender?: VoiceGender;
  onStart?: () => void;
  onEnd?: () => void;
  onUnavailable?: (message: string) => void;
}

function dispatchUtterance(
  text: string,
  tone: "scammer" | "friendly" | "warning",
  gender: VoiceGender,
  voice: SpeechSynthesisVoice | null,
  matchedGender: boolean,
  lang: string,
  requestId: number,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void
): SpeechSynthesisUtterance | null {
  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = lang;
  }

  if (matchedGender) {
    utterance.rate = tone === "scammer" ? 1.02 : 1.0;
    utterance.pitch = gender === "male" ? 0.94 : 1.06;
  } else {
    utterance.rate = tone === "scammer" ? 1.02 : 1.0;
    utterance.pitch = gender === "male" ? 0.8 : 1.16;
  }

  utterance.volume = 0.95;

  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    if (lastActiveUtterance === utterance) {
      lastActiveUtterance = null;
    }
    if (requestId === activeTtsRequestId) {
      onEnd?.();
    }
  };

  utterance.onstart = () => {
    if (requestId === activeTtsRequestId) {
      onStart?.();
    }
  };
  utterance.onend = finish;
  utterance.onerror = () => {
    if (ended) return;
    ended = true;
    if (lastActiveUtterance === utterance) {
      lastActiveUtterance = null;
    }
    if (requestId !== activeTtsRequestId) return;
    const fallbackLang: "ta-IN" | "en-IN" = containsTamilScript(text)
      ? "ta-IN"
      : "en-IN";
    void playServerTtsAudio(
      text,
      fallbackLang,
      gender,
      requestId,
      onStart,
      onEnd,
      onUnavailable
    );
  };

  lastActiveUtterance = utterance;
  const synth = window.speechSynthesis;

  const startSpeakingNow = () => {
    if (requestId !== activeTtsRequestId) return;
    try {
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
    } catch {
      const fallbackLang: "ta-IN" | "en-IN" = containsTamilScript(text)
        ? "ta-IN"
        : "en-IN";
      void playServerTtsAudio(
        text,
        fallbackLang,
        gender,
        requestId,
        onStart,
        onEnd,
        onUnavailable
      );
    }
  };

  // Avoid Chromium's cancel()-then-speak() race dropping utterances.
  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors.
    }
    activeSpeechDelayTimer = setTimeout(() => {
      activeSpeechDelayTimer = null;
      startSpeakingNow();
    }, 60);
  } else {
    startSpeakingNow();
  }

  return utterance;
}

/**
 * Speaks a line using a matching Male/Female browser voice when installed,
 * automatically falling back to cached /api/tts server synthesis when needed.
 */
export function speakUtterance({
  text,
  tone = "scammer",
  gender = "female",
  onStart,
  onEnd,
  onUnavailable,
}: SpeakUtteranceOptions): SpeechSynthesisUtterance | null {
  const cleaned = text.trim();
  if (!cleaned) {
    onEnd?.();
    return null;
  }

  const requestId = ++activeTtsRequestId;
  const isTamil = containsTamilScript(cleaned);

  if (!isSpeechSynthesisSupported()) {
    void playServerTtsAudio(
      cleaned,
      isTamil ? "ta-IN" : "en-IN",
      gender,
      requestId,
      onStart,
      onEnd,
      onUnavailable
    );
    return null;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();

  if (isTamil) {
    const tamilMatch = pickTamilVoice(voices, gender);
    if (tamilMatch.voice && (tamilMatch.matchedGender || gender === "female")) {
      return dispatchUtterance(
        cleaned,
        tone,
        gender,
        tamilMatch.voice,
        tamilMatch.matchedGender,
        "ta-IN",
        requestId,
        onStart,
        onEnd,
        onUnavailable
      );
    }

    if (voices.length === 0) {
      let settled = false;
      const cleanupAndResolve = () => {
        if (settled || requestId !== activeTtsRequestId) return;
        settled = true;
        synth.removeEventListener?.("voiceschanged", onVoicesLoaded);
        clearTimeout(timeoutId);

        const loadedVoices = synth.getVoices();
        const loadedTamil = pickTamilVoice(loadedVoices, gender);
        if (
          loadedTamil.voice &&
          (loadedTamil.matchedGender || gender === "female")
        ) {
          dispatchUtterance(
            cleaned,
            tone,
            gender,
            loadedTamil.voice,
            loadedTamil.matchedGender,
            "ta-IN",
            requestId,
            onStart,
            onEnd,
            onUnavailable
          );
        } else {
          void playServerTtsAudio(
            cleaned,
            "ta-IN",
            gender,
            requestId,
            onStart,
            onEnd,
            onUnavailable
          );
        }
      };

      const onVoicesLoaded = () => {
        cleanupAndResolve();
      };

      synth.addEventListener?.("voiceschanged", onVoicesLoaded);
      const timeoutId = setTimeout(cleanupAndResolve, 350);
      return null;
    }

    void playServerTtsAudio(
      cleaned,
      "ta-IN",
      gender,
      requestId,
      onStart,
      onEnd,
      onUnavailable
    );
    return null;
  }

  const englishMatch = pickEnglishVoice(voices, gender);
  return dispatchUtterance(
    cleaned,
    tone,
    gender,
    englishMatch.voice,
    englishMatch.matchedGender,
    "en-IN",
    requestId,
    onStart,
    onEnd,
    onUnavailable
  );
}
