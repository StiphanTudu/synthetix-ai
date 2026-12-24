"use client";

import { useState } from "react";
import { VOICE_PRESETS, saveVoiceId, speakWithPreset } from "../lib/voicePresets";

export default function VoicePicker({ value = "auto", onChange, sampleText = "" }) {
  const [testingId, setTestingId] = useState(null);

  function handleSelect(id) {
    saveVoiceId(id);
    onChange?.(id);
  }

  function handlePreview(preset) {
    const previewLine =
      sampleText ||
      (preset.id === "kavya-hi"
        ? "नमस्ते, मैं आपकी भाषा के अनुसार बात कर सकती हूँ।"
        : "Hello, I can automatically match your language and pick the best voice.");

    setTestingId(preset.id);
    speakWithPreset(previewLine, preset.id, previewLine, {
      onEnd: () => setTestingId(null),
      onError: () => setTestingId(null),
    });
  }

  return (
    <div className="space-y-2">
      {VOICE_PRESETS.map((preset) => {
        const active = value === preset.id;
        return (
          <div
            key={preset.id}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
              active
                ? "border-blue-400/60 bg-blue-500/15 text-white"
                : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
            }`}
          >
            <button
              type="button"
              onClick={() => handleSelect(preset.id)}
              className="flex-1 text-left"
            >
              <div className="text-sm font-medium">{preset.label}</div>
              <div className="text-xs text-zinc-400">{preset.desc}</div>
            </button>
            <button
              type="button"
              onClick={() => handlePreview(preset)}
              className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-zinc-100 hover:bg-white/10"
            >
              {testingId === preset.id ? "Playing..." : "Test"}
            </button>
          </div>
        );
      })}
    </div>
  );
}
