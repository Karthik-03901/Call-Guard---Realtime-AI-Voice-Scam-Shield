import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";

export const runtime = "nodejs";

const MAX_TTS_LENGTH = 1000;
const CHUNK_CHAR_LIMIT = 160;
const TAMIL_REGEX = /[\u0B80-\u0BFF]/;

type VoiceGender = "female" | "male";

// Remember if the configured Gemini key does not support native AUDIO output
// so subsequent male TTS clicks skip multi-second failing round-trips.
let geminiAudioUnsupported = false;

interface TtsRequestBody {
  text?: unknown;
  lang?: unknown;
  gender?: unknown;
}

function splitTextIntoChunks(text: string, maxLen: number): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) {
    return [normalized];
  }

  const words = normalized.split(" ");
  const chunks: string[] = [];
  let current = "";

  for (const word of words) {
    if (!word) continue;
    if (current.length === 0) {
      if (word.length <= maxLen) {
        current = word;
      } else {
        const chars = Array.from(word);
        for (let i = 0; i < chars.length; i += maxLen) {
          chunks.push(chars.slice(i, i + maxLen).join(""));
        }
      }
      continue;
    }

    if (current.length + 1 + word.length <= maxLen) {
      current = `${current} ${word}`;
    } else {
      chunks.push(current);
      current = word;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

async function synthesizeViaTranslateTts(
  text: string,
  langCode: "ta" | "en"
): Promise<Buffer> {
  const chunks = splitTextIntoChunks(text, CHUNK_CHAR_LIMIT);

  const buffers = await Promise.all(
    chunks.map(async (chunk, index) => {
      const url =
        `https://translate.google.com/translate_tts?ie=UTF-8` +
        `&tl=${langCode}&client=tw-ob` +
        `&idx=${index}&total=${chunks.length}&textlen=${chunk.length}` +
        `&q=${encodeURIComponent(chunk)}`;

      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        throw new Error(`Translate TTS returned HTTP ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        throw new Error("Translate TTS returned empty audio payload.");
      }
      return Buffer.from(arrayBuffer);
    })
  );

  return Buffer.concat(buffers);
}

function wrapPcmAsWav(pcmData: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

async function synthesizeViaGeminiAudio(
  text: string,
  langCode: "ta" | "en",
  gender: VoiceGender
): Promise<{ audio: Buffer; contentType: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const languageLabel = langCode === "ta" ? "Tamil" : "English";
  const voiceName = gender === "male" ? "Charon" : "Kore";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-omni-flash-preview",
      contents: `Read aloud the following ${languageLabel} sentence clearly and naturally, word for word, without adding extra commentary:\n\n${text}`,
      config: {
        abortSignal: AbortSignal.timeout(3500),
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        const raw = Buffer.from(part.inlineData.data, "base64");
        const mime = part.inlineData.mimeType ?? "audio/L16;rate=24000";
        if (mime.includes("L16") || mime.includes("pcm")) {
          const rateMatch = mime.match(/rate=(\d+)/i);
          const rate = rateMatch ? Number(rateMatch[1]) : 24000;
          return {
            audio: wrapPcmAsWav(raw, Number.isFinite(rate) ? rate : 24000),
            contentType: "audio/wav",
          };
        }
        return { audio: raw, contentType: mime };
      }
    }

    throw new Error("Gemini audio response contained no inline audio data.");
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 403 || status === 404) {
      geminiAudioUnsupported = true;
    }
    throw err;
  }
}

export async function POST(request: Request) {
  let body: TtsRequestBody;
  try {
    body = (await request.json()) as TtsRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json(
      { error: "Field 'text' must be a non-empty string." },
      { status: 400 }
    );
  }

  if (text.length > MAX_TTS_LENGTH) {
    return NextResponse.json(
      { error: `Text exceeds maximum length of ${MAX_TTS_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const requestedLang =
    typeof body.lang === "string" ? body.lang.toLowerCase() : "";
  const langCode: "ta" | "en" =
    requestedLang.startsWith("ta") || TAMIL_REGEX.test(text) ? "ta" : "en";
  const gender: VoiceGender = body.gender === "male" ? "male" : "female";

  if (gender === "male" && isGeminiConfigured() && !geminiAudioUnsupported) {
    try {
      const geminiMale = await synthesizeViaGeminiAudio(text, langCode, "male");
      return new NextResponse(new Uint8Array(geminiMale.audio), {
        status: 200,
        headers: {
          "Content-Type": geminiMale.contentType,
          "X-Tts-Gender": "male",
          "Cache-Control": "no-store",
        },
      });
    } catch (maleErr) {
      const msg =
        maleErr instanceof Error ? maleErr.message : "Male TTS failed";
      console.error("[/api/tts] Gemini male voice fallback to MP3:", msg);
    }
  }

  try {
    const mp3Buffer = await synthesizeViaTranslateTts(text, langCode);
    return new NextResponse(new Uint8Array(mp3Buffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        // Google Translate TTS always emits a female voice.
        "X-Tts-Gender": "female",
        "Cache-Control": "no-store",
      },
    });
  } catch (primaryErr) {
    if (isGeminiConfigured() && !geminiAudioUnsupported) {
      try {
        const fallback = await synthesizeViaGeminiAudio(text, langCode, gender);
        return new NextResponse(new Uint8Array(fallback.audio), {
          status: 200,
          headers: {
            "Content-Type": fallback.contentType,
            "X-Tts-Gender": gender,
            "Cache-Control": "no-store",
          },
        });
      } catch (secondaryErr) {
        const msg =
          secondaryErr instanceof Error ? secondaryErr.message : "TTS failed";
        console.error("[/api/tts] Secondary Gemini TTS error:", msg);
      }
    }

    const msg =
      primaryErr instanceof Error ? primaryErr.message : "TTS failed";
    console.error("[/api/tts] Primary TTS error:", msg);

    return NextResponse.json(
      { error: "Unable to synthesize speech audio." },
      { status: 503 }
    );
  }
}
