"use client";

import { useEffect, useRef, useState } from "react";

const ORB_COLORS = [
  "from-sky-500/70 via-blue-600/60 to-indigo-950",
  "from-fuchsia-500/70 via-purple-600/60 to-slate-950",
  "from-cyan-400/70 via-sky-600/60 to-zinc-950",
];

export default function LiveVoiceDock({
  listening = false,
  speaking = false,
  liveMuted = false,
  setLiveMuted,
  onToggleMic,
  onUploadFiles,
  onClose,
  liveStatus = "Ready",
}) {
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [colorIdx, setColorIdx] = useState(0);

  useEffect(() => {
    if (!speaking && !listening) return;
    const t = setInterval(() => setColorIdx((i) => (i + 1) % ORB_COLORS.length), 600);
    return () => clearInterval(t);
  }, [speaking, listening]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  async function toggleCamera() {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraOn(false);
    }
  }

  function handleFileChange(e) {
    const files = Array.from(e.target.files || []);
    if (files.length) onUploadFiles?.(files);
    e.target.value = "";
  }

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {cameraOn && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-44 h-28 rounded-2xl object-cover border border-white/15 bg-black"
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,application/pdf,text/*,.csv,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload image or file"
          className="w-12 h-12 rounded-full bg-zinc-900/95 border border-white/15 text-white text-2xl flex items-center justify-center hover:bg-zinc-800"
        >
          +
        </button>

        <button
          type="button"
          onClick={toggleCamera}
          title="Camera view"
          className={`w-12 h-12 rounded-full border text-white flex items-center justify-center ${
            cameraOn ? "bg-sky-600/40 border-sky-400" : "bg-zinc-900/95 border-white/15 hover:bg-zinc-800"
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="6" width="14" height="12" rx="2.5" />
            <path d="M17 10l4-2.5v9L17 14" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setLiveMuted?.((m) => !m)}
          className={`relative w-32 h-14 rounded-full bg-gradient-to-b ${ORB_COLORS[colorIdx]} border border-sky-300/30 shadow-[0_0_28px_rgba(59,130,246,0.45)] flex items-center justify-center overflow-hidden transition-all ${
            speaking || listening ? "scale-105" : "scale-100"
          }`}
        >
          <span className="text-[11px] font-medium text-white/90 tracking-wide">
            {liveMuted ? "Muted" : speaking ? "Speaking..." : liveStatus}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          title="Voice command"
          className={`w-12 h-12 rounded-full border text-white flex items-center justify-center ${
            listening ? "bg-rose-600/40 border-rose-400" : "bg-zinc-900/95 border-white/15 hover:bg-zinc-800"
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onClose}
          title="Close voice dock"
          className="w-12 h-12 rounded-full bg-zinc-900/95 border border-white/15 text-white text-lg flex items-center justify-center hover:bg-zinc-800"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
