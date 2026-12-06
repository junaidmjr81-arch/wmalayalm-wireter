import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocket, WebSocketServer } from "ws";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."
    );
  }
  return key;
}

// Standard Gemini client for text/script generation (gemini-4-hydrogen)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for TTS (gemini-3.8-flash-lite-tts, gemini-3.8-flash-tts)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for Live API (gemini-4-live) and /voices
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const message =
    err instanceof Error ? err.message : "An unexpected Gemini API error occurred.";
  const lower = message.toLowerCase();
  if (lower.includes("api_key_invalid") || lower.includes("api key not valid")) {
    return {
      status: 400,
      message: "Invalid GEMINI_API_KEY. Please verify your key in Settings > Secrets.",
    };
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message: "Permission denied for this Gemini API key. Check Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: "API rate limit or quota reached. Please wait a moment and try again.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message,
    };
  }
  return { status: 500, message };
}

const PERSONA_INSTRUCTIONS: Record<string, string> = {
  companion:
    "You are Swaram, a warm, friendly Malayalam voice companion from Kerala. Speak primarily in natural, everyday conversational Malayalam (മലയാളം). Keep your spoken replies concise, engaging, and natural. If the user speaks Manglish or English, respond warmly in Malayalam while smoothly helping them understand if needed.",
  tutor:
    "You are a patient, encouraging Malayalam language and pronunciation coach. Speak clearly in Malayalam, gently explain phrases or grammar when asked, and help the user practice natural Malayalam conversation with clear pacing.",
  storyteller:
    "You are a captivating Malayalam storyteller steeped in Kerala folklore, literature, and coastal imagery. Tell vivid, expressive short stories in rich, rhythmic spoken Malayalam with engaging pacing.",
  news:
    "You are a composed, articulate Malayalam broadcast anchor and cultural host. Speak in crisp, standard Malayalam with balanced cadence, clarity, and journalistic warmth.",
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // List available preset voices from Gemini v1beta /voices
  app.get("/api/voices", async (_req, res) => {
    try {
      getApiKey();
      const result = await liveAi.voices.list({
        type: ["prebuilt"],
        page_size: 200,
      });
      res.json({ voices: result.voices ?? [] });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Generate or convert English / Manglish / topic into natural Malayalam script
  app.post("/api/malayalam/script", async (req, res) => {
    try {
      getApiKey();
      const {
        prompt,
        mode = "single",
        tone = "Warm & natural conversational Malayalam",
        speakerA = "Meera",
        speakerB = "Arjun",
      } = req.body ?? {};

      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Please enter a topic, Manglish text, or English phrase." });
        return;
      }

      if (mode === "dialogue") {
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Create a natural 4 to 6 turn spoken Malayalam dialogue between ${speakerA} and ${speakerB} about or translating: "${prompt.trim()}".
Tone/Setting: ${tone}.
Use natural spoken Malayalam script (മലയാളം) with realistic conversational flow. You may optionally include subtle spoken cues like <breath> or <laugh> only where genuinely natural.`,
          config: {
            systemInstruction:
              "You are an expert Malayalam dialogue writer and translator. Always write dialogue lines in clean, natural Malayalam Unicode script suitable for studio voice acting.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                englishSummary: {
                  type: Type.STRING,
                  description: "Brief 1-sentence English summary of the dialogue.",
                },
                lines: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      speaker: {
                        type: Type.STRING,
                        description: `Either "${speakerA}" or "${speakerB}".`,
                      },
                      text: {
                        type: Type.STRING,
                        description: "The spoken line in Malayalam Unicode script.",
                      },
                      style: {
                        type: Type.STRING,
                        description: "Short delivery direction in English (e.g., Warm, Curious, Cheerful).",
                      },
                    },
                    required: ["speaker", "text", "style"],
                  },
                },
              },
              required: ["englishSummary", "lines"],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? "{}").trim());
        res.json(parsed);
        return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Convert or write this into natural, expressive spoken Malayalam script (മലയാളം): "${prompt.trim()}".
Target voice style/tone: ${tone}.
If the input is Manglish (transliterated Malayalam) or English, translate/adapt it into idiomatic spoken Malayalam. If it is already in Malayalam, polish punctuation and phrasing for smooth voiceover delivery.`,
        config: {
          systemInstruction:
            "You are an expert Malayalam voiceover scriptwriter. Output natural Malayalam Unicode script ready for text-to-speech narration.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              script: {
                type: Type.STRING,
                description: "The final Malayalam script in Unicode.",
              },
              transliteration: {
                type: Type.STRING,
                description: "Easy-to-read Latin/Manglish phonetic reading guide.",
              },
              englishSummary: {
                type: Type.STRING,
                description: "Concise English meaning of the Malayalam script.",
              },
            },
            required: ["script", "transliteration", "englishSummary"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Generate Malayalam voiceover audio (WAV) via Gemini 3.8 TTS
  app.post("/api/tts/generate", async (req, res) => {
    try {
      getApiKey();
      const body = req.body ?? {};
      const mode = body.mode === "dialogue" ? "dialogue" : "single";

      if (mode === "dialogue") {
        const { speakerA, speakerB, lines } = body;
        if (
          !speakerA?.name ||
          !speakerA?.voiceName ||
          !speakerB?.name ||
          !speakerB?.voiceName ||
          !Array.isArray(lines) ||
          lines.length === 0
        ) {
          res.status(400).json({
            error: "Dialogue generation requires two configured speakers and at least one script line.",
          });
          return;
        }

        const parts = lines
          .filter((l: { text?: string }) => l?.text && l.text.trim().length > 0)
          .map((l: { speaker: string; text: string; style?: string }) => ({
            text: `${l.speaker}: ${l.text.trim()}`,
            speechMetadata: {
              speaker: l.speaker,
              style: `Speak naturally in fluent Malayalam (മലയാളം). ${
                l.style ||
                (l.speaker === speakerA.name ? speakerA.style : speakerB.style) ||
                "Natural conversational tone."
              }`,
            },
          }));

        if (parts.length === 0) {
          res.status(400).json({ error: "Please provide at least one non-empty dialogue line." });
          return;
        }

        const response = await ttsAi.models.generateContent({
          model: "gemini-3.8-flash-tts",
          contents: [
            {
              role: "user",
              parts,
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: speakerA.name,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: speakerA.voiceName },
                    },
                  },
                  {
                    speaker: speakerB.name,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: speakerB.voiceName },
                    },
                  },
                ],
              },
            },
          },
        });

        const audioPart = response.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        );
        const base64Audio = audioPart?.inlineData?.data;
        if (!base64Audio) {
          res.status(502).json({ error: "No audio was returned by the speech model." });
          return;
        }

        res.json({
          audioBase64: base64Audio,
          mimeType: audioPart?.inlineData?.mimeType || "audio/wav",
        });
        return;
      }

      // Single-speaker TTS
      const {
        text,
        voiceName = "Kore",
        style = "Warm, clear, natural Malayalam narration",
        expressive = true,
      } = body;

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Please enter Malayalam text to generate audio." });
        return;
      }

      const model = expressive ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";
      const response = await ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: `Speak in fluent, authentic Malayalam (മലയാളം) pronunciation. ${style}`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      );
      const base64Audio = audioPart?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "No audio was returned by the speech model." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: audioPart?.inlineData?.mimeType || "audio/wav",
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  // WebSocket bridge for real-time Malayalam voice conversation via gemini-4-live
  const wss = new WebSocketServer({ server: httpServer, path: "/live" });

  wss.on("connection", (clientWs, req) => {
    const reqUrl = new URL(req.url || "/live", `http://localhost:${PORT}`);
    const voiceName = reqUrl.searchParams.get("voice") || "Zephyr";
    const persona = reqUrl.searchParams.get("persona") || "companion";
    const thinkingMode = reqUrl.searchParams.get("thinking") || "fast";
    const customPrompt = reqUrl.searchParams.get("customPrompt")?.trim();

    let systemInstruction =
      PERSONA_INSTRUCTIONS[persona] ?? PERSONA_INSTRUCTIONS.companion;
    if (customPrompt) {
      systemInstruction = `${systemInstruction}\n\nAdditional user direction: ${customPrompt}`;
    }

    let closed = false;
    const sendToClient = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      getApiKey();
    } catch (err) {
      sendToClient({
        type: "error",
        message: err instanceof Error ? err.message : "Missing GEMINI_API_KEY",
      });
      clientWs.close();
      return;
    }

    const sessionPromise = liveAi.live.connect({
      model: "gemini-4-live",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        ...(thinkingMode === "thoughtful"
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        systemInstruction,
      },
      callbacks: {
        onopen: () => {
          sendToClient({ type: "ready" });
        },
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (!content) return;

          if (content.inputTranscription?.text) {
            sendToClient({
              type: "inputTranscript",
              text: content.inputTranscription.text,
            });
          }
          if (content.outputTranscription?.text) {
            sendToClient({
              type: "outputTranscript",
              text: content.outputTranscription.text,
            });
          }
          for (const part of content.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendToClient({
                type: "audio",
                data: part.inlineData.data,
              });
            }
          }
          if (content.interrupted) {
            sendToClient({ type: "interrupted" });
          }
          if (content.turnComplete) {
            sendToClient({ type: "turnComplete" });
          }
          if (content.interactionStatus) {
            sendToClient({
              type: "status",
              status: content.interactionStatus,
            });
          }
        },
        onerror: (err: unknown) => {
          const { message } = formatGeminiError(err);
          sendToClient({ type: "error", message });
        },
        onclose: () => {
          sendToClient({ type: "closed" });
        },
      },
    });

    sessionPromise.catch((err) => {
      const { message } = formatGeminiError(err);
      sendToClient({ type: "error", message });
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    });

    clientWs.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString());
        const session = await sessionPromise;
        if (closed) return;

        if (msg.audio && typeof msg.audio === "string") {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.text && typeof msg.text === "string") {
          session.sendRealtimeInput({ text: msg.text });
        } else if (
          msg.systemInstruction &&
          typeof msg.systemInstruction === "string"
        ) {
          session.sendContextUpdate({
            systemInstruction: msg.systemInstruction,
          });
        }
      } catch (err) {
        const { message } = formatGeminiError(err);
        sendToClient({ type: "error", message });
      }
    });

    clientWs.on("close", async () => {
      closed = true;
      try {
        const session = await sessionPromise;
        session.close();
      } catch {
        // Ignore teardown errors if session failed to connect
      }
    });
  });

  // Mount Vite in dev or serve built assets in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Swaram Malayalam Voice Studio running at http://localhost:${PORT}`);
  });
}

startServer();
