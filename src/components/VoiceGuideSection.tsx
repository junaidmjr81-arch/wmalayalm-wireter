import React from "react";

interface VoiceGuideSectionProps {
  onGoToMaker: () => void;
  onGoToLive: () => void;
}

export const VoiceGuideSection: React.FC<VoiceGuideSectionProps> = ({
  onGoToMaker,
  onGoToLive,
}) => {
  return (
    <section className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 md:text-4xl [text-wrap:balance]">
          Malayalam Voice Production Guide
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 md:text-base">
          Practical techniques for authentic Malayalam diction, pacing, and
          natural real-time voice conversations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <article className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-base font-semibold text-zinc-900">
            01. Write in Malayalam Script
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            For the cleanest Kerala pronunciation, use Malayalam Unicode script
            (മലയാളം). If you prefer typing in English or Manglish, use the
            Script Assistant to convert your draft before generating audio.
          </p>
        </article>

        <article className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-base font-semibold text-zinc-900">
            02. Control Pauses & Rhythm
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Commas create short natural breaths while full stops anchor sentence
            endings. In Expressive Studio mode, insert{" "}
            <code className="font-mono text-xs text-zinc-800">&lt;breath&gt;</code>{" "}
            or{" "}
            <code className="font-mono text-xs text-zinc-800">&lt;laugh&gt;</code>{" "}
            for lifelike dialogue phrasing.
          </p>
        </article>

        <article className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-base font-semibold text-zinc-900">
            03. Live Voice Conversations
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            In Live Conversation, speak directly into your microphone in
            Malayalam or Manglish. You can interrupt mid-sentence at any time
            just like a natural phone call, or choose Thoughtful Coaching mode
            for language practice.
          </p>
        </article>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onGoToMaker}
          className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
        >
          Open Voice Maker
        </button>
        <button
          type="button"
          onClick={onGoToLive}
          className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-50"
        >
          Try Live Conversation
        </button>
      </div>
    </section>
  );
};
