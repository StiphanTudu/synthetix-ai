"use client";

import ColorShiftDot from "./ColorShiftDot";
import LiveVoiceDock from "./LiveVoiceDock";

export default function LiveVoiceOverlay({
  open,
  userName = "STIPHAN",
  listening,
  speaking,
  loading,
  searching,
  liveMuted,
  setLiveMuted,
  liveStatus,
  transcript = "",
  aiReply = "",
  attachments = [],
  onRemoveAttachment,
  onOpenMenu,
  onNewChat,
  onOpenSettings,
  onToggleMic,
  onUploadFiles,
  onCameraFrame,
  onSendVoicePrompt,
  onClose,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between px-4 py-3 text-white"
      style={{
        background:
          "radial-gradient(ellipse at 50% 108%, rgba(23,49,115,0.68) 0%, rgba(7,12,26,0.92) 38%, #020305 72%)",
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Menu"
          className="w-10 h-10 rounded-full flex items-center justify-center text-xl text-white/90 hover:bg-white/10"
        >
          =
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewChat}
            aria-label="New chat"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="4" y="5" width="16" height="14" rx="3" />
              <path d="M8 10h8M8 14h5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setLiveMuted?.((m) => !m)}
            aria-label="Speaker toggle"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10"
          >
            {liveMuted ? "🔇" : "🔊"}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="More options"
            className="w-10 h-10 rounded-full flex items-center justify-center text-lg tracking-widest text-white/90 hover:bg-white/10"
          >
            •••
          </button>
        </div>
      </div>

      {/* Center Spark + Greeting + Live Reply */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-4 max-w-md mx-auto w-full">
        <svg className="w-9 h-9" viewBox="0 0 36 36" fill="none">
          <defs>
            <linearGradient id="synthSpark" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="45%" stopColor="#a855f7" />
              <stop offset="80%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <path
            d="M18 2C19.6 11.4 24.6 16.4 34 18C24.6 19.6 19.6 24.6 18 34C16.4 24.6 11.4 19.6 2 18C11.4 16.4 16.4 11.4 18 2Z"
            fill="url(#synthSpark)"
          />
        </svg>

        <h1 className="text-2xl font-normal leading-snug text-zinc-100">
          What can I help with,
          <br />
          {userName}?
        </h1>

        {(loading || searching) && (
          <ColorShiftDot label={searching ? "Searching..." : "AI replying..."} />
        )}

        {transcript && (
          <div className="w-full rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2 text-xs text-zinc-300">
            You: {transcript}
          </div>
        )}

        {aiReply && (
          <div className="w-full max-h-44 overflow-y-auto rounded-2xl bg-white/10 border border-white/10 px-4 py-3 text-sm text-left text-zinc-100">
            {aiReply}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {attachments.map((att, i) => (
              <div
                key={`${att.name}-${i}`}
                className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs"
              >
                {att.type?.startsWith("image/") && att.dataUrl && (
                  <img src={att.dataUrl} alt={att.name} className="w-7 h-7 rounded object-cover" />
                )}
                <span className="max-w-32 truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment?.(i)}
                  className="text-zinc-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {attachments.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => onSendVoicePrompt?.("Analyze the attached image or file and answer in short.")}
            className="px-4 py-1.5 rounded-full text-xs font-medium bg-sky-500/25 border border-sky-400/50 text-sky-100"
          >
            Ask AI about uploaded file
          </button>
        )}
      </div>

      {/* Bottom Dock */}
      <LiveVoiceDock
        listening={listening}
        speaking={speaking}
        liveMuted={liveMuted}
        setLiveMuted={setLiveMuted}
        liveStatus={liveStatus}
        onToggleMic={onToggleMic}
        onUploadFiles={onUploadFiles}
        onCameraFrame={(frame) => onUploadFiles?.([frame])}
        onClose={onClose}
      />
    </div>
  );
}
