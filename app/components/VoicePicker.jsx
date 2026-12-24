"use client";

import { VOICE_PRESETS, speakWithPreset } from "../lib/voicePresets";

export default function VoicePicker({ value = "aria-f", onChange }) {
  const handleSelect = (presetId) => {
    onChange?.(presetId);
    try {
      localStorage.setItem("synthetix_voice_id", presetId);
    } catch {}
    const preset = VOICE_PRESETS.find((v) => v.id === presetId);
    speakWithPreset(`Namaste, main ${preset?.label || "SynthetixCore"} hoon.`, presetId);
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {VOICE_PRESETS.map((preset) => {
        const active = preset.id === value;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelect(preset.id)}
            className={`px-2.5 py-1 rounded-full text-xs border transition ${
              active
                ? "bg-sky-500/20 border-sky-400 text-sky-200"
                : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
