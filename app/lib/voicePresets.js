export const VOICE_STORAGE_KEY = "synthetix_voice_v2";

export const VOICE_PRESETS = [
  {
    id: "auto-smart",
    label: "Auto (Language Match)",
    desc: "Hindi/Devanagari या English के हिसाब से best voice चुनता है",
    lang: "auto",
    pitch: 1.02,
    rate: 1.02,
    prefer: ["google", "natural", "neural", "hi-in", "en-in", "en-us"],
  },
  {
    id: "ananya-hi",
    label: "Ananya (Hindi Soft)",
    desc: "Natural Hindi female tone",
    lang: "hi-IN",
    pitch: 1.12,
    rate: 0.98,
    prefer: ["hi-in", "hindi", "google हिन्दी", "lekha", "swara"],
  },
  {
    id: "kabir-hi",
    label: "Kabir (Hindi Deep)",
    desc: "Calm Hindi male tone",
    lang: "hi-IN",
    pitch: 0.88,
    rate: 0.97,
    prefer: ["hi-in", "hindi", "rishi", "prabhat"],
  },
  {
    id: "aria-en",
    label: "Aria (English Crisp)",
    desc: "Clear English voice",
    lang: "en-US",
    pitch: 1.06,
    rate: 1.04,
    prefer: ["en-gb", "en-in", "en-us", "samantha", "aria", "google uk english"],
  },
  {
    id: "orion-en",
    label: "Orion (Studio Calm)",
    desc: "Balanced low-pitch voice",
    lang: "en-IN",
    pitch: 0.9,
    rate: 1.0,
    prefer: ["en-in", "en-us", "daniel", "guy"],
  },
];

export function loadVoiceId() {
  if (typeof window === "undefined") return "auto-smart";
  try {
    return window.localStorage.getItem(VOICE_STORAGE_KEY) || "auto-smart";
  } catch {
    return "auto-smart";
  }
}

export function saveVoiceId(id) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, id);
  } catch {}
}

export function detectLangFromText(text = "") {
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/\b(kya|kaise|hai|hain|nahi|karo|batao|acha|thik|mera|tum)\b/i.test(text)) {
    return "hi-IN";
  }
  return "en-US";
}

function scoreVoice(voice, preset, targetLang) {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  const prefix = targetLang.slice(0, 2).toLowerCase();
  let score = 0;

  if (lang === targetLang.toLowerCase()) score += 50;
  else if (lang.startsWith(prefix)) score += 30;
  if (lang.includes("-in")) score += 12;
  if (name.includes("natural") || name.includes("neural") || name.includes("google")) score += 18;
  if (voice.localService) score += 4;

  (preset.prefer || []).forEach((token, idx) => {
    const t = token.toLowerCase();
    if (name.includes(t) || lang.includes(t)) score += Math.max(5, 22 - idx * 3);
  });

  return score;
}

export function pickBestVoice(presetId = "auto-smart", contextText = "") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const preset = VOICE_PRESETS.find((v) => v.id === presetId) || VOICE_PRESETS[0];
  const targetLang =
    preset.lang === "auto" ? detectLangFromText(contextText) : preset.lang;

  return [...voices].sort((a, b) => scoreVoice(b, preset, targetLang) - scoreVoice(a, preset, targetLang))[0] || null;
}

export function speakWithPreset(text, presetId = "auto-smart", contextText = "", callbacks = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    callbacks.onError?.();
    return;
  }
  const clean = String(text || "").replace(/[#*_`>-]/g, " ").trim();
  if (!clean) {
    callbacks.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const preset = VOICE_PRESETS.find((v) => v.id === presetId) || VOICE_PRESETS[0];
  const utterance = new SpeechSynthesisUtterance(clean);
  const voice = pickBestVoice(preset.id, contextText || clean);

  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = preset.lang === "auto" ? detectLangFromText(contextText || clean) : preset.lang;
  }

  utterance.pitch = preset.pitch;
  utterance.rate = preset.rate;
  utterance.onstart = () => callbacks.onStart?.();
  utterance.onend = () => callbacks.onEnd?.();
  utterance.onerror = () => callbacks.onError?.();

  window.speechSynthesis.speak(utterance);
}
