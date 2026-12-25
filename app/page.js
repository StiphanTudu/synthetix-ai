"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AuthButton from "./components/AuthButton";
import LiveVoiceDock from "./components/LiveVoiceDock";
import StatusDot from "./components/StatusDot";
import VoicePicker from "./components/VoicePicker";
import ColorShiftDot from "./components/ColorShiftDot";
import LiveVoiceOverlay from "./components/LiveVoiceOverlay";
import { loadVoiceId, speakWithPreset } from "./lib/voicePresets";

const STORAGE_KEY = "synthetix_chats_v1";
const NOTEBOOKS_KEY = "synthetix_notebooks_v1";
const STUDIO_KEY = "synthetix_studio_v1";
const FEEDBACK_KEY = "synthetix_feedback_v1";

const DEFAULT_SYSTEM_PROMPT =
  "Always reply in clear, natural English first unless the user explicitly asks for Hindi or Hinglish. Be concise, accurate, and actionable.";

const DEFAULT_STUDIO = {
  usage: { photosGenerated: 0, videosGenerated: 0, musicGenerated: 0, diagramsGenerated: 0 },
  library: [],
  images: [],
  videos: [],
  music: [],
  diagrams: [],
  scheduled: [
    { id: "sch-1", title: "Daily Board Exam Revision", time: "07:00 AM", done: false },
  ],
  business: [
    {
      id: "biz-1",
      title: "Launch Offer Pitch",
      body: "Try SynthetixCore AI for fast chat, diagrams, media workflows, and workspaces.",
    },
  ],
};

