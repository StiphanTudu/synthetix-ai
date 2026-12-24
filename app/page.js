"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AuthButton from "./components/AuthButton";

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
  const [chats, setChats] = useState([]);
  const [notebooks, setNotebooks] = useState([]);
  const [studio, setStudio] = useState(DEFAULT_STUDIO);
  const [selectedNotebook, setSelectedNotebook] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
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
  const [draftBody, setDraftBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [screenSharing, setScreenSharing] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const screenStreamRef = useRef(null);
  const screenVideoRef = useRef(null);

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
    e.target.value = "";
  }

  async function toggleScreenShare() {
    setStatusNotice("");
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      return;
    }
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
      setStatusNotice("Screen snapshot attached to prompt.");
    } catch {
      setStatusNotice("Could not capture screen snapshot.");
    }
  }

  async function runChatRequest(promptText, historySlice, targetChatId, assistantIndex) {
    setLoading(true);
    const updateAssistant = (content) => {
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
        return;
      }

      if (!res.body) {
        updateAssistant((await res.text()) || "No response.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        updateAssistant(acc);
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
          data?.error ||
            `Connect ${endpointMap[kind]} with a ${kind} model API key to render live output.`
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
    }, 1000);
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
            {activeSection === "chat" ? activeChat?.title || "SynthetixCore" : "Synthetix Studio"}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 relative">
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

      {/* Screen share preview strip */}
      {screenSharing && (
        <div className="px-4 py-2 bg-[#101014] border-b border-white/10 flex items-center justify-between gap-3">
          <video ref={screenVideoRef} autoPlay muted playsInline className="h-14 rounded-lg bg-black" />
          <div className="flex items-center gap-2">
            <button onClick={captureScreenFrame} className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium">
              Attach frame
            </button>
            <button onClick={toggleScreenShare} className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 text-xs">
              Stop share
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
                    Generate Image
                  </button>
                  <button onClick={() => triggerStudioGeneration("video")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Generate Video
                  </button>
                  <button onClick={() => triggerStudioGeneration("diagram")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Generate Diagram
                  </button>
                  <button onClick={() => triggerStudioGeneration("music")} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs">
                    Generate Music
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
                  <h2 className="text-lg font-medium text-white">English-first AI Workspace</h2>
                  <p className="text-xs text-zinc-500">
                    Upload images/videos, share screen, or switch to Studio for media & diagrams.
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
                      <div className="flex items-center gap-2 mt-1.5 px-1 text-[11px] text-zinc-400">
                        <button onClick={() => handleCopy(i, msg.content)} className="hover:text-white">
                          {copiedIdx === i ? "Copied" : "Copy"}
                        </button>
                        <button
                          onClick={() => setReaction(i, "like")}
                          className={msg.reaction === "like" ? "text-emerald-400" : "hover:text-white"}
                        >
                          Like
                        </button>
                        <button
                          onClick={() => setReaction(i, "unlike")}
                          className={msg.reaction === "unlike" ? "text-rose-400" : "hover:text-white"}
                        >
                          Unlike
                        </button>
                        <button onClick={() => handleRegenerate(i)} className="hover:text-white">
                          Refresh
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
        <div className="max-w-3xl mx-auto space-y-2">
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
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload files"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 text-white flex items-center justify-center shrink-0 text-lg"
            >
              +
            </button>
            <button
              type="button"
              onClick={toggleScreenShare}
              aria-label="Share screen"
              className={`px-2.5 h-9 rounded-full text-xs shrink-0 ${
                screenSharing ? "bg-rose-500 text-white" : "bg-white/10 text-zinc-200"
              }`}
            >
              {screenSharing ? "Live" : "Screen"}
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
              placeholder="Ask in English, attach media, or share screen..."
              className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 resize-none outline-none max-h-32 py-1.5"
            />
            <button
              onClick={handleSend}
              disabled={loading || (!message.trim() && attachments.length === 0)}
              className="w-9 h-9 rounded-full bg-white disabled:bg-zinc-800 text-black flex items-center justify-center shrink-0 font-bold"
            >
              ↑
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
