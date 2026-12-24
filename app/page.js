"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AuthButton from "./components/AuthButton";

const STORAGE_KEY = "synthetix_chats_v1";
const NOTEBOOKS_KEY = "synthetix_notebooks_v1";
const STUDIO_KEY = "synthetix_studio_v1";

const DEFAULT_STUDIO = {
  usage: {
    photosGenerated: 0,
    videosGenerated: 0,
  },
  library: [],
  images: [],
  scheduled: [
    { id: "sch-1", title: "Daily Board Exam Revision", time: "07:00 AM", done: false },
  ],
  business: [
    {
      id: "biz-1",
      title: "Discount Promo Caption",
      body: "Limited time offer! Flat discount on SynthetixCore featured picks.",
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
  const [activeSection, setActiveSection] = useState("chat");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const bottomRef = useRef(null);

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
          usage: {
            ...DEFAULT_STUDIO.usage,
            ...(parsedStudio?.usage || {}),
          },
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

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId) || chats[0] || null,
    [chats, activeId]
  );

  const messages = activeChat?.messages || [];

  const totalMessagesCount = useMemo(
    () => chats.reduce((sum, c) => sum + (c.messages?.length || 0), 0),
    [chats]
  );

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      const matchesNb = !selectedNotebook || c.notebookId === selectedNotebook;
      if (!matchesNb) return false;
      if (!q) return true;
      const inTitle = (c.title || "").toLowerCase().includes(q);
      const inMsgs = (c.messages || []).some((m) =>
        (m.content || "").toLowerCase().includes(q)
      );
      return inTitle || inMsgs;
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

  function handleRenameChat() {
    if (!activeChat) return;
    const nextTitle = window.prompt("Rename chat", activeChat.title);
    if (nextTitle && nextTitle.trim()) {
      const clean = nextTitle.trim();
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id ? { ...c, title: clean, updatedAt: Date.now() } : c
        )
      );
    }
    setMoreOpen(false);
  }

  function handleClearChat() {
    if (!activeChat || loading) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChat.id
          ? { ...c, messages: [], title: "New chat", updatedAt: Date.now() }
          : c
      )
    );
    setMoreOpen(false);
  }

  function handleDeleteChat(targetId) {
    if (loading) return;
    setChats((prev) => {
      const filtered = prev.filter((c) => c.id !== targetId);
      if (filtered.length === 0) {
        const fresh = createChat(1);
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === targetId) {
        setActiveId(filtered[0].id);
      }
      return filtered;
    });
    setMoreOpen(false);
  }

  function saveToLibrary(title, body, kind = "note") {
    if (!title.trim() && !body.trim()) return;
    setStudio((prev) => ({
      ...prev,
      library: [
        {
          id: `lib-${Date.now()}`,
          title: title.trim() || "Saved item",
          body: body.trim(),
          kind,
          createdAt: new Date().toLocaleDateString(),
        },
        ...prev.library,
      ],
    }));
  }

  function addMediaRecord(kind) {
    const promptText = draftTitle.trim() || draftBody.trim() || `${kind} item`;
    setStudio((prev) => {
      const isPhoto = kind === "photo";
      const targetList = isPhoto ? prev.images : prev.library;
      return {
        ...prev,
        usage: {
          photosGenerated: prev.usage.photosGenerated + (isPhoto ? 1 : 0),
          videosGenerated: prev.usage.videosGenerated + (isPhoto ? 0 : 1),
        },
        images: isPhoto
          ? [
              {
                id: `img-${Date.now()}`,
                title: promptText,
                url: draftBody.trim(),
                createdAt: new Date().toLocaleDateString(),
              },
              ...prev.images,
            ]
          : prev.images,
        library: !isPhoto
          ? [
              {
                id: `vid-${Date.now()}`,
                title: `Video: ${promptText}`,
                body: draftBody.trim() || "Video generation record",
                kind: "video",
                createdAt: new Date().toLocaleDateString(),
              },
              ...prev.library,
            ]
          : prev.library,
      };
    });
    setDraftTitle("");
    setDraftBody("");
  }

  function exportBackup() {
    const blob = new Blob(
      [JSON.stringify({ chats, notebooks, studio }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "synthetixcore-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSend() {
    const trimmed = message.trim();
    if (!trimmed || loading || !activeChat) return;

    const currentId = activeChat.id;
    const nextHistory = [...messages, { role: "user", content: trimmed }];
    const autoTitle =
      activeChat.messages.length === 0 ? trimmed.slice(0, 34) : activeChat.title;

    setActiveSection("chat");
    setChats((prev) =>
      prev.map((c) =>
        c.id === currentId
          ? {
              ...c,
              title: autoTitle,
              messages: [...nextHistory, { role: "assistant", content: "" }],
              updatedAt: Date.now(),
            }
          : c
      )
    );

    setMessage("");
    setLoading(true);

    const updateAssistant = (content) => {
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== currentId) return c;
          const copy = [...c.messages];
          if (copy.length === 0) return c;
          copy[copy.length - 1] = { role: "assistant", content };
          return { ...c, messages: copy, updatedAt: Date.now() };
        })
      );
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(-12),
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errText = await res.text();
        let errMsg = errText || "Request failed";
        try {
          const parsed = JSON.parse(errText);
          errMsg = parsed?.error || errMsg;
        } catch {}
        updateAssistant(`Error: ${errMsg}`);
        return;
      }

      if (contentType.includes("application/json")) {
        const data = await res.json();
        updateAssistant(data?.reply || data?.error || "No response.");
        return;
      }

      if (!res.body) {
        const text = await res.text();
        updateAssistant(text || "No response.");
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

  return (
    <div className="min-h-dvh bg-[#050505] text-[#f3f4f6] flex flex-col relative overflow-hidden">
      <style jsx global>{`
        @keyframes synthFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes colorCycleDot {
          0% { background-color: #22d3ee; box-shadow: 0 0 12px #22d3ee; transform: scale(0.95); }
          25% { background-color: #a855f7; box-shadow: 0 0 12px #a855f7; transform: scale(1.15); }
          50% { background-color: #10b981; box-shadow: 0 0 12px #10b981; transform: scale(0.95); }
          75% { background-color: #f59e0b; box-shadow: 0 0 12px #f59e0b; transform: scale(1.15); }
          100% { background-color: #f43f5e; box-shadow: 0 0 12px #f43f5e; transform: scale(0.95); }
        }
        .synth-msg { animation: synthFadeIn 0.2s ease-out both; }
        .color-dot { animation: colorCycleDot 1.6s ease-in-out infinite alternate; }
      `}</style>

      {/* Header */}
      <header className="sticky top-0 z-30 h-14 px-3.5 bg-[#050505]/95 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="w-9 h-9 rounded-full hover:bg-white/10 flex flex-col items-center justify-center gap-1.5 transition active:scale-95 shrink-0"
          >
            <span className="w-4 h-[1.8px] bg-white rounded-full" />
            <span className="w-4 h-[1.8px] bg-white rounded-full" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                loading ? "color-dot" : "bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
              }`}
            />
            <h1 className="text-sm font-medium text-white truncate">
              {activeSection === "chat"
                ? activeChat?.title || "SynthetixCore"
                : activeSection[0].toUpperCase() + activeSection.slice(1)}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 relative shrink-0">
          <button
            onClick={handleNewChat}
            aria-label="New chat"
            className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition active:scale-90"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[1.8]">
              <path d="M12 20h9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            onClick={() => setMoreOpen((v) => !v)}
            aria-label="More options"
            className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>
          </button>

          {moreOpen && (
            <>
              <div onClick={() => setMoreOpen(false)} className="fixed inset-0 z-30" />
              <div className="absolute right-0 top-11 z-40 w-44 rounded-2xl bg-[#18181b] border border-white/10 shadow-2xl py-1.5 synth-msg">
                <button
                  onClick={handleRenameChat}
                  className="w-full text-left px-3.5 py-2 text-xs text-zinc-100 hover:bg-white/10"
                >
                  Rename chat
                </button>
                <button
                  onClick={handleClearChat}
                  className="w-full text-left px-3.5 py-2 text-xs text-zinc-100 hover:bg-white/10"
                >
                  Clear messages
                </button>
                <button
                  onClick={() => activeChat && handleDeleteChat(activeChat.id)}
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
          <aside className="w-full max-w-md h-full bg-[#050505] flex flex-col justify-between synth-msg">
            <div className="px-4 pt-3 pb-2 space-y-3">
              <div className="flex items-center justify-between h-11">
                <span className="text-lg font-medium text-white tracking-tight">
                  SynthetixCore
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setSearchOpen((v) => !v)}
                    aria-label="Search chats"
                    className="w-9 h-9 rounded-full hover:bg-white/10 text-zinc-200 flex items-center justify-center"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.8]">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className="w-9 h-9 rounded-full hover:bg-white/10 text-zinc-200 flex items-center justify-center"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.8]">
                      <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>

              {searchOpen && (
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats..."
                  autoFocus
                  className="w-full rounded-full bg-[#161618] text-sm text-white placeholder:text-zinc-500 px-4 py-2.5 outline-none focus:ring-1 focus:ring-white/25"
                />
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
              <div className="space-y-0.5">
                <button
                  onClick={handleNewChat}
                  className="w-full flex items-center gap-4 px-3 py-3 rounded-full text-sm text-zinc-100 hover:bg-white/10 transition"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.7]">
                    <path d="M12 20h9" strokeLinecap="round" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>New chat</span>
                </button>

                {[
                  { id: "library", label: "Library" },
                  { id: "images", label: "Images" },
                  { id: "scheduled", label: "Scheduled" },
                  { id: "business", label: "Business" },
                  { id: "more", label: "More" },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveSection(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-4 px-3 py-3 rounded-full text-sm transition ${
                      activeSection === item.id
                        ? "bg-white/10 text-white"
                        : "text-zinc-200 hover:bg-white/10"
                    }`}
                  >
                    <span className="w-5 h-5 rounded-md border border-zinc-600 flex items-center justify-center text-[10px] text-zinc-300">
                      {item.label[0]}
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="space-y-1 pt-2">
                <p className="px-3 text-xs font-medium text-zinc-400">Notebooks</p>
                <button
                  onClick={handleNewNotebook}
                  className="w-full flex items-center gap-4 px-3 py-3 rounded-full text-sm text-zinc-100 hover:bg-white/10 transition"
                >
                  <span className="w-5 h-5 flex items-center justify-center text-lg text-zinc-300">+</span>
                  <span>New notebook</span>
                </button>
                {notebooks.map((nb) => {
                  const active = selectedNotebook === nb.id;
                  return (
                    <button
                      key={nb.id}
                      onClick={() =>
                        setSelectedNotebook((prev) => (prev === nb.id ? null : nb.id))
                      }
                      className={`w-full flex items-center gap-4 px-3 py-2.5 rounded-full text-sm transition ${
                        active ? "bg-[#222226] text-white" : "text-zinc-200 hover:bg-white/10"
                      }`}
                    >
                      <span className="w-5 h-5 rounded-md border border-zinc-600 flex items-center justify-center text-[10px]">
                        N
                      </span>
                      <span className="truncate">{nb.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 pt-2">
                <div className="flex items-center justify-between px-3 py-1">
                  <span className="text-xs font-medium text-zinc-400">
                    {selectedNotebook ? "Filtered chats" : "All"}
                  </span>
                  {selectedNotebook && (
                    <button
                      onClick={() => setSelectedNotebook(null)}
                      className="text-[11px] text-zinc-400 hover:text-white"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {filteredChats.map((chat) => {
                  const isActive = chat.id === activeChat?.id && activeSection === "chat";
                  return (
                    <button
                      key={chat.id}
                      onClick={() => {
                        setActiveId(chat.id);
                        setActiveSection("chat");
                        setMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-full text-sm truncate transition ${
                        isActive
                          ? "bg-[#222226] text-white font-medium"
                          : "text-zinc-200 hover:bg-white/10"
                      }`}
                    >
                      {chat.title || "Untitled chat"}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-white/10 bg-[#050505]">
              {accountOpen && (
                <div className="mb-3 p-3 rounded-2xl bg-[#141417] border border-white/10">
                  <AuthButton onCloseMenu={() => setMenuOpen(false)} />
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Account & Settings</span>
                <button
                  onClick={() => setAccountOpen((v) => !v)}
                  aria-label="Account and settings"
                  className="w-9 h-9 rounded-full hover:bg-white/10 text-zinc-300 flex items-center justify-center transition"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.7]">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                  </svg>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {activeSection === "chat" && (
            <>
              {messages.length === 0 && (
                <div className="pt-20 text-center space-y-2 synth-msg">
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-400">
                    SynthetixCore
                  </p>
                  <h2 className="text-xl font-medium text-white">
                    Start a conversation
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Ask anything in Hindi, Hinglish, or English.
                  </p>
                </div>
              )}

              {messages.map((msg, i) => {
                const isUser = msg.role === "user";
                const isLastAssistant = !isUser && i === messages.length - 1;
                return (
                  <div
                    key={i}
                    className={`flex synth-msg ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? "bg-[#222226] text-white"
                          : "bg-[#111114] border border-white/10 text-zinc-100"
                      }`}
                    >
                      {isUser ? (
                        msg.content
                      ) : msg.content ? (
                        <>
                          {renderFormattedText(msg.content)}
                          {loading && isLastAssistant && (
                            <span className="inline-block w-2 h-2 ml-1.5 rounded-full color-dot align-middle" />
                          )}
                        </>
                      ) : (
                        <div className="flex items-center gap-2 py-0.5 text-zinc-300 text-xs">
                          <span className="w-2.5 h-2.5 rounded-full color-dot" />
                          <span>Thinking</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </>
          )}

          {activeSection === "library" && (
            <div className="space-y-4 synth-msg">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Photos</p>
                  <p className="text-xl font-semibold text-white mt-1">
                    {studio.usage.photosGenerated}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Videos</p>
                  <p className="text-xl font-semibold text-white mt-1">
                    {studio.usage.videosGenerated}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Messages</p>
                  <p className="text-xl font-semibold text-white mt-1">
                    {totalMessagesCount}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
                <p className="text-xs font-medium text-zinc-300">Log generated media</p>
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Title or prompt..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => addMediaRecord("photo")}
                    className="px-3.5 py-2 rounded-xl bg-white text-black text-xs font-medium"
                  >
                    + Photo count
                  </button>
                  <button
                    onClick={() => addMediaRecord("video")}
                    className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-medium"
                  >
                    + Video count
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {studio.library.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#111114] border border-white/10 p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{item.title}</span>
                      <span className="text-zinc-500 uppercase">{item.kind}</span>
                    </div>
                    {item.body && (
                      <p className="text-xs text-zinc-400 mt-1">{item.body}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "images" && (
            <div className="space-y-4 synth-msg">
              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
                <p className="text-xs font-medium text-zinc-300">Add image record</p>
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Image title / prompt..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Optional image URL..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={() => addMediaRecord("photo")}
                  className="px-4 py-2 rounded-xl bg-white text-black text-xs font-medium"
                >
                  Save image & count
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {studio.images.map((img) => (
                  <div
                    key={img.id}
                    className="rounded-2xl bg-[#111114] border border-white/10 p-3 space-y-2"
                  >
                    {img.url ? (
                      <img
                        src={img.url}
                        alt={img.title}
                        className="w-full h-36 object-cover rounded-xl"
                      />
                    ) : (
                      <div className="w-full h-24 rounded-xl bg-[#09090b] flex items-center justify-center text-xs text-zinc-500">
                        No preview URL
                      </div>
                    )}
                    <p className="text-xs font-medium text-white truncate">{img.title}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "scheduled" && (
            <div className="space-y-3 synth-msg">
              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 flex gap-2">
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Reminder or task..."
                  className="flex-1 rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={() => {
                    if (!draftTitle.trim()) return;
                    setStudio((prev) => ({
                      ...prev,
                      scheduled: [
                        {
                          id: `sch-${Date.now()}`,
                          title: draftTitle.trim(),
                          time: "Custom",
                          done: false,
                        },
                        ...prev.scheduled,
                      ],
                    }));
                    setDraftTitle("");
                  }}
                  className="px-4 py-2 rounded-xl bg-white text-black text-xs font-medium"
                >
                  Add
                </button>
              </div>

              {studio.scheduled.map((task) => (
                <button
                  key={task.id}
                  onClick={() =>
                    setStudio((prev) => ({
                      ...prev,
                      scheduled: prev.scheduled.map((t) =>
                        t.id === task.id ? { ...t, done: !t.done } : t
                      ),
                    }))
                  }
                  className="w-full text-left rounded-2xl bg-[#111114] border border-white/10 px-4 py-3 flex items-center justify-between text-xs"
                >
                  <span className={task.done ? "line-through text-zinc-500" : "text-white"}>
                    {task.title}
                  </span>
                  <span className="text-zinc-400">{task.done ? "Done" : task.time}</span>
                </button>
              ))}
            </div>
          )}

          {activeSection === "business" && (
            <div className="space-y-4 synth-msg">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Templates</p>
                  <p className="text-xl font-semibold text-white mt-1">{studio.business.length}</p>
                </div>
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Saved Assets</p>
                  <p className="text-xl font-semibold text-white mt-1">{studio.library.length}</p>
                </div>
                <div className="rounded-2xl bg-[#111114] border border-white/10 p-3.5">
                  <p className="text-[11px] text-zinc-400">Active Chats</p>
                  <p className="text-xl font-semibold text-white mt-1">{chats.length}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
                <p className="text-xs font-medium text-zinc-300">Quick AI Business Prompts</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Write a short Hinglish discount ad for a product.",
                    "Create 3 catchy YouTube Shorts titles and hooks.",
                    "Make a clean price list and offer message for WhatsApp.",
                  ].map((promptText, idx) => (
                    <button
                      key={idx}
                      onClick={() => { setMessage(promptText); setActiveSection("chat"); }}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] text-zinc-100 transition"
                    >
                      {promptText.slice(0, 34)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
                <p className="text-xs font-medium text-zinc-300">New Offer / Brief</p>
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Product / Campaign name..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <textarea
                  rows={2}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Price, discount tag, audience, or notes..."
                  className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={() => {
                    if (!draftTitle.trim() && !draftBody.trim()) return;
                    setStudio((prev) => ({
                      ...prev,
                      business: [
                        { id: "biz-" + Date.now(), title: draftTitle.trim() || "Business brief", body: draftBody.trim() },
                        ...prev.business,
                      ],
                    }));
                    setDraftTitle("");
                    setDraftBody("");
                  }}
                  className="px-4 py-2 rounded-xl bg-white text-black text-xs font-medium"
                >
                  Save brief
                </button>
              </div>

              <div className="space-y-2.5">
                {studio.business.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-white truncate">{item.title}</p>
                      <div className="flex items-center gap-3 shrink-0">
                        <button onClick={() => saveToLibrary(item.title, item.body, "business")} className="text-[11px] text-zinc-400 hover:text-white">Save</button>
                        <button onClick={() => { setMessage("Improve this business pitch:\n" + item.title + "\n" + item.body); setActiveSection("chat"); }} className="text-[11px] text-cyan-300 hover:underline">Use in chat</button>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400 whitespace-pre-wrap">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "more" && (
            <div className="space-y-3 synth-msg">
              <div className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3">
                <p className="text-xs font-medium text-white">Tools & Backup</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={exportBackup}
                    className="px-4 py-2 rounded-xl bg-white text-black text-xs font-medium"
                  >
                    Export JSON backup
                  </button>
                  <button
                    onClick={() => saveToLibrary("Current Chat Snapshot", activeChat?.title || "Chat", "snapshot")}
                    className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-medium"
                  >
                    Save chat to Library
                  </button>
                  <button
                    onClick={() => {
                      localStorage.removeItem(STUDIO_KEY);
                      setStudio(DEFAULT_STUDIO);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 text-xs font-medium"
                  >
                    Reset studio data
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Input */}
      <footer className="sticky bottom-0 z-20 px-4 pb-4 pt-2 bg-gradient-to-t from-[#050505] via-[#050505]/95 to-transparent">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-end gap-2 rounded-3xl border border-white/15 bg-[#141417] px-4 py-2.5 focus-within:border-white/35 transition">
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
              placeholder="Message SynthetixCore..."
              className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 resize-none outline-none max-h-32 py-1.5"
            />
            <button
              onClick={handleSend}
              disabled={loading || !message.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 text-black flex items-center justify-center shrink-0 transition active:scale-90"
            >
              {loading ? (
                <span className="w-3.5 h-3.5 rounded-full color-dot" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-[2.4]">
                  <path d="M12 19V5" strokeLinecap="round" />
                  <path d="M6 11l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
