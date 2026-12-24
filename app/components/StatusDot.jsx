"use client";

export default function StatusDot({
  isSearching = false,
  isThinking = false,
  isLive = false,
  isMuted = false,
  title,
}) {
  let stateClass = "status-dot--idle";
  let label = title || "Ready";

  if (isMuted) {
    stateClass = "status-dot--muted";
    label = title || "Muted";
  } else if (isLive) {
    stateClass = "status-dot--live";
    label = title || "Live";
  } else if (isSearching) {
    stateClass = "status-dot--searching";
    label = title || "Searching";
  } else if (isThinking) {
    stateClass = "status-dot--thinking";
    label = title || "Thinking";
  }

  return (
    <span
      className={`status-dot ${stateClass}`}
      title={label}
      aria-label={label}
    />
  );
}
