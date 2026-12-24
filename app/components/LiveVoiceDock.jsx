"use client";

export default function LiveVoiceDock({
  bgWarning,
  liveMuted,
  setLiveMuted,
  listening,
  liveStatus,
  speakingIdx,
  setSpeakingIdx,
  toggleVoiceMic,
  stopLiveConversation,
  onPlusClick,
  onCameraClick,
}) {
  const isSpeaking = speakingIdx !== null;

  const dotClass = bgWarning
    ? "bg-amber-400"
    : liveMuted
      ? "bg-zinc-400"
      : listening
        ? "bg-rose-400 animate-ping"
        : isSpeaking
          ? "bg-emerald-300 animate-pulse"
          : "live-dot-cycle";

  const label = bgWarning
    ? "Paused"
    : liveMuted
      ? "Muted"
      : listening
        ? "Listening"
        : isSpeaking
          ? "Speaking"
          : liveStatus && !liveStatus.startsWith("Backgrounded")
            ? "Live"
            : "Live";

  return (
    <div className="rounded-full bg-[#131418]/95 border border-white/10 px-3 py-2 flex items-center justify-between gap-2 shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onPlusClick}
          aria-label="Add media or share screen"
          className="w-10 h-10 rounded-full hover:bg-white/10 text-zinc-100 flex items-center justify-center text-xl"
        >
          +
        </button>
        <button
          type="button"
          onClick={onCameraClick}
          aria-label="Attach camera or image frame"
          className="w-10 h-10 rounded-full hover:bg-white/10 text-zinc-200 flex items-center justify-center"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.8]">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          const next = !liveMuted;
          setLiveMuted(next);
          if (next) {
            try {
              window.speechSynthesis?.cancel();
            } catch {}
            setSpeakingIdx(null);
          }
        }}
        aria-label={liveMuted ? "Unmute live voice" : "Mute live voice"}
        className="relative flex-1 max-w-[168px] h-11 rounded-full bg-[#090b10] border border-blue-400/25 overflow-hidden flex items-center justify-center"
      >
        <span
          className={`absolute -bottom-3 w-28 h-8 rounded-full blur-md transition-opacity ${
            liveMuted
              ? "bg-zinc-500/30 opacity-50"
              : "bg-gradient-to-r from-sky-500 via-blue-400 to-indigo-500 opacity-95 animate-pulse"
          }`}
        />
        <span className="relative z-10 inline-flex items-center gap-2 text-[11px] font-medium text-blue-100 tracking-wide">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${dotClass}`} />
          {label}
        </span>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleVoiceMic}
          aria-label="Toggle microphone"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
            listening
              ? "bg-rose-500/25 text-rose-300 ring-1 ring-rose-400/50"
              : "hover:bg-white/10 text-zinc-100"
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.8]">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 10a7 7 0 0 0 14 0" strokeLinecap="round" />
            <path d="M12 17v4" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => {
            setLiveMuted(false);
            stopLiveConversation();
          }}
          aria-label="Close live voice"
          className="w-10 h-10 rounded-full hover:bg-white/10 text-zinc-100 flex items-center justify-center text-lg"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
