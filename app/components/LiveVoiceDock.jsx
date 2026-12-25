"use client";

import { useEffect, useRef, useState } from "react";

export default function LiveVoiceDock({
  listening = false,
  speaking = false,
  liveMuted = false,
  setLiveMuted,
  onToggleMic,
  onUploadFiles,
  onCameraFrame,
  onClose,
  liveStatus = "Live",
}) {
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function toggleCamera() {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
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

  function captureFrame() {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c || !v.videoWidth) return;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    ctx.drawImage(v, 0, 0);
    const dataUrl = c.toDataURL("image/jpeg", 0.75);
    onCameraFrame?.({
      name: `camera-${Date.now()}.jpg`,
      type: "image/jpeg",
      dataUrl,
    });
  }

  function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    if (files.length) onUploadFiles?.(files);
    e.target.value = "";
  }

  return (
    <div className="w-full flex flex-col items-center gap-3 pb-2">
      {cameraOn && (
        <div className="flex flex-col items-center gap-2">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-48 h-28 rounded-2xl object-cover border border-white/15 bg-black"
          />
          <button
            type="button"
            onClick={captureFrame}
            className="px-3 py-1 rounded-full text-xs bg-sky-500/20 border border-sky-400/50 text-sky-200"
          >
            Send frame to AI
          </button>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,application/pdf,text/*,.csv,.json"
        onChange={handleFiles}
        className="hidden"
      />

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Upload file or image"
          className="w-12 h-12 rounded-full bg-[#24262b] text-white text-2xl flex items-center justify-center hover:bg-[#2f3239]"
        >
          +
        </button>

        <button
          type="button"
          onClick={toggleCamera}
          aria-label="Toggle camera"
          className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
            cameraOn
              ? "bg-sky-600/40 ring-1 ring-sky-400 text-white"
              : "bg-[#24262b] text-zinc-100 hover:bg-[#2f3239]"
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="6" width="13" height="12" rx="3" />
            <path d="M16 10.5l5-3v9l-5-3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setLiveMuted?.((m) => !m)}
          aria-label="Mute or unmute AI voice"
          className={`relative w-28 h-12 rounded-full bg-[#090c14] overflow-hidden flex items-center justify-center transition-transform ${
            speaking || listening ? "scale-105" : "scale-100"
          }`}
          style={{
            boxShadow: speaking
              ? "0 0 26px rgba(96,165,250,0.65)"
              : "0 0 18px rgba(59,130,246,0.35)",
          }}
        >
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-90"
            style={{
              background:
                "radial-gradient(ellipse at 50% 100%, rgba(96,165,250,0.95) 0%, rgba(37,99,235,0.45) 50%, transparent 78%)",
            }}
          />
          <span className="relative z-10 text-[11px] font-medium text-white/90">
            {liveMuted ? "Muted" : speaking ? "Speaking" : liveStatus}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          aria-label="Voice command"
          className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
            listening
              ? "bg-rose-600/40 ring-1 ring-rose-400 text-white"
              : "bg-[#24262b] text-zinc-100 hover:bg-[#2f3239]"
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
          aria-label="Close voice mode"
          className="w-12 h-12 rounded-full bg-[#24262b] text-white text-lg flex items-center justify-center hover:bg-[#2f3239]"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
