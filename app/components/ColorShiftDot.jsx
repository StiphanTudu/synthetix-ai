"use client";

import { useEffect, useState } from "react";

const COLORS = ["#38bdf8", "#a855f7", "#22c55e", "#f59e0b", "#ec4899"];

export default function ColorShiftDot({ label = "Thinking..." }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setIdx((c) => (c + 1) % COLORS.length);
    }, 450);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
      <span
        className="w-3 h-3 rounded-full transition-colors duration-300 animate-pulse"
        style={{
          backgroundColor: COLORS[idx],
          boxShadow: `0 0 12px ${COLORS[idx]}`,
        }}
      />
      <span className="text-xs text-zinc-300">{label}</span>
    </div>
  );
}
