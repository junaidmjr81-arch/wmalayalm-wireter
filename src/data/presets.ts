import { FeaturedPersona, VoiceOption } from "../types/studio";

export const FEATURED_PERSONAS: FeaturedPersona[] = [
  {
    id: "meera",
    name: "Meera",
    malayalamName: "മീര",
    role: "Storyteller & Narration",
    voiceName: "Kore",
    stylePrompt: "Warm, poetic, gentle storytelling pace in natural Kerala Malayalam",
    avatarUrl: "/src/assets/images/voice_persona_meera_1796491074804.jpg",
    sampleText:
      "മഴ പെയ്യുന്ന ഒരു സായാഹ്നത്തിൽ, കായൽത്തീരത്തെ ആ ചെറിയ വള്ളം പതിയെ അലകളിൽ ആടിക്കൊണ്ടിരുന്നു.",
  },
  {
    id: "arjun",
    name: "Arjun",
    malayalamName: "അർജുൻ",
    role: "Broadcast & Documentary",
    voiceName: "Charon",
    stylePrompt: "Composed, articulate broadcast narrator with crisp Malayalam diction",
    avatarUrl: "/src/assets/images/voice_persona_arjun_1796491075248.jpg",
    sampleText:
      "നമസ്കാരം, ഇന്നത്തെ പ്രധാന വാർത്തകളിലേക്കും കേരളത്തിലെ സാംസ്കാരിക വിശേഷങ്ങളിലേക്കും സ്വാഗതം.",
  },
  {
    id: "lakshmi",
    name: "Lakshmi",
    malayalamName: "ലക്ഷ്മി",
    role: "Conversational & Podcast",
    voiceName: "Zephyr",
    stylePrompt: "Bright, friendly, modern conversational Malayalam podcaster",
    avatarUrl: "/src/assets/images/voice_persona_lakshmi_1796491075419.jpg",
    sampleText:
      "ഹായ് കൂട്ടുകാരേ! ഇന്ന് നമ്മൾ സംസാരിക്കാൻ പോകുന്നത് നമ്മുടെ നാട്ടിലെ രുചികരമായ ഭക്ഷണങ്ങളെ കുറിച്ചാണ്.",
  },
];

export const FALLBACK_VOICES: VoiceOption[] = [
  {
    id: "Kore",
    display_name: "Kore",
    description: "Warm, balanced female voice suited for narration",
    gender: "female",
  },
  {
    id: "Zephyr",
    display_name: "Zephyr",
    description: "Bright, natural conversational voice",
    gender: "female",
  },
  {
    id: "Charon",
    display_name: "Charon",
    description: "Deep, steady documentary and news voice",
    gender: "male",
  },
  {
    id: "Puck",
    display_name: "Puck",
    description: "Energetic, expressive male voice",
    gender: "male",
  },
  {
    id: "Fenrir",
    display_name: "Fenrir",
    description: "Rich, resonant dramatic voice",
    gender: "male",
  },
  {
    id: "Aoede",
    display_name: "Aoede",
    description: "Clear, melodic storytelling voice",
    gender: "female",
  },
];

export const VOICE_STYLES = [
  {
    id: "warm",
    label: "Warm Storytelling",
    prompt: "Warm, gentle, expressive Malayalam storytelling cadence",
  },
  {
    id: "conversational",
    label: "Everyday Kochi",
    prompt: "Relaxed, natural everyday conversational Malayalam tone",
  },
  {
    id: "news",
    label: "News Broadcast",
    prompt: "Crisp, clear, authoritative Malayalam news anchor delivery",
  },
  {
    id: "calm",
    label: "Calm & Meditative",
    prompt: "Soft, unhurried, soothing Malayalam voice with gentle pauses",
  },
  {
    id: "promo",
    label: "Upbeat Promo",
    prompt: "Cheerful, energetic, inviting commercial Malayalam voiceover",
  },
];