function createChat(index = 1, notebookId = null) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Chat ${index}`,
    notebookId,
    messages: [],
    updatedAt: Date.now(),
  };
}

function renderFormattedText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function ChatPage() {

  async function readFilesForAI(fileList) {
    const encoded = await Promise.all(
      Array.from(fileList || []).map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                name: file.name,
                type: file.type || "application/octet-stream",
                size: file.size,
                dataUrl: reader.result,
              });
            reader.readAsDataURL(file);
          })
      )
    );
    setAttachments((prev) => [...prev, ...encoded]);
  }
  const [chats, setChats] = useState([]);
  const [notebooks, setNotebooks] = useState([]);
  const [studio, setStudio] = useState(DEFAULT_STUDIO);
  const [selectedNotebook, setSelectedNotebook] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [autoSpeakReplies, setAutoSpeakReplies] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackRating, setFeedbackRating] = useState("5");
  const [feedbackSavedMsg, setFeedbackSavedMsg] = useState("");

  const [activeSection, setActiveSection] = useState("chat");
  const [draftTitle, setDraftTitle] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [screenRequestOpen, setScreenRequestOpen] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);

  const [listening, setListening] = useState(false);
  const [liveVoiceMode, setLiveVoiceMode] = useState(false);
  const [liveMuted, setLiveMuted] = useState(false);
  const [liveListening, setLiveListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [liveReply, setLiveReply] = useState("");
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const liveRecRef = useRef(null);
  const [voiceId, setVoiceId] = useState("aria-f");
  const [liveOverlayOpen, setLiveOverlayOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState("Ready");
  const [bgWarning, setBgWarning] = useState(false);
  const keepAliveCtxRef = useRef(null);
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [speakingIdx, setSpeakingIdx] = useState(null);

  const [statusNotice, setStatusNotice] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  async function sendVoiceOrVisionPrompt(text, extraAtt = null) {
    const payloadAtt = extraAtt ? [...attachments, extraAtt] : attachments;
    const cleanText = String(text || "").trim();
    if (!cleanText && payloadAtt.length === 0) return;

    setLiveTranscript(cleanText || payloadAtt.map((a) => a.name).join(", "));
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleanText || "Describe what you see in the uploaded file.",
          attachments: payloadAtt.map((a) => ({
            name: a.name,
            type: a.type,
            dataUrl: a.dataUrl,
          })),
        }),
      });
      const data = await res.json();
      const replyText = data?.reply || data?.text || data?.error || "No reply";
      setLiveReply(replyText);
      setAttachments([]);
      if (!liveMuted && autoSpeakReplies && replyText) {
        speakWithPreset(replyText, voiceId, cleanText || replyText, {
          onStart: () => setAiSpeaking(true),
          onEnd: () => setAiSpeaking(false),
          onError: () => setAiSpeaking(false),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  function toggleLiveMic() {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) return;
    if (liveListening) {
      liveRecRef.current?.stop();
      setLiveListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = voiceId?.includes("hi") ? "hi-IN" : "en-IN";
    rec.interimResults = true;
    rec.onresult = (ev) => {
      const txt = Array.from(ev.results).map((r) => r[0].transcript).join(" ");
      setLiveTranscript(txt);
      if (ev.results[ev.results.length - 1]?.isFinal) {
        setLiveListening(false);
        sendVoiceOrVisionPrompt(txt);
      }
    };
    rec.onerror = () => setLiveListening(false);
    rec.onend = () => setLiveListening(false);
    liveRecRef.current = rec;
    setLiveListening(true);
    rec.start();
  }

  const bottomRef = useRef(null);

  useEffect(() => {
    try { const savedVoice = localStorage.getItem("synthetix_voice_id"); if (savedVoice) setVoiceId(savedVoice); } catch {}
    function onVis() {
      const hidden = document.hidden;
      setBgWarning(hidden && liveVoiceMode);
      if (hidden && liveVoiceMode) {
        setLiveStatus("Backgrounded — browser mic may pause on Android/iOS");
      } else if (liveVoiceMode) {
        setLiveStatus("Active");
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [liveVoiceMode]);
  const fileInputRef = useRef(null);
  const screenStreamRef = useRef(null);
  const screenVideoRef = useRef(null);
  const recognitionRef = useRef(null);
  const sendRef = useRef(null);

  useEffect(() => {
    try {
      const rawChats = localStorage.getItem(STORAGE_KEY);
      if (rawChats) {
        const parsed = JSON.parse(rawChats);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChats(parsed);
          setActiveId(parsed[0].id);
        } else {
          const initial = createChat(1);
          setChats([initial]);
          setActiveId(initial.id);
        }
      } else {
        const initial = createChat(1);
        setChats([initial]);
        setActiveId(initial.id);
      }

      const rawNb = localStorage.getItem(NOTEBOOKS_KEY);
      if (rawNb) {
        const parsedNb = JSON.parse(rawNb);
        if (Array.isArray(parsedNb)) {
          setNotebooks(
            parsedNb.filter((nb) => (nb?.name || "").toUpperCase() !== "LOOKCHIC NOW")
          );
        }
      }

      const rawStudio = localStorage.getItem(STUDIO_KEY);
      if (rawStudio) {
        const parsedStudio = JSON.parse(rawStudio);
        setStudio({
          ...DEFAULT_STUDIO,
          ...parsedStudio,
          usage: { ...DEFAULT_STUDIO.usage, ...(parsedStudio?.usage || {}) },
        });
      }
    } catch {
      const initial = createChat(1);
      setChats([initial]);
      setActiveId(initial.id);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
      localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebooks));
      localStorage.setItem(STUDIO_KEY, JSON.stringify(studio));
    } catch {}
  }, [chats, notebooks, studio, hydrated]);

  useEffect(() => {
    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
  }, []);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId) || chats[0] || null,
    [chats, activeId]
  );
  const messages = activeChat?.messages || [];

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      const matchesNb = !selectedNotebook || c.notebookId === selectedNotebook;
      if (!matchesNb) return false;
      if (!q) return true;
      return (
        (c.title || "").toLowerCase().includes(q) ||
        (c.messages || []).some((m) => (m.content || "").toLowerCase().includes(q))
      );
    });
  }, [chats, searchQuery, selectedNotebook]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading, activeId, activeSection]);

  function handleNewChat() {
    if (loading) return;
    const next = createChat(chats.length + 1, selectedNotebook);
    setChats((prev) => [next, ...prev]);
    setActiveId(next.id);
    setActiveSection("chat");
    setMenuOpen(false);
    setMoreOpen(false);
  }

  function handleNewNotebook() {
    const name = window.prompt("Notebook name");
    if (!name || !name.trim()) return;
    const nb = { id: `nb-${Date.now()}`, name: name.trim() };
    setNotebooks((prev) => [nb, ...prev]);
    setSelectedNotebook(nb.id);
  }

  function handleFilesSelected(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mapped = files.map((file) => ({
      id: `${Date.now()}-${file.name}`,
      name: file.name,
      type: file.type || "file",
      sizeMB: (file.size / (1024 * 1024)).toFixed(2),
      previewUrl:
        file.type.startsWith("image/") || file.type.startsWith("video/")
          ? URL.createObjectURL(file)
          : null,
    }));
    setAttachments((prev) => [...prev, ...mapped]);
    setPlusMenuOpen(false);
    e.target.value = "";
  }

  function stopScreenShare() {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);
  }

  async function acceptAndStartScreenShare() {
    setScreenRequestOpen(false);
    setStatusNotice("");
    if (!navigator?.mediaDevices?.getDisplayMedia) {
      setStatusNotice("Screen share is not supported on this browser/device.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      screenStreamRef.current = stream;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        setScreenSharing(false);
      });
      setScreenSharing(true);
    } catch (err) {
      setStatusNotice(err?.message || "Screen share permission cancelled.");
    }
  }

  function captureScreenFrame() {
    const video = screenVideoRef.current;
    if (!video || !screenSharing) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
      setAttachments((prev) => [
        ...prev,
        {
          id: `snap-${Date.now()}`,
          name: "screen-capture.jpg",
          type: "image/jpeg",
          sizeMB: "snap",
          previewUrl: dataUrl,
        },
      ]);
      setStatusNotice("Screen snapshot attached.");
    } catch {
      setStatusNotice("Could not capture screen snapshot.");
    }
  }

  function speakMessage(text, idx = null, force = false) {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (liveMuted) return;
    if (!force && !liveVoiceMode) return;
    try {
      window.speechSynthesis.cancel();
      if (speakingIdx === idx && force) {
        setSpeakingIdx(null);
        return;
      }
      const clean = String(text || "").replace(/\*\*/g, "").trim();
      if (!clean) return;
      const utter = new SpeechSynthesisUtterance(clean.slice(0, 700));
      utter.lang = voiceLang;
      utter.onend = () => setSpeakingIdx(null);
      utter.onerror = () => setSpeakingIdx(null);
      setSpeakingIdx(idx);
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  function toggleVoiceMic() {
    setStatusNotice("");
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setListening(false);
      return;
    }
    const SR =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      setStatusNotice("Voice input is not supported in this browser.");
      return;
    }
    try {
      const rec = new SR();
      rec.lang = voiceLang;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      let finalText = "";

      rec.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) finalText += t + " ";
          else interim += t;
        }
        setMessage((finalText + interim).trim());
      };

      rec.onerror = (event) => {
        setStatusNotice(event?.error ? `Mic error: ${event.error}` : "Mic error");
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
        const ready = finalText.trim();
        if (liveVoiceMode && ready && sendRef.current) {
          setTimeout(() => sendRef.current?.(), 140);
        }
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch (err) {
      setStatusNotice(err?.message || "Could not start mic.");
      setListening(false);
    }
  }

  function startKeepAliveTone() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx || keepAliveCtxRef.current) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.00001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      keepAliveCtxRef.current = ctx;
    } catch {}
  }

  function stopKeepAliveTone() {
    try {
      keepAliveCtxRef.current?.close();
    } catch {}
    keepAliveCtxRef.current = null;
  }

  function openLiveConversation() {
    setLiveOverlayOpen(true);
    setLiveVoiceMode(true);
    setLiveStatus("Live session ready (tap Mic to speak)");
    startKeepAliveTone();
  }

  function stopLiveConversation() {
    setLiveVoiceMode(false);
    setLiveOverlayOpen(false);
    setLiveStatus("Stopped");
    setBgWarning(false);
    stopKeepAliveTone();
    try { window.speechSynthesis?.cancel(); } catch {}
    try { recognitionRef.current?.stop(); } catch {}
    setSpeakingIdx(null);
    setListening(false);
  }

  function toggleLiveVoiceHead() {
    if (liveOverlayOpen) {
      stopLiveConversation();
    } else {
      openLiveConversation();
    }
  }

  async function runChatRequest(promptText, historySlice, targetChatId, assistantIndex) {
    setLoading(true);
    let finalReply = "";

    const updateAssistant = (content) => {
      finalReply = content;
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== targetChatId) return c;
          const copy = [...c.messages];
          if (!copy[assistantIndex]) return c;
          copy[assistantIndex] = { ...copy[assistantIndex], content };
          return { ...c, messages: copy, updatedAt: Date.now() };
        })
      );
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: promptText,
          systemPrompt: DEFAULT_SYSTEM_PROMPT,
          attachments: attachments.map((a) => ({
            name: a.name,
            type: a.type,
            sizeMB: a.sizeMB,
          })),
          history: historySlice.slice(-12),
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errText = await res.text();
        updateAssistant(`Error: ${errText || "Request failed"}`);
        return;
      }

      if (contentType.includes("application/json")) {
        const data = await res.json();
        updateAssistant(data?.reply || data?.error || "No response.");
      } else if (!res.body) {
        updateAssistant((await res.text()) || "No response.");
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          updateAssistant(acc);
        }
      }

      if (liveVoiceMode && finalReply) {
        speakMessage(finalReply, assistantIndex, true);
      }
    } catch (err) {
      updateAssistant(`Error: ${err?.message || "Network error"}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleSend() {
    const trimmed = message.trim();
    if ((!trimmed && attachments.length === 0) || loading || !activeChat) return;

    const currentId = activeChat.id;
    const attachmentNote =
      attachments.length > 0
        ? `\n[Attached: ${attachments.map((a) => a.name).join(", ")}]`
        : "";
    const composedPrompt = `${trimmed || "Analyze the attached files."}${attachmentNote}`;
    const nextHistory = [...messages, { role: "user", content: composedPrompt }];
    const autoTitle =
      activeChat.messages.length === 0
        ? (trimmed || attachments[0]?.name || "Chat").slice(0, 34)
        : activeChat.title;

    const assistantIndex = nextHistory.length;
    setActiveSection("chat");
    setChats((prev) =>
      prev.map((c) =>
        c.id === currentId
          ? {
              ...c,
              title: autoTitle,
              messages: [...nextHistory, { role: "assistant", content: "", reaction: null }],
              updatedAt: Date.now(),
            }
          : c
      )
    );
    setMessage("");
    setAttachments([]);
    await runChatRequest(composedPrompt, nextHistory, currentId, assistantIndex);
  }

  useEffect(() => {
    sendRef.current = handleSend;
  });

  async function handleRegenerate(assistantIdx) {
    if (loading || !activeChat) return;
    const prior = messages.slice(0, assistantIdx);
    const lastUser = [...prior].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== activeChat.id) return c;
        const copy = [...c.messages];
        copy[assistantIdx] = { role: "assistant", content: "", reaction: null };
        return { ...c, messages: copy };
      })
    );
    await runChatRequest(lastUser.content, prior, activeChat.id, assistantIdx);
  }

  function setReaction(idx, value) {
    if (!activeChat) return;
    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== activeChat.id) return c;
        const copy = [...c.messages];
        const curr = copy[idx]?.reaction;
        copy[idx] = { ...copy[idx], reaction: curr === value ? null : value };
        return { ...c, messages: copy };
      })
    );
  }

  async function handleCopy(idx, text) {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1400);
    } catch {}
  }

  async function triggerStudioGeneration(kind) {
    const prompt = (draftTitle || message || "").trim();
    if (!prompt) {
      setStatusNotice(`Enter a prompt for ${kind} generation.`);
      return;
    }
    setStatusNotice("");
    const endpointMap = {
      image: "/api/generate/image",
      video: "/api/generate/video",
      music: "/api/generate/music",
    };

    if (kind === "diagram") {
      const code = `flowchart TD\n  A["${prompt.replace(/"/g, "'")}"] --> B["Process"]\n  B --> C["Result"]`;
      setStudio((prev) => ({
        ...prev,
        usage: { ...prev.usage, diagramsGenerated: prev.usage.diagramsGenerated + 1 },
        diagrams: [{ id: `diag-${Date.now()}`, title: prompt, code }, ...prev.diagrams],
      }));
      setDraftTitle("");
      setActiveSection("studio");
      return;
    }

    try {
      const res = await fetch(endpointMap[kind], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setStatusNotice(
          data?.error || `Connect ${endpointMap[kind]} to render live ${kind} output.`
        );
        return;
      }
      setStudio((prev) => {
        if (kind === "image") {
          return {
            ...prev,
            usage: { ...prev.usage, photosGenerated: prev.usage.photosGenerated + 1 },
            images: [{ id: `img-${Date.now()}`, title: prompt, url: data.url }, ...prev.images],
          };
        }
        if (kind === "video") {
          return {
            ...prev,
            usage: { ...prev.usage, videosGenerated: prev.usage.videosGenerated + 1 },
            videos: [{ id: `vid-${Date.now()}`, title: prompt, url: data.url }, ...prev.videos],
          };
        }
        return {
          ...prev,
          usage: { ...prev.usage, musicGenerated: prev.usage.musicGenerated + 1 },
          music: [{ id: `mus-${Date.now()}`, title: prompt, url: data.url }, ...prev.music],
        };
      });
      setDraftTitle("");
      setActiveSection("studio");
    } catch {
      setStatusNotice(`Backend route ${endpointMap[kind]} is not configured yet.`);
    }
  }

  function submitFeedback(e) {
    e.preventDefault();
    try {
      const existing = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || "[]");
      existing.unshift({
        id: `fb-${Date.now()}`,
        rating: feedbackRating,
        comment: feedbackText.trim(),
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(FEEDBACK_KEY, JSON.stringify(existing));
    } catch {}
    setFeedbackText("");
    setFeedbackSavedMsg("Feedback saved.");
    setTimeout(() => {
      setFeedbackSavedMsg("");
      setFeedbackOpen(false);
    }, 900);
  }

  return (
    <div className="min-h-dvh bg-[#050505] text-[#f3f4f6] flex flex-col relative overflow-hidden">
      <header className="sticky top-0 z-30 h-14 px-3.5 bg-[#050505]/95 backdrop-blur-md flex items-center justify-between gap-2 border-b border-white/5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="w-9 h-9 rounded-full hover:bg-white/10 flex flex-col items-center justify-center gap-1.5"
          >
            <span className="w-4 h-[1.8px] bg-white rounded-full" />
            <span className="w-4 h-[1.8px] bg-white rounded-full" />
          </button>
          <h1 className="text-sm font-medium text-white truncate">
            {activeSection === "chat" ? "SynthetixCore" : "Synthetix Studio"}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 relative">
          <button
            onClick={() => setVoiceLang((l) => (l === "hi-IN" ? "en-IN" : "hi-IN"))}
            className="px-2 py-1 rounded-full bg-white/5 hover:bg-white/10 text-[11px] text-zinc-300"
          >
            {voiceLang === "hi-IN" ? "HI" : "EN"}
          </button>
          <button
            onClick={() => setActiveSection((s) => (s === "studio" ? "chat" : "studio"))}
            className="px-2.5 py-1 rounded-full bg-white/10 text-xs text-white"
          >
            {activeSection === "studio" ? "Chat" : "Studio"}
          </button>
          <button
            onClick={handleNewChat}
            aria-label="New chat"
            className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center text-base"
          >
            ✎
          </button>
          <button
            onClick={() => setMoreOpen((v) => !v)}
            aria-label="More options"
            className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center text-base"
          >
            ⋮
          </button>

          {moreOpen && (
            <>
              <div onClick={() => setMoreOpen(false)} className="fixed inset-0 z-30" />
              <div className="absolute right-0 top-11 z-40 w-44 rounded-2xl bg-[#18181b] border border-white/10 shadow-2xl py-1.5">
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-zinc-100 hover:bg-white/10"
                >
                  Send feedback
                </button>
                <button
                  onClick={() => {
                    if (!activeChat) return;
                    const t = window.prompt("Rename chat", activeChat.title);
                    if (t?.trim()) {
                      setChats((prev) =>
                        prev.map((c) => (c.id === activeChat.id ? { ...c, title: t.trim() } : c))
                      );
                    }
                    setMoreOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-zinc-100 hover:bg-white/10"
                >
                  Rename chat
                </button>
                <button
                  onClick={() => {
                    if (!activeChat) return;
                    setChats((prev) => prev.filter((c) => c.id !== activeChat.id));
                    setMoreOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  Delete chat
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#050505]">
          <aside className="w-full max-w-md h-full bg-[#050505] flex flex-col justify-between">
            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <div className="flex items-center justify-between">
                <span className="text-base font-medium text-white">SynthetixCore</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setSearchOpen((v) => !v)} className="px-2 py-1 text-xs text-zinc-300">
                    Search
                  </button>
                  <button onClick={() => setMenuOpen(false)} className="px-2 py-1 text-xs text-zinc-300">
                    ✕
                  </button>
                </div>
              </div>
              {searchOpen && (
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats..."
                  className="w-full rounded-full bg-[#161618] px-4 py-2 text-xs text-white outline-none"
                />
              )}
              <button
                onClick={handleNewNotebook}
                className="w-full text-left px-3 py-2 rounded-xl bg-white/5 text-xs text-zinc-200"
              >
                + New notebook
              </button>
              <div className="space-y-1">
                {filteredChats.map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => {
                      setActiveId(chat.id);
                      setActiveSection("chat");
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs truncate ${
                      chat.id === activeChat?.id ? "bg-[#222226] text-white" : "text-zinc-300 hover:bg-white/5"
                    }`}
                  >
                    {chat.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-white/10">
              {accountOpen && (
                <div className="mb-3 p-3 rounded-2xl bg-[#141417] border border-white/10">
                  <AuthButton onCloseMenu={() => setMenuOpen(false)} />
                </div>
              )}
              <button
                onClick={() => setAccountOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs text-zinc-300"
              >
                <span>Account & Login</span>
                <span>⚙</span>
              </button>
            </div>
                      <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 text-sm text-zinc-100"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setVoiceModalOpen(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 text-sm text-zinc-100"
              >
                Change Voice
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={submitFeedback}
            className="w-full max-w-sm rounded-2xl bg-[#141417] border border-white/10 p-4 space-y-3"
          >
            <h2 className="text-sm font-medium text-white">Send Feedback</h2>
            <select
              value={feedbackRating}
              onChange={(e) => setFeedbackRating(e.target.value)}
              className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white"
            >
              <option value="5">5 - Great</option>
              <option value="4">4 - Good</option>
              <option value="3">3 - Okay</option>
              <option value="2">2 - Needs work</option>
            </select>
            <textarea
              rows={3}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="What worked or what should improve?"
              className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
            />
            {feedbackSavedMsg && <p className="text-xs text-emerald-400">{feedbackSavedMsg}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium">
                Submit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Screen share request modal */}
      {screenRequestOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#141417] border border-white/10 p-4 space-y-3">
            <h2 className="text-sm font-medium text-white">Screen share request</h2>
            <p className="text-xs text-zinc-400">
              Synthetix wants permission to view your screen so you can capture frames and ask questions.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScreenRequestOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 text-xs text-zinc-200"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={acceptAndStartScreenShare}
                className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium"
              >
                Accept & Share
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active screen share strip */}
      {screenSharing && (
        <div className="px-4 py-2 bg-[#101014] border-b border-white/10 flex items-center justify-between gap-3">
          <video ref={screenVideoRef} autoPlay muted playsInline className="h-14 rounded-lg bg-black" />
          <div className="flex items-center gap-2">
            <button onClick={captureScreenFrame} className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium">
              Attach frame
            </button>
            <button onClick={stopScreenShare} className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 text-xs">
              Stop
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-3xl mx-auto space-y-4">
          {statusNotice && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2 text-xs text-amber-200">
              {statusNotice}
            </div>
          )}

          {activeSection === "studio" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {[
                  ["Images", studio.usage.photosGenerated],
                  ["Videos", studio.usage.videosGenerated],
                  ["Music", studio.usage.musicGenerated],
                  ["Diagrams", studio.usage.diagramsGenerated],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-2xl bg-[#111114] border border-white/10 p-3">
                    <p className="text-[11px] text-zinc-400">{label}</p>
                    <p className="text-lg font-semibold text-white">{val}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3">
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Prompt for image, video, diagram, or music..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => triggerStudioGeneration("image")} className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium">
                    Image
                  </button>
                  <button onClick={() => triggerStudioGeneration("video")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Video
                  </button>
                  <button onClick={() => triggerStudioGeneration("diagram")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Diagram
                  </button>
                  <button onClick={() => triggerStudioGeneration("music")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Music
                  </button>
                </div>
              </div>

              {studio.diagrams.map((d) => (
                <div key={d.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2">
                  <p className="text-xs font-medium text-white">{d.title}</p>
                  <pre className="text-[11px] text-cyan-300 bg-[#09090b] p-3 rounded-xl overflow-x-auto">{d.code}</pre>
                </div>
              ))}
            </div>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="pt-16 text-center space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">SynthetixCore</p>
                  <h2 className="text-lg font-medium text-white">Ask Synthetix</h2>
                  <p className="text-xs text-zinc-500">
                    English-first AI, media upload, screen share, and voice.
                  </p>
                </div>
              )}

              {messages.map((msg, i) => {
                const isUser = msg.role === "user";
                return (
                  <div key={i} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                        isUser ? "bg-[#222226] text-white" : "bg-[#111114] border border-white/10 text-zinc-100"
                      }`}
                    >
                      {isUser ? msg.content : renderFormattedText(msg.content || "Thinking...")}
                    </div>

                    {!isUser && msg.content && (
                      <div className="flex items-center gap-1.5 mt-1.5 px-1 text-zinc-400">
                        {/* Copy icon */}
                        <button
                          type="button"
                          onClick={() => handleCopy(i, msg.content)}
                          aria-label="Copy"
                          title={copiedIdx === i ? "Copied" : "Copy"}
                          className={`p-1.5 rounded-full hover:bg-white/10 ${copiedIdx === i ? "text-emerald-400" : ""}`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
                            <rect x="9" y="9" width="11" height="11" rx="2" />
                            <path d="M5 15V6a2 2 0 0 1 2-2h9" />
                          </svg>
                        </button>

                        {/* Like icon */}
                        <button
                          type="button"
                          onClick={() => setReaction(i, "like")}
                          aria-label="Like"
                          title="Like"
                          className={`p-1.5 rounded-full hover:bg-white/10 ${msg.reaction === "like" ? "text-emerald-400" : ""}`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
                            <path d="M7 11v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3zm0 0 4-7a2 2 0 0 1 2 2v3h6a2 2 0 0 1 2 2l-1.5 7.5a2 2 0 0 1-2 1.5H7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        {/* Dislike icon */}
                        <button
                          type="button"
                          onClick={() => setReaction(i, "unlike")}
                          aria-label="Dislike"
                          title="Dislike"
                          className={`p-1.5 rounded-full hover:bg-white/10 ${msg.reaction === "unlike" ? "text-rose-400" : ""}`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
                            <path d="M17 13V3h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-3zm0 0-4 7a2 2 0 0 1-2-2v-3H5a2 2 0 0 1-2-2l1.5-7.5a2 2 0 0 1 2-1.5H17" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        {/* Refresh icon */}
                        <button
                          type="button"
                          onClick={() => handleRegenerate(i)}
                          aria-label="Refresh"
                          title="Refresh"
                          className="p-1.5 rounded-full hover:bg-white/10"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
                            <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8m0-5v5h-5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        {/* Speak reply icon */}
                        <button
                          type="button"
                          onClick={() => speakMessage(msg.content, i, true)}
                          aria-label="Speak reply"
                          title="Speak reply"
                          className={`p-1.5 rounded-full hover:bg-white/10 ${speakingIdx === i ? "text-cyan-300" : ""}`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
                            <path d="M11 5 6 9H3v6h3l5 4V5z" strokeLinejoin="round" />
                            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </>
          )}
        </div>
      </main>

      <footer className="sticky bottom-0 z-20 px-4 pb-4 pt-2 bg-[#050505]">
        {liveVoiceMode && (
          <>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <StatusDot isMuted={liveMuted} />
            <VoicePicker value={voiceId} onChange={setVoiceId} />
          </div>
          <LiveVoiceDock
              listening={listening}
              speaking={aiSpeaking}
              liveMuted={liveMuted}
              setLiveMuted={setLiveMuted}
              liveStatus={liveStatus}
              onUploadFiles={readFilesForAI}
              onToggleMic={() => {
                if (typeof toggleListening === "function") toggleListening();
              }}
              onClose={() => setLiveVoiceMode(false)}
            />
          </>
        )}

        <div className="max-w-3xl mx-auto space-y-2 relative">
          {/* + Menu (Upload + Screen Share request) */}
          {plusMenuOpen && (
            <>
              <div onClick={() => setPlusMenuOpen(false)} className="fixed inset-0 z-20" />
              <div className="relative z-30 w-52 rounded-2xl bg-[#18181b] border border-white/10 shadow-2xl p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/10"
                >
                  Upload image / video / file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    setScreenRequestOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/10"
                >
                  {screenSharing ? "Screen sharing active" : "Request screen share"}
                </button>
              </div>
            </>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((a) => (
                <div key={a.id} className="flex items-center gap-2 rounded-xl bg-[#141417] border border-white/10 px-2.5 py-1.5 text-xs">
                  <span className="truncate max-w-[160px]">{a.name}</span>
                  <button
                    onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
                    className="text-zinc-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 rounded-3xl border border-white/15 bg-[#141417] px-3 py-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,.pdf,.txt,.md,.csv,.json"
              onChange={handleFilesSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setPlusMenuOpen((v) => !v)}
              aria-label="Add media or share screen"
              className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center shrink-0 text-xl"
            >
              +
            </button>

            <textarea
              rows={1}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={listening ? "Listening..." : "Ask Synthetix"}
              className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-400 resize-none outline-none max-h-32 py-1.5"
            />

            {/* Mic button */}
            <button
              type="button"
              onClick={toggleVoiceMic}
              aria-label="Voice dictation"
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
                listening ? "bg-rose-500 text-white animate-pulse" : "hover:bg-white/10 text-zinc-200"
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.9]">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 10a7 7 0 0 0 14 0" strokeLinecap="round" />
                <path d="M12 17v4" strokeLinecap="round" />
              </svg>
            </button>

            {/* Send OR Live Head button */}
            {message.trim() || attachments.length > 0 ? (
              <button
                type="button"
                onClick={handleSend}
                disabled={loading}
                aria-label="Send"
                className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shrink-0 font-bold"
              >
                ↑
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleLiveVoiceHead}
                aria-label="Live voice assistant"
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
                  liveVoiceMode ? "bg-blue-500 text-white ring-2 ring-blue-300/60" : "bg-[#254496] text-white"
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.8]">
                  <path d="M10 4a5.5 5.5 0 0 0-5.5 5.5c0 1.6.5 2.7 1.1 3.7L5 19h5.5v1.5h4V17" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16.5 8.5a4 4 0 0 1 0 5.5M19.2 6.5a7 7 0 0 1 0 9.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Separate Live Voice Conversation Modal (does NOT auto-trigger mic) */}
      {liveOverlayOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col items-center justify-between p-6">
          <div className="w-full max-w-md flex items-center justify-between text-xs text-zinc-400">
            <span>Synthetix Live</span>
            <button
              type="button"
              onClick={() => setLiveOverlayOpen(false)}
              className="px-3 py-1 rounded-full bg-white/10 text-white"
            >
              Minimize
            </button>
          </div>

          <div className="text-center space-y-3 max-w-sm">
            <div className="w-24 h-24 mx-auto rounded-full bg-[#254496] flex items-center justify-center ring-4 ring-blue-400/25">
              <svg viewBox="0 0 24 24" className="w-11 h-11 fill-none stroke-white stroke-[1.8]">
                <path d="M10 4a5.5 5.5 0 0 0-5.5 5.5c0 1.6.5 2.7 1.1 3.7L5 19h5.5v1.5h4V17" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16.5 8.5a4 4 0 0 1 0 5.5M19.2 6.5a7 7 0 0 1 0 9.5" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-sm font-medium text-white">{liveStatus}</p>
            <p className="text-xs text-zinc-400">
              {bgWarning
                ? "Browser paused background listening. For lock-screen & back-button voice, use the Android Foreground Service app."
                : "Auto voice reply is active for responses. Tap Mic below only when you want to dictate."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleVoiceMic}
              className={`px-5 py-3 rounded-full text-xs font-medium ${listening ? "bg-rose-500 text-white" : "bg-white/15 text-white"}`}
            >
              {listening ? "Stop Mic" : "Tap Mic"}
            </button>
            <button
              type="button"
              onClick={() => setVoiceLang((l) => (l === "hi-IN" ? "en-IN" : "hi-IN"))}
              className="px-4 py-3 rounded-full bg-white/10 text-xs text-zinc-200"
            >
              {voiceLang === "hi-IN" ? "HI/Hinglish" : "EN"}
            </button>
            <button
              type="button"
              onClick={() => {
                try { window.speechSynthesis?.cancel(); } catch {}
                setSpeakingIdx(null);
              }}
              className="px-4 py-3 rounded-full bg-white/10 text-xs text-zinc-200"
            >
              Stop Voice
            </button>
            <button
              type="button"
              onClick={stopLiveConversation}
              className="px-5 py-3 rounded-full bg-rose-600 text-white text-xs font-medium"
            >
              End
            </button>
          </div>
        </div>
      )}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#14161c] border border-white/10 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Settings</h2>
              <button
                type="button"
                onClick={() => {
                  setVoiceSettingsOpen(false);
                  setSettingsOpen(false);
                }}
                className="text-sm text-zinc-400 hover:text-white"
              >
                Close
              </button>
            </div>

            <label className="flex items-center justify-between gap-3 text-sm text-zinc-200">
              <span>Auto-speak AI replies</span>
              <input
                type="checkbox"
                checked={autoSpeakReplies}
                onChange={(e) => setAutoSpeakReplies(e.target.checked)}
              />
            </label>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2">
              <button
                type="button"
                onClick={() => setVoiceSettingsOpen((v) => !v)}
                className="w-full flex items-center justify-between text-sm text-white"
              >
                <span>Change Voice</span>
                <span className="text-xs text-sky-300">{voiceId}</span>
              </button>
              {voiceSettingsOpen && (
                <VoicePicker value={voiceId} onChange={setVoiceId} />
              )}
            </div>
          </div>
        </div>
      )}
      <LiveVoiceOverlay
        open={liveVoiceMode}
        userName="STIPHAN"
        listening={liveListening}
        speaking={aiSpeaking}
        loading={loading}
        searching={false}
        liveMuted={liveMuted}
        setLiveMuted={setLiveMuted}
        liveStatus={liveListening ? "Listening" : "Live"}
        transcript={liveTranscript}
        aiReply={liveReply}
        attachments={attachments}
        onRemoveAttachment={(idx) =>
          setAttachments((prev) => prev.filter((_, i) => i !== idx))
        }
        onOpenMenu={() => setMenuOpen(true)}
        onNewChat={() => {
          setLiveTranscript("");
          setLiveReply("");
          setAttachments([]);
        }}
        onOpenSettings={() => {
          setVoiceSettingsOpen(true);
          setSettingsOpen(true);
        }}
        onToggleMic={toggleLiveMic}
        onUploadFiles={async (files) => {
          const encoded = await Promise.all(
            Array.from(files || []).map(async (f) => {
              if (f.dataUrl) return f;
              return new Promise((resolve) => {
                const r = new FileReader();
                r.onload = () =>
                  resolve({
                    name: f.name,
                    type: f.type || "application/octet-stream",
                    dataUrl: r.result,
                  });
                r.readAsDataURL(f);
              });
            })
          );
          setAttachments((prev) => [...prev, ...encoded]);
        }}
        onSendVoicePrompt={(txt) => sendVoiceOrVisionPrompt(txt)}
        onClose={() => {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }
          setAiSpeaking(false);
          setLiveVoiceMode(false);
        }}
      />


    </div>
  );
}
