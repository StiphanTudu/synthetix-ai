"use client";

import { useState } from "react";
import { VOICE_PRESETS, saveVoiceId, speakWithPreset } from "../lib/voicePresets";

export default function VoicePicker({ value = "auto-smart", onChange, sampleText = "" }) {
  const [testingId, setTestingId] = useState(null);

  function selectPreset(id) {
    saveVoiceId(id);
    onChange?.(id);
  }

  function previewPreset(preset) {
    const line =
      sampleText ||
      (preset.id.includes("hi")
        ? "नमस्ते, मैं आपकी भाषा के अनुसार बात करूँगा।"
        : "Hello, I am ready to talk with your selected voice.");

    setTestingId(preset.id);
    speakWithPreset(line, preset.id, line, {
      onEnd: () => setTestingId(null),
      onError: () => setTestingId(null),
    });
  }

  return (
    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
      {VOICE_PRESETS.map((preset) => {
        const active = value === preset.id;
        return (
          <div
            key={preset.id}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
              active
                ? "border-sky-400/70 bg-sky-500/15 text-white"
                : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
            }`}
          >
            <button
              type="button"
              onClick={() => selectPreset(preset.id)}
              className="flex-1 text-left"
            >
              <div className="text-sm font-medium">{preset.label}</div>
              <div className="text-xs text-zinc-400">{preset.desc}</div>
            </button>
            <button
              type="button"
              onClick={() => previewPreset(preset)}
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
