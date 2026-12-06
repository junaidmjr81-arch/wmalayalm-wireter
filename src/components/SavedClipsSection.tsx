import React, { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { SavedClip } from "../types/studio";
import { formatDuration } from "../utils/audio";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface SavedClipsSectionProps {
  clips: SavedClip[];
  onDeleteClip: (id: string) => void;
  onGoToMaker: () => void;
}

export const SavedClipsSection: React.FC<SavedClipsSectionProps> = ({
  clips,
  onDeleteClip,
  onGoToMaker,
}) => {
  const [activeClipId, setActiveClipId] = useState<string | null>(
    clips[0]?.id ?? null
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filtered = clips.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      c.scriptPreview.toLowerCase().includes(q) ||
      c.voiceLabel.toLowerCase().includes(q)
    );
  });

  const activeClip =
    filtered.find((c) => c.id === activeClipId) ?? filtered[0] ?? null;

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 md:text-4xl [text-wrap:balance]">
            Saved Malayalam Clips
          </h1>
          <p className="mt-2 text-sm text-zinc-600 md:text-base">
            Listen back to generated voiceovers and export lossless WAV files.
          </p>
        </div>

        {clips.length > 0 && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clips or scripts…"
            className="w-full max-w-xs rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-700 focus:outline-none"
          />
        )}
      </div>

      {clips.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-zinc-900">
            No Malayalam voice clips yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-500">
            Synthesize a voiceover or two-speaker dialogue in the Voice Maker to
            save and compare takes here.
          </p>
          <button
            type="button"
            onClick={onGoToMaker}
            className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Create First Voice Clip
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {activeClip && (
            <AudioPlayerBar
              audioUrl={activeClip.audioDataUrl}
              title={activeClip.title}
              subtitle={`${activeClip.voiceLabel} · ${activeClip.styleLabel}`}
              downloadFileName={`swaram-${activeClip.id}.wav`}
            />
          )}

          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            {filtered.map((clip) => {
              const isSelected = activeClip?.id === clip.id;
              return (
                <div
                  key={clip.id}
                  onClick={() => setActiveClipId(clip.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveClipId(clip.id);
                    }
                  }}
                  className={`flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between cursor-pointer ${
                    isSelected ? "bg-emerald-50/40" : "hover:bg-zinc-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-zinc-900">
                      {clip.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {clip.voiceLabel} · {clip.styleLabel} ·{" "}
                      <span className="font-mono tabular-nums">
                        {formatDuration(clip.durationSec)}
                      </span>{" "}
                      ·{" "}
                      <span className="font-mono tabular-nums">
                        {clip.createdAt}
                      </span>
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <a
                      href={clip.audioDataUrl}
                      download={`swaram-${clip.id}.wav`}
                      aria-label={`Download ${clip.title}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      WAV
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteClip(clip.id)}
                      aria-label={`Delete ${clip.title}`}
                      className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-zinc-500">
                No saved clips match your search.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