export const SAMPLE_SCRIPTS = [
  {
    id: "backwaters",
    title: "Monsoon Backwaters",
    text: "മഴ പെയ്യുന്ന ഒരു സായാഹ്നത്തിൽ, കായൽത്തീരത്തെ ആ ചെറിയ വള്ളം പതിയെ അലകളിൽ ആടിക്കൊണ്ടിരുന്നു. തെങ്ങോലകളിൽ തട്ടുന്ന തണുത്ത കാറ്റും ചായക്കടയിലെ ചൂടുള്ള സുലൈമാനിയും മനസ്സിന് വല്ലാത്തൊരു ശാന്തത നൽകുന്നു.",
  },
  {
    id: "greeting",
    title: "Warm Welcome",
    text: "നമസ്കാരം! സ്വരം സ്റ്റുഡിയോയിലേക്ക് സ്വാഗതം. നിങ്ങളുടെ ആശയങ്ങൾ മനോഹരമായ മലയാളം ശബ്ദങ്ങളായി ഇവിടെ കേൾക്കാം.",
  },
  {
    id: "news",
    title: "Morning Bulletin",
    text: "പ്രധാന വാർത്തകൾ വായിക്കുന്നത് അർജുൻ. സംസ്ഥാനത്ത് ഇന്ന് പൊതുവെ പ്രസന്നമായ കാലാവസ്ഥയായിരിക്കും എന്ന് കാലാവസ്ഥാ നിരീക്ഷണ കേന്ദ്രം അറിയിച്ചു.",
  },
  {
    id: "poetry",
    title: "Poetic Reflection",
    text: "ഓരോ പ്രഭാതവും പുതിയൊരു പ്രതീക്ഷയാണ്. കടന്നുപോയ ഇന്നലെകളെ പുഞ്ചിരിയോടെ ഓർത്ത്, നമുക്ക് പുതിയ ദിവസത്തിലേക്ക് നടക്കാം.",
  },
];

export const SAMPLE_DIALOGUE_PRESET = {
  speakerA: {
    name: "Meera",
    voiceName: "Kore",
    style: "Warm, curious podcast host",
  },
  speakerB: {
    name: "Arjun",
    voiceName: "Charon",
    style: "Cheerful, thoughtful guest",
  },
  lines: [
    {
      id: "line-1",
      speaker: "Meera",
      text: "നമസ്കാരം അർജുൻ! <breath> ഇന്ന് നമ്മൾ സംസാരിക്കുന്നത് പഴയ മലയാളം പാട്ടുകളെ കുറിച്ചാണ്.",
      style: "Warm, welcoming",
    },
    {
      id: "line-2",
      speaker: "Arjun",
      text: "നമസ്കാരം മീര! സത്യം പറഞ്ഞാൽ, മഴക്കാലത്ത് ആ പഴയ മെലഡികൾ കേൾക്കുന്ന സുഖം വേറെ തന്നെയാണ്.",
      style: "Nostalgic, enthusiastic",
    },
    {
      id: "line-3",
      speaker: "Meera",
      text: "<laugh> അതെ, ഒരു കപ്പ് ചൂട് ചായയും കൂടിയുണ്ടെങ്കിൽ പിന്നെ ഒന്നും വേണ്ട!",
      style: "Lighthearted, smiling",
    },
  ],
};

export const LIVE_PERSONAS = [
  {
    id: "companion",
    label: "Malayalam Companion",
    description: "Natural everyday Malayalam conversation about Kerala, culture, or daily life.",
  },
  {
    id: "tutor",
    label: "Malayalam Tutor",
    description: "Patient speaking coach to practice pronunciation, phrases, and polite expressions.",
  },
  {
    id: "storyteller",
    label: "Kerala Storyteller",
    description: "Interactive folk tales, bedtime stories, and literary narration in Malayalam.",
  },
  {
    id: "news",
    label: "Cultural Host",
    description: "Crisp, articulate discussions on cinema, music, literature, and Kerala current affairs.",
  },
];

export const LIVE_STARTER_PROMPTS = [
  {
    label: "Greet in Malayalam",
    text: "നമസ്കാരം! എനിക്ക് മലയാളത്തിൽ സംസാരിക്കാൻ ആഗ്രഹമുണ്ട്. സുഖമാണോ?",
  },
  {
    label: "Tell a short Kerala story",
    text: "കേരളത്തിലെ ഒരു മഴക്കാല ഓർമ്മയെ കുറിച്ച് ചെറിയൊരു കഥ മലയാളത്തിൽ പറയൂ.",
  },
  {
    label: "Teach polite phrases",
    text: "ദൈനംദിന സംഭാഷണത്തിൽ ഉപയോഗിക്കുന്ന 3 മനോഹരമായ മലയാളം വാചകങ്ങൾ എന്നെ പഠിപ്പിക്കൂ.",
  },
];
