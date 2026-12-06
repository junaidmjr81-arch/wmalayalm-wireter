import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
} from "lucide-react";
import {
  FEATURED_PERSONAS,
  LIVE_PERSONAS,
  LIVE_STARTER_PROMPTS,
} from "../data/presets";
import { LiveTranscriptItem, VoiceOption } from "../types/studio";
import {
  base64Pcm16ToFloat32,
  computeRmsLevel,
  downsampleFloat32,
  float32ToPcm16Base64,
} from "../utils/audio";

interface LiveConversationStudioProps {
  voices: VoiceOption[];
  initialVoice?: string;
}

type CallStatus = "idle" | "connecting" | "connected" | "error";

export const LiveConversationStudio: React.FC<LiveConversationStudioProps> = ({
  voices,
  initialVoice,
}) => {
  const [selectedVoice, setSelectedVoice] = useState<string>(
    initialVoice || "Zephyr"
  );
  const [selectedPersona, setSelectedPersona] = useState<string>("companion");
  const [thinkingMode, setThinkingMode] = useState<"fast" | "thoughtful">(
    "fast"
  );
  const [customDirection, setCustomDirection] = useState<string>("");

  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inputLevel, setInputLevel] = useState<number>(0);
  const [outputLevel, setOutputLevel] = useState<number>(0);
  const [textMessage, setTextMessage] = useState<string>("");
  const [transcripts, setTranscripts] = useState<LiveTranscriptItem[]>([]);

  // Refs for Web Audio & WebSocket (prevents stale closures inside callbacks)
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const isMutedRef = useRef<boolean>(false);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialVoice) {
      setSelectedVoice(initialVoice);
    }
  }, [initialVoice]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setOutputLevel(0);
  };

  const cleanupResources = () => {
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      if (
        wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING
      ) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }

    setInputLevel(0);
    setOutputLevel(0);
  };

  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, []);

  const appendTranscript = (role: "user" | "model", chunk: string) => {
    if (!chunk) return;
    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${chunk}`,
          timestamp: now,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: chunk,
          timestamp: now,
        },
      ];
    });
  };

  const scheduleOutputPcm = (base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const float32 = base64Pcm16ToFloat32(base64Pcm);
    setOutputLevel(computeRmsLevel(float32));

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const now = ctx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.02;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += audioBuffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setOutputLevel(0);
      }
    };
  };

  const startLiveConversation = async () => {
    setErrorMsg(null);
    setCallStatus("connecting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      await inputCtx.resume();
      await outputCtx.resume();
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        voice: selectedVoice,
        persona: selectedPersona,
        thinking: thinkingMode,
      });
      if (customDirection.trim()) {
        params.set("customPrompt", customDirection.trim());
      }

      const ws = new WebSocket(
        `${protocol}//${window.location.host}/live?${params.toString()}`
      );
      wsRef.current = ws;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(inputCtx.destination);

      processor.onaudioprocess = (event) => {
        if (
          !wsRef.current ||
          wsRef.current.readyState !== WebSocket.OPEN ||
          isMutedRef.current
        ) {
          setInputLevel(0);
          return;
        }
        const rawSamples = event.inputBuffer.getChannelData(0);
        const resampled = downsampleFloat32(
          rawSamples,
          inputCtx.sampleRate,
          16000
        );
        setInputLevel(computeRmsLevel(resampled));
        const base64Audio = float32ToPcm16Base64(resampled);
        wsRef.current.send(JSON.stringify({ audio: base64Audio }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") {
            setCallStatus("connected");
          } else if (msg.type === "audio" && msg.data) {
            scheduleOutputPcm(msg.data);
          } else if (msg.type === "inputTranscript" && msg.text) {
            appendTranscript("user", msg.text);
          } else if (msg.type === "outputTranscript" && msg.text) {
            appendTranscript("model", msg.text);
          } else if (msg.type === "interrupted") {
            stopPlaybackQueue();
          } else if (msg.type === "error") {
            setErrorMsg(msg.message || "Live session error occurred.");
            setCallStatus("error");
            cleanupResources();
          } else if (msg.type === "closed") {
            setCallStatus("idle");
            cleanupResources();
          }
        } catch {
          // Ignore malformed non-JSON frame
        }
      };

      ws.onerror = () => {
        setErrorMsg("Unable to maintain live WebSocket connection.");
        setCallStatus("error");
        cleanupResources();
      };

      ws.onclose = () => {
        setCallStatus((prev) => (prev === "error" ? "error" : "idle"));
        cleanupResources();
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Microphone access or connection failed.";
      setErrorMsg(msg);
      setCallStatus("error");
      cleanupResources();
    }
  };

  const endLiveConversation = () => {
    cleanupResources();
    setCallStatus("idle");
  };

  const sendLiveText = (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(JSON.stringify({ text: clean }));
    appendTranscript("user", clean);
    setTextMessage("");
  };

  const activePersonaInfo =
    FEATURED_PERSONAS.find((p) => p.voiceName === selectedVoice) ?? null;

  const barCount = 16;
  const activeLevel = Math.max(inputLevel, outputLevel);

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 md:text-4xl [text-wrap:balance]">
            Live Malayalam Voice Conversation
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 md:text-base">
            Speak naturally in Malayalam, Manglish, or English and hear real-time
            spoken replies with live transcription.
          </p>
        </div>

        {callStatus === "connected" && (
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse"
            />
            Live audio stream connected
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Main Live Call Stage */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
              <div className="flex items-center gap-3.5">
                {activePersonaInfo ? (
                  <img
                    src={activePersonaInfo.avatarUrl}
                    alt={`${activePersonaInfo.name} portrait`}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-lg object-cover bg-zinc-100"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-100 text-sm font-semibold text-zinc-800">
                    {selectedVoice[0]}
                  </div>
                )}
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    {activePersonaInfo
                      ? `${activePersonaInfo.name} (${activePersonaInfo.malayalamName})`
                      : selectedVoice}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {
                      LIVE_PERSONAS.find((p) => p.id === selectedPersona)
                        ?.label
                    }{" "}
                    · Voice {selectedVoice}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {callStatus === "connected" && (
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isMuted
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" />
                        Muted
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        Mute
                      </>
                    )}
                  </button>
                )}

                {callStatus === "idle" || callStatus === "error" ? (
                  <button
                    type="button"
                    onClick={startLiveConversation}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                  >
                    <Mic className="h-4 w-4" />
                    Start Live Conversation
                  </button>
                ) : callStatus === "connecting" ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-5 py-2.5 text-sm font-semibold text-white opacity-75 whitespace-nowrap"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Connecting Audio…
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={endLiveConversation}
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
                  >
                    <PhoneOff className="h-4 w-4" />
                    End Conversation
                  </button>
                )}
              </div>
            </div>

            {/* Real-time Audio Level Meter */}
            <div className="py-6">
              <div className="flex h-20 items-center justify-center gap-1.5 rounded-lg border border-zinc-100 bg-zinc-50 px-6">
                {Array.from({ length: barCount }).map((_, idx) => {
                  const centerBias =
                    1 - Math.abs(idx - (barCount - 1) / 2) / (barCount / 2);
                  const heightPercent =
                    callStatus === "connected"
                      ? Math.max(
                          12,
                          Math.min(
                            92,
                            14 + activeLevel * 85 * (0.45 + centerBias * 0.7)
                          )
                        )
                      : 12;
                  return (
                    <span
                      key={idx}
                      style={{ height: `${heightPercent}%` }}
                      className={`w-1.5 rounded-full transition-[height] duration-75 ${
                        outputLevel > inputLevel && outputLevel > 0.04
                          ? "bg-emerald-700"
                          : inputLevel > 0.04
                          ? "bg-zinc-800"
                          : "bg-zinc-300"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="h-3.5 w-3.5" />
                  {callStatus === "connected"
                    ? isMuted
                      ? "Microphone muted"
                      : "Listening at 16 kHz"
                    : "Press Start Live Conversation to enable microphone"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="h-3.5 w-3.5" />
                  24 kHz Malayalam audio
                </span>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Quick text nudge while connected */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendLiveText(textMessage);
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                disabled={callStatus !== "connected"}
                value={textMessage}
                onChange={(e) => setTextMessage(e.target.value)}
                placeholder={
                  callStatus === "connected"
                    ? "Send a Malayalam or English text message mid-call…"
                    : "Start a live call to send text prompts or speak"
                }
                className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-700 focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={callStatus !== "connected" || !textMessage.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>

            {callStatus === "connected" && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {LIVE_STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => sendLiveText(starter.text)}
                    className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live Transcript Panel */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-sm font-semibold text-zinc-900">
                Live Conversation Transcript
              </h2>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTranscripts([])}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
                >
                  Clear
                </button>
              )}
            </div>

            {transcripts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
                <p className="text-sm font-medium text-zinc-700">
                  No conversation turns yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Start the live conversation and say “നമസ്കാരം” or ask anything
                  in Malayalam or English.
                </p>
              </div>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {transcripts.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border px-4 py-3 ${
                      item.role === "user"
                        ? "border-zinc-200 bg-zinc-50"
                        : "border-emerald-200/80 bg-emerald-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-1">
                      <span className="font-semibold text-zinc-800">
                        {item.role === "user" ? "You" : selectedVoice}
                      </span>
                      <span className="font-mono tabular-nums">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900">
                      {item.text}
                    </p>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Session Settings */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Conversation Persona
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Choose how the Malayalam voice partner responds during the call.
              </p>

              <div className="mt-3 space-y-2">
                {LIVE_PERSONAS.map((persona) => {
                  const active = selectedPersona === persona.id;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      disabled={callStatus === "connected"}
                      onClick={() => setSelectedPersona(persona.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors disabled:opacity-60 ${
                        active
                          ? "border-emerald-700 bg-emerald-50/40"
                          : "border-zinc-200 bg-white hover:bg-zinc-50"
                      }`}
                    >
                      <p className="text-xs font-semibold text-zinc-900">
                        {persona.label}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {persona.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-5 space-y-3">
              <label
                htmlFor="live-voice-select"
                className="block text-sm font-semibold text-zinc-900"
              >
                Live Voice
              </label>
              <select
                id="live-voice-select"
                disabled={callStatus === "connected"}
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-emerald-700 focus:bg-white focus:outline-none disabled:opacity-60"
              >
                {voices.slice(0, 80).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.display_name || v.id}
                    {v.gender ? ` (${v.gender})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-zinc-100 pt-5 space-y-2.5">
              <p className="text-sm font-semibold text-zinc-900">
                Response Pace
              </p>
              <div className="inline-flex w-full rounded-lg border border-zinc-200 bg-zinc-50 p-1">
                <button
                  type="button"
                  disabled={callStatus === "connected"}
                  onClick={() => setThinkingMode("fast")}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    thinkingMode === "fast"
                      ? "bg-white text-zinc-900 shadow-sm"
                      : "text-zinc-600"
                  }`}
                >
                  Fast Dialogue
                </button>
                <button
                  type="button"
                  disabled={callStatus === "connected"}
                  onClick={() => setThinkingMode("thoughtful")}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    thinkingMode === "thoughtful"
                      ? "bg-white text-zinc-900 shadow-sm"
                      : "text-zinc-600"
                  }`}
                >
                  Thoughtful Coaching
                </button>
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-5 space-y-2">
              <label
                htmlFor="live-custom-direction"
                className="block text-sm font-semibold text-zinc-900"
              >
                Custom Topic or Dialect Hint
              </label>
              <textarea
                id="live-custom-direction"
                rows={2}
                value={customDirection}
                onChange={(e) => setCustomDirection(e.target.value)}
                placeholder="e.g. Speak in Thrissur slang and discuss Onam sadya recipes"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
              {callStatus === "connected" && customDirection.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    wsRef.current?.send(
                      JSON.stringify({
                        systemInstruction: `Update direction: ${customDirection.trim()}`,
                      })
                    );
                  }}
                  className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  Apply Direction Mid-Call
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
