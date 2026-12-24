export const VOICE_STORAGE_KEY = "synthetix_voice_preset_v1";

export const VOICE_PRESETS = [
  {
    id: "auto",
    label: "Auto (Best Match)",
    desc: "User ki language ke hisab se best voice apne-आप",
    langs: ["hi-IN", "en-IN", "en-US"],
    pitch: 1.0,
    rate: 1.0,
    gender: "auto",
  },
  {
    id: "aria-f",
    label: "Aria (Clear Female)",
    desc: "Natural female voice, English & Hindi fallback",
    langs: ["en-IN", "en-US", "hi-IN"],
    pitch: 1.06,
    rate: 1.0,
    gender: "female",
  },
  {
    id: "aarav-m",
    label: "Aarav (Warm Male)",
    desc: "Calm male voice, Indian/Global fallback",
    langs: ["en-IN", "hi-IN", "en-US"],
    pitch: 0.94,
    rate: 0.98,
    gender: "male",
  },
  {
    id: "kavya-hi",
    label: "Kavya (Hindi / Hinglish)",
    desc: "Hindi & Hinglish ke liye natural voice",
    langs: ["hi-IN", "hi", "en-IN"],
    pitch: 1.04,
    rate: 0.98,
    gender: "female",
  },
];

export function detectLanguageLocale(text = "") {
  const s = String(text || "").trim();
  if (!s) return "en-IN";
  if (/[\u0900-\u097F]/.test(s)) return "hi-IN";

  const lower = s.toLowerCase();
  const hindiWords = [
    "kya", "hai", "hain", "nahi", "kaise", "kyun", "kahan", "kab",
    "mera", "meri", "tum", "aap", "batao", "karo", "chahiye", "bhai",
    "acha", "theek", "samjho", "bhasha", "awaaz",
  ];
  const tokens = lower.split(/[^a-z]+/).filter(Boolean);
  const hits = tokens.filter((t) => hindiWords.includes(t)).length;
  if (hits >= 2) return "hi-IN";

  return "en-IN";
}

function scoreVoice(voice, targetLang, gender = "auto") {
  if (!voice) return -999;
  const vLang = (voice.lang || "").toLowerCase();
  const tLang = (targetLang || "en-IN").toLowerCase();
  const tPrefix = tLang.split("-")[0];
  const name = (voice.name || "").toLowerCase();

  let score = 0;
  if (vLang === tLang) score += 100;
  else if (vLang.startsWith(tPrefix)) score += 70;
  else if (vLang.startsWith("en")) score += 25;

  if (/natural|neural|online|enhanced|wavenet|studio|google/.test(name)) score += 35;
  if (/compact|espeak|robot/.test(name)) score -= 30;

  if (gender === "female" && /female|woman|aria|kavya|heera|aditi|samantha|zira/.test(name)) {
    score += 20;
  }
  if (gender === "male" && /male|man|aarav|ravi|prabhat|daniel|david|alex/.test(name)) {
    score += 20;
  }

  return score;
}

export function getVoicePreset(presetId = "auto") {
  return VOICE_PRESETS.find((p) => p.id === presetId) || VOICE_PRESETS[0];
}

export function pickBrowserVoice(presetOrId = "auto", contextText = "") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const preset =
    typeof presetOrId === "string" ? getVoicePreset(presetOrId) : presetOrId || VOICE_PRESETS[0];

  const detectedLang = detectLanguageLocale(contextText);
  const candidates =
    preset.id === "auto"
      ? [detectedLang, ...preset.langs.filter((l) => l !== detectedLang)]
      : [...(preset.langs || []), detectedLang, "en-US"];

  let bestVoice = null;
  let bestScore = -9999;

  for (const lang of candidates) {
    for (const v of voices) {
      const s = scoreVoice(v, lang, preset.gender);
      if (s > bestScore) {
        bestScore = s;
        bestVoice = v;
      }
    }
    if (bestScore >= 100) break;
  }

  return bestVoice || voices[0];
}

export function loadSavedVoiceId() {
  if (typeof window === "undefined") return "auto";
  try {
    return window.localStorage.getItem(VOICE_STORAGE_KEY) || "auto";
  } catch {
    return "auto";
  }
}

export function saveVoiceId(presetId) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, presetId || "auto");
  } catch {}
}

export function speakWithPreset(text, presetId = "auto", contextText = "", extra = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const clean = String(text || "").trim();
  if (!clean) return null;

  const preset = getVoicePreset(presetId);
  const synth = window.speechSynthesis;

  try {
    synth.cancel();
  } catch {}

  const utter = new SpeechSynthesisUtterance(clean);
  const voice = pickBrowserVoice(preset, contextText || clean);

  if (voice) {
    utter.voice = voice;
    utter.lang = voice.lang || detectLanguageLocale(contextText || clean);
  } else {
    utter.lang = detectLanguageLocale(contextText || clean);
  }

  utter.pitch = extra.pitch ?? preset.pitch ?? 1.0;
  utter.rate = extra.rate ?? preset.rate ?? 1.0;

  if (extra.onStart) utter.onstart = extra.onStart;
  if (extra.onEnd) utter.onend = extra.onEnd;
  if (extra.onError) utter.onerror = extra.onError;

  synth.speak(utter);
  return utter;
}
