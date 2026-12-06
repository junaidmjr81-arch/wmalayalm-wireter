import { useEffect, useState } from "react";
import { LiveConversationStudio } from "./components/LiveConversationStudio";
import { SavedClipsSection } from "./components/SavedClipsSection";
import { StudioView, TopBar } from "./components/TopBar";
import { VoiceGuideSection } from "./components/VoiceGuideSection";
import { VoiceMakerStudio } from "./components/VoiceMakerStudio";
import { FALLBACK_VOICES } from "./data/presets";
import { SavedClip, VoiceOption } from "./types/studio";

const STORAGE_KEY = "swaram_saved_clips_v1";

export default function App() {
  const [activeView, setActiveView] = useState<StudioView>("maker");
  const [voices, setVoices] = useState<VoiceOption[]>(FALLBACK_VOICES);
  const [voicesLoading, setVoicesLoading] = useState<boolean>(true);
  const [liveInitialVoice, setLiveInitialVoice] = useState<string>("Zephyr");
  const [savedClips, setSavedClips] = useState<SavedClip[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedClip[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/voices")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data.voices) && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {
        // Keep curated fallback voices if voice catalog request fails
      })
      .finally(() => {
        if (!cancelled) setVoicesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistClips = (next: SavedClip[]) => {
    setSavedClips(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 8)));
    } catch {
      // Ignore storage quota errors for large WAV data URLs
    }
  };

  const handleClipCreated = (clip: SavedClip) => {
    persistClips([clip, ...savedClips]);
  };

  const handleDeleteClip = (id: string) => {
    persistClips(savedClips.filter((c) => c.id !== id));
  };

  const handleJumpToLive = (voiceName: string) => {
    setLiveInitialVoice(voiceName);
    setActiveView("live");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-zinc-900">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        clipCount={savedClips.length}
      />

      <main className="flex-1">
        {activeView === "maker" && (
          <VoiceMakerStudio
            voices={voices}
            voicesLoading={voicesLoading}
            onClipCreated={handleClipCreated}
            onJumpToLive={handleJumpToLive}
          />
        )}
        {activeView === "live" && (
          <LiveConversationStudio
            voices={voices}
            initialVoice={liveInitialVoice}
          />
        )}
        {activeView === "clips" && (
          <SavedClipsSection
            clips={savedClips}
            onDeleteClip={handleDeleteClip}
            onGoToMaker={() => setActiveView("maker")}
          />
        )}
        {activeView === "guide" && (
          <VoiceGuideSection
            onGoToMaker={() => setActiveView("maker")}
            onGoToLive={() => setActiveView("live")}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-zinc-500">
          <span>Swaram · Malayalam Voice Studio</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView("maker")}
              className="hover:text-zinc-900"
            >
              Voice Maker
            </button>
            <button
              type="button"
              onClick={() => setActiveView("live")}
              className="hover:text-zinc-900"
            >
              Live Conversation
            </button>
            <button
              type="button"
              onClick={() => setActiveView("guide")}
              className="hover:text-zinc-900"
            >
              Voice Guide
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
