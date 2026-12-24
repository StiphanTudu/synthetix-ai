export const VOICE_PRESETS = [
  { id: "aria-f", label: "Aria (Female)", gender: "female", pitch: 1.18, rate: 1.0, hints: ["aria", "zira", "samantha", "google uk english female", "female"] },
  { id: "maya-f", label: "Maya (Female)", gender: "female", pitch: 1.26, rate: 1.04, hints: ["hindi", "lekha", "priya", "heera", "female"] },
  { id: "nova-f", label: "Nova (Female)", gender: "female", pitch: 1.12, rate: 0.96, hints: ["google us english", "jenny", "victoria", "female"] },
  { id: "claire-f", label: "Claire (Female)", gender: "female", pitch: 1.22, rate: 0.92, hints: ["claire", "karen", "moira", "female"] },
  { id: "zoya-f", label: "Zoya (Female)", gender: "female", pitch: 1.3, rate: 1.08, hints: ["zoya", "sangeeta", "female"] },

  { id: "arjun-m", label: "Arjun (Male)", gender: "male", pitch: 0.9, rate: 1.0, hints: ["ravi", "prabhat", "hindi", "male"] },
  { id: "leo-m", label: "Leo (Male)", gender: "male", pitch: 0.84, rate: 0.96, hints: ["david", "mark", "google uk english male", "male"] },
  { id: "kai-m", label: "Kai (Male)", gender: "male", pitch: 0.96, rate: 1.06, hints: ["daniel", "alex", "male"] },
  { id: "kabir-m", label: "Kabir (Male)", gender: "male", pitch: 0.78, rate: 0.92, hints: ["arthur", "george", "male"] },
  { id: "rey-m", label: "Rey (Male)", gender: "male", pitch: 1.02, rate: 1.03, hints: ["rishi", "fred", "male"] },
];

export function pickBrowserVoice(preset) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const hints = (preset?.hints || []).map((h) => h.toLowerCase());
  for (const hint of hints) {
    const match = voices.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }

  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith("hi")) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ||
    voices[0]
  );
}

export function speakWithPreset(text, presetId = "aria-f") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();

  const preset = VOICE_PRESETS.find((v) => v.id === presetId) || VOICE_PRESETS[0];
  const utter = new SpeechSynthesisUtterance(text);
  const voice = pickBrowserVoice(preset);
  if (voice) utter.voice = voice;
  utter.pitch = preset.pitch;
  utter.rate = preset.rate;

  window.speechSynthesis.speak(utter);
}
