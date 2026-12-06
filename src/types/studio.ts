export interface VoiceOption {
  id: string;
  display_name: string;
  description?: string;
  gender?: string;
  language_code?: string;
  accent?: string;
  pitch?: string;
}

export interface FeaturedPersona {
  id: string;
  name: string;
  malayalamName: string;
  role: string;
  voiceName: string;
  stylePrompt: string;
  avatarUrl: string;
  sampleText: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
  style: string;
}

export interface SavedClip {
  id: string;
  title: string;
  mode: "single" | "dialogue";
  voiceLabel: string;
  styleLabel: string;
  scriptPreview: string;
  audioDataUrl: string;
  durationSec: number;
  createdAt: string;
}

export interface LiveTranscriptItem {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}
