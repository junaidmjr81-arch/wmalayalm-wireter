import React, { useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  FEATURED_PERSONAS,
  SAMPLE_DIALOGUE_PRESET,
  SAMPLE_SCRIPTS,
  VOICE_STYLES,
} from "../data/presets";
import { DialogueLine, SavedClip, VoiceOption } from "../types/studio";
import { measureAudioDuration } from "../utils/audio";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface VoiceMakerStudioProps {
  voices: VoiceOption[];
  voicesLoading: boolean;
  onClipCreated: (clip: SavedClip) => void;
  onJumpToLive: (voiceName: string) => void;
}

export const VoiceMakerStudio: React.FC<VoiceMakerStudioProps> = ({
  voices,
  voicesLoading,
  onClipCreated,
  onJumpToLive,
}) => {
  const [mode, setMode] = useState<"single" | "dialogue">("single");
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>("meera");
  const [voiceName, setVoiceName] = useState<string>("Kore");
  const [styleId, setStyleId] = useState<string>("warm");
  const [customStyle, setCustomStyle] = useState<string>(
    VOICE_STYLES[0].prompt
  );
  const [expressiveModel, setExpressiveModel] = useState<boolean>(true);
  const [voiceSearch, setVoiceSearch] = useState<string>("");
  const [genderFilter, setGenderFilter] = useState<"all" | "female" | "male">(
    "all"
  );

  // Single speaker script
  const [scriptText, setScriptText] = useState<string>(
    FEATURED_PERSONAS[0].sampleText
  );

  // Dual speaker dialogue
  const [speakerAName, setSpeakerAName] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerA.name
  );
  const [speakerAVoice, setSpeakerAVoice] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerA.voiceName
  );
  const [speakerAStyle, setSpeakerAStyle] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerA.style
  );
  const [speakerBName, setSpeakerBName] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerB.name
  );
  const [speakerBVoice, setSpeakerBVoice] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerB.voiceName
  );
  const [speakerBStyle, setSpeakerBStyle] = useState<string>(
    SAMPLE_DIALOGUE_PRESET.speakerB.style
  );
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>(
    SAMPLE_DIALOGUE_PRESET.lines
  );

  // Malayalam Script Assistant
  const [assistantPrompt, setAssistantPrompt] = useState<string>("");
  const [isWritingScript, setIsWritingScript] = useState<boolean>(false);
  const [scriptHelperInfo, setScriptHelperInfo] = useState<{
    transliteration?: string;
    englishSummary?: string;
  } | null>(null);

  // Synthesis & playback state
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<{
    url: string;
    title: string;
    subtitle: string;
  } | null>(null);

  // Image error fallback tracking
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>(
    {}
  );

  const handleSelectPersona = (personaId: string) => {
    const persona = FEATURED_PERSONAS.find((p) => p.id === personaId);
    if (!persona) return;
    setSelectedPersonaId(persona.id);
    setVoiceName(persona.voiceName);
    setCustomStyle(persona.stylePrompt);
    if (mode === "single" && !scriptText.trim()) {
      setScriptText(persona.sampleText);
    }
  };

  const handleStylePreset = (id: string) => {
    setStyleId(id);
    const found = VOICE_STYLES.find((s) => s.id === id);
    if (found) setCustomStyle(found.prompt);
  };

  const handleWriteMalayalamScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistantPrompt.trim()) return;
    setErrorMsg(null);
    setIsWritingScript(true);

    try {
      const res = await fetch("/api/malayalam/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: assistantPrompt,
          mode,
          tone: customStyle,
          speakerA: speakerAName,
          speakerB: speakerBName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate Malayalam script.");
      }

      if (mode === "single") {
        if (data.script) setScriptText(data.script);
        setScriptHelperInfo({
          transliteration: data.transliteration,
          englishSummary: data.englishSummary,
        });
      } else if (Array.isArray(data.lines) && data.lines.length > 0) {
        setDialogueLines(
          data.lines.map(
            (
              l: { speaker: string; text: string; style?: string },
              idx: number
            ) => ({
              id: `gen-${Date.now()}-${idx}`,
              speaker: l.speaker === speakerBName ? speakerBName : speakerAName,
              text: l.text,
              style: l.style || "Natural",
            })
          )
        );
        setScriptHelperInfo({
          englishSummary: data.englishSummary,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to write Malayalam script."
      );
    } finally {
      setIsWritingScript(false);
    }
  };

  const handleGenerateVoice = async () => {
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const payload =
        mode === "single"
          ? {
              mode: "single",
              text: scriptText,
              voiceName,
              style: customStyle,
              expressive: expressiveModel,
            }
          : {
              mode: "dialogue",
              speakerA: {
                name: speakerAName.trim() || "Meera",
                voiceName: speakerAVoice,
                style: speakerAStyle,
              },
              speakerB: {
                name: speakerBName.trim() || "Arjun",
                voiceName: speakerBVoice,
                style: speakerBStyle,
              },
              lines: dialogueLines,
            };

      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Voice generation failed.");
      }

      const dataUrl = `data:${data.mimeType || "audio/wav"};base64,${
        data.audioBase64
      }`;
      const durationSec = await measureAudioDuration(dataUrl);

      const selectedPersona = FEATURED_PERSONAS.find(
        (p) => p.voiceName === voiceName
      );
      const voiceLabel =
        mode === "single"
          ? selectedPersona
            ? `${selectedPersona.name} (${voiceName})`
            : voiceName
          : `${speakerAName} & ${speakerBName}`;

      const styleLabel =
        mode === "single"
          ? expressiveModel
            ? "Expressive Studio"
            : "Standard Fast"
          : "Dual-Speaker Dialogue";

      const title =
        mode === "single"
          ? scriptText.trim().slice(0, 46) +
            (scriptText.trim().length > 46 ? "…" : "")
          : `${speakerAName} & ${speakerBName} Dialogue`;

      setGeneratedAudio({
        url: dataUrl,
        title,
        subtitle: `${voiceLabel} · ${styleLabel}`,
      });

      onClipCreated({
        id: `clip-${Date.now()}`,
        title,
        mode,
        voiceLabel,
        styleLabel,
        scriptPreview:
          mode === "single"
            ? scriptText.trim()
            : dialogueLines.map((l) => `${l.speaker}: ${l.text}`).join(" / "),
        audioDataUrl: dataUrl,
        durationSec,
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to synthesize voice."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const addDialogueTurn = () => {
    const nextSpeaker =
      dialogueLines.length % 2 === 0 ? speakerAName : speakerBName;
    setDialogueLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        speaker: nextSpeaker,
        text: "",
        style: "Natural",
      },
    ]);
  };

  const updateDialogueTurn = (
    id: string,
    patch: Partial<DialogueLine>
  ) => {
    setDialogueLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, ...patch } : line))
    );
  };

  const removeDialogueTurn = (id: string) => {
    setDialogueLines((prev) =>
      prev.length > 1 ? prev.filter((line) => line.id !== id) : prev
    );
  };

  const filteredVoices = voices.filter((v) => {
    const matchesGender =
      genderFilter === "all" ||
      (v.gender ?? "").toLowerCase() === genderFilter;
    const query = voiceSearch.trim().toLowerCase();
    const matchesQuery =
      !query ||
      v.display_name.toLowerCase().includes(query) ||
      v.id.toLowerCase().includes(query) ||
      (v.description ?? "").toLowerCase().includes(query);
    return matchesGender && matchesQuery;
  });

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 md:text-4xl [text-wrap:balance]">
            Malayalam Voice Studio
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 md:text-base">
            Write in Malayalam, Manglish, or English and generate natural Kerala
            voiceovers or two-speaker podcasts ready for download.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white p-1 shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === "single"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            Single Voiceover
          </button>
          <button
            type="button"
            onClick={() => setMode("dialogue")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === "dialogue"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            Dual-Speaker Dialogue
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Main Workbench */}
        <div className="lg:col-span-7 space-y-6">
          {/* Malayalam Script Writer */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Malayalam Script Assistant
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Type a topic, English sentence, or Manglish (e.g. “Innathe
                  weather report”) to write natural Malayalam script.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleWriteMalayalamScript}
              className="mt-4 flex flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                value={assistantPrompt}
                onChange={(e) => setAssistantPrompt(e.target.value)}
                placeholder="e.g. Welcome listeners to our Kochi food podcast..."
                className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isWritingScript || !assistantPrompt.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isWritingScript ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-emerald-700" />
                )}
                Write in Malayalam
              </button>
            </form>

            {scriptHelperInfo && (
              <div className="mt-4 border-t border-zinc-100 pt-3 text-xs text-zinc-600 space-y-1">
                {scriptHelperInfo.transliteration && (
                  <p>
                    <span className="font-medium text-zinc-800">
                      Pronunciation guide:{" "}
                    </span>
                    {scriptHelperInfo.transliteration}
                  </p>
                )}
                {scriptHelperInfo.englishSummary && (
                  <p>
                    <span className="font-medium text-zinc-800">
                      Meaning:{" "}
                    </span>
                    {scriptHelperInfo.englishSummary}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Script Editor */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            {mode === "single" ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <label
                    htmlFor="malayalam-script"
                    className="text-sm font-semibold text-zinc-900"
                  >
                    Malayalam Script (മലയാളം)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SAMPLE_SCRIPTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setScriptText(sample.text);
                          setScriptHelperInfo(null);
                        }}
                        className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap"
                      >
                        {sample.title}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  id="malayalam-script"
                  rows={6}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder="ഇവിടെ മലയാളം വാചകങ്ങൾ എഴുതുക..."
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-xs text-zinc-500">
                    <span className="font-mono tabular-nums">
                      {scriptText.length} chars
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        setScriptText((prev) => `${prev.trim()} <breath> `)
                      }
                      disabled={!expressiveModel}
                      className="text-zinc-600 hover:text-zinc-900 disabled:opacity-40"
                    >
                      + Insert breath pause
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expressiveModel}
                      onChange={(e) => setExpressiveModel(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 accent-emerald-700"
                    />
                    Expressive Studio voice
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Two-Speaker Malayalam Dialogue
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Pair two distinct voices for podcasts, interviews, or
                      conversational skits.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addDialogueTurn}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Turn
                  </button>
                </div>

                <div className="space-y-3">
                  {dialogueLines.map((line, index) => (
                    <div
                      key={line.id}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-zinc-400 tabular-nums">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <select
                            value={line.speaker}
                            onChange={(e) =>
                              updateDialogueTurn(line.id, {
                                speaker: e.target.value,
                              })
                            }
                            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-900 focus:border-emerald-700 focus:outline-none"
                          >
                            <option value={speakerAName}>{speakerAName}</option>
                            <option value={speakerBName}>{speakerBName}</option>
                          </select>
                          <input
                            type="text"
                            value={line.style}
                            onChange={(e) =>
                              updateDialogueTurn(line.id, {
                                style: e.target.value,
                              })
                            }
                            placeholder="Tone (e.g. Warm)"
                            className="w-32 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 focus:border-emerald-700 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDialogueTurn(line.id)}
                          aria-label="Remove turn"
                          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={line.text}
                        onChange={(e) =>
                          updateDialogueTurn(line.id, { text: e.target.value })
                        }
                        placeholder="മലയാളം സംഭാഷണം ഇവിടെ എഴുതുക..."
                        className="w-full rounded-md border border-zinc-200 bg-white p-2.5 text-sm leading-relaxed text-zinc-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-5">
              <button
                type="button"
                onClick={handleGenerateVoice}
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Synthesizing Malayalam Audio…
                  </>
                ) : (
                  "Generate Malayalam Voice"
                )}
              </button>

              <button
                type="button"
                onClick={() => onJumpToLive(voiceName)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-emerald-700 whitespace-nowrap"
              >
                <Mic className="h-3.5 w-3.5" />
                Talk live with {voiceName} instead
              </button>
            </div>
          </div>

          {generatedAudio && (
            <AudioPlayerBar
              audioUrl={generatedAudio.url}
              title={generatedAudio.title}
              subtitle={generatedAudio.subtitle}
              downloadFileName={`swaram-${mode}-${Date.now()}.wav`}
            />
          )}
        </div>

        {/* Right Column: Voice Casting & Direction */}
        <aside className="lg:col-span-5 space-y-6">
          {mode === "single" ? (
            <>
              {/* Featured Studio Personas */}
              <div className="rounded-xl border border-zinc-200 bg-white p-6">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Featured Malayalam Voice Personas
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Select a curated studio voice profile or browse the full
                  voice catalog below.
                </p>

                <div className="mt-4 space-y-3">
                  {FEATURED_PERSONAS.map((persona) => {
                    const selected =
                      selectedPersonaId === persona.id &&
                      voiceName === persona.voiceName;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => handleSelectPersona(persona.id)}
                        className={`flex w-full items-center gap-3.5 rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? "border-emerald-700 bg-emerald-50/40"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        }`}
                      >
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                          {!failedAvatars[persona.id] ? (
                            <img
                              src={persona.avatarUrl}
                              alt={`${persona.name} studio voice artist portrait`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedAvatars((prev) => ({
                                  ...prev,
                                  [persona.id]: true,
                                }))
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-zinc-200 text-sm font-semibold text-zinc-700">
                              {persona.name[0]}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-zinc-900 truncate">
                              {persona.name} · {persona.malayalamName}
                            </span>
                            <span className="font-mono text-xs text-zinc-500 shrink-0">
                              {persona.voiceName}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-zinc-500">
                            {persona.role}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Style & Full Catalog */}
              <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Delivery Style & Tone
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {VOICE_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => handleStylePreset(style.id)}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          styleId === style.id
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={customStyle}
                    onChange={(e) => setCustomStyle(e.target.value)}
                    placeholder="Custom delivery prompt..."
                    className="mt-3 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="border-t border-zinc-100 pt-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-semibold text-zinc-900">
                      Voice Catalog
                    </h3>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {voicesLoading ? "Loading…" : `${filteredVoices.length} voices`}
                    </span>
                  </div>

                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={voiceSearch}
                      onChange={(e) => setVoiceSearch(e.target.value)}
                      placeholder="Filter voice name or timbre..."
                      className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                    />
                    <select
                      value={genderFilter}
                      onChange={(e) =>
                        setGenderFilter(
                          e.target.value as "all" | "female" | "male"
                        )
                      }
                      aria-label="Filter voice gender"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 focus:border-emerald-700 focus:outline-none"
                    >
                      <option value="all">All</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                    </select>
                  </div>

                  <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                    {filteredVoices.slice(0, 40).map((voice) => {
                      const active = voiceName === voice.id;
                      return (
                        <button
                          key={voice.id}
                          type="button"
                          onClick={() => {
                            setVoiceName(voice.id);
                            setSelectedPersonaId("");
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? "bg-emerald-50 text-emerald-900 font-semibold"
                              : "bg-white text-zinc-700 hover:bg-zinc-50"
                          }`}
                        >
                          <span className="truncate">{voice.display_name || voice.id}</span>
                          <span className="text-zinc-400 shrink-0">
                            {[voice.gender, voice.pitch]
                              .filter(Boolean)
                              .join(" · ") || "Preset"}
                          </span>
                        </button>
                      );
                    })}
                    {filteredVoices.length === 0 && (
                      <p className="px-3 py-4 text-center text-xs text-zinc-500">
                        No matching voices found.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Dual Speaker Casting */
            <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Speaker Casting
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Assign voices and acting directions to both speakers.
                </p>
              </div>

              <div className="space-y-3 border-b border-zinc-100 pb-5">
                <p className="text-xs font-semibold text-zinc-700">
                  Speaker 1
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={speakerAName}
                    onChange={(e) => setSpeakerAName(e.target.value)}
                    placeholder="Speaker 1 Name"
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                  <select
                    value={speakerAVoice}
                    onChange={(e) => setSpeakerAVoice(e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {voices.slice(0, 50).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.display_name || v.id}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={speakerAStyle}
                  onChange={(e) => setSpeakerAStyle(e.target.value)}
                  placeholder="Acting style"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-zinc-700">
                  Speaker 2
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={speakerBName}
                    onChange={(e) => setSpeakerBName(e.target.value)}
                    placeholder="Speaker 2 Name"
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                  <select
                    value={speakerBVoice}
                    onChange={(e) => setSpeakerBVoice(e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {voices.slice(0, 50).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.display_name || v.id}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={speakerBStyle}
                  onChange={(e) => setSpeakerBStyle(e.target.value)}
                  placeholder="Acting style"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
