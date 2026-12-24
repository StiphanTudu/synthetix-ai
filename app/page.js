"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AuthButton from "./components/AuthButton";

const STORAGE_KEY = "synthetix_chats_v1";

function createChat(index = 1) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Chat ${index}`,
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
        <strong key={idx} className="font-semibold text-cyan-200">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function ChatPage() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChats(parsed);
          setActiveId(parsed[0].id);
          setHydrated(true);
          return;
        }
      }
    } catch {}
    const initial = createChat(1);
    setChats([initial]);
    setActiveId(initial.id);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch {}
  }, [chats, hydrated]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId) || chats[0] || null,
    [chats, activeId]
  );

  const messages = activeChat?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading, activeId]);

  function handleNewChat() {
    if (loading) return;
    const next = createChat(chats.length + 1);
    setChats((prev) => [next, ...prev]);
    setActiveId(next.id);
    setMenuOpen(false);
    setMoreOpen(false);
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

  async function handleSend() {
    const trimmed = message.trim();
    if (!trimmed || loading || !activeChat) return;

    const currentId = activeChat.id;
    const nextHistory = [...messages, { role: "user", content: trimmed }];
    const autoTitle =
      activeChat.messages.length === 0
        ? trimmed.slice(0, 32)
        : activeChat.title;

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
    <div className="min-h-dvh bg-[#070b14] text-slate-100 flex flex-col relative overflow-hidden">
      <style jsx global>{`
        @keyframes synthFadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes colorCycleDot {
          0% {
            background-color: #22d3ee;
            box-shadow: 0 0 12px #22d3ee;
            transform: scale(0.95);
          }
          25% {
            background-color: #a855f7;
            box-shadow: 0 0 12px #a855f7;
            transform: scale(1.15);
          }
          50% {
            background-color: #10b981;
            box-shadow: 0 0 12px #10b981;
            transform: scale(0.95);
          }
          75% {
            background-color: #f59e0b;
            box-shadow: 0 0 12px #f59e0b;
            transform: scale(1.15);
          }
          100% {
            background-color: #f43f5e;
            box-shadow: 0 0 12px #f43f5e;
            transform: scale(0.95);
          }
        }
        .synth-msg {
          animation: synthFadeIn 0.22s ease-out both;
        }
        .color-dot {
          animation: colorCycleDot 1.6s ease-in-out infinite alternate;
        }
      `}</style>

      {/* Top Header */}
      <header className="sticky top-0 z-30 h-14 px-3.5 border-b border-cyan-500/15 bg-[#0a101d]/90 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="w-9 h-9 rounded-full border border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/50 flex flex-col items-center justify-center gap-1.5 transition active:scale-95 shrink-0"
          >
            <span className="w-4 h-0.5 bg-cyan-300 rounded-full" />
            <span className="w-4 h-0.5 bg-slate-200 rounded-full" />
            <span className="w-4 h-0.5 bg-cyan-300 rounded-full" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                loading
                  ? "color-dot"
                  : "bg-cyan-400 shadow-[0_0_10px_#22d3ee]"
              }`}
            />
            <h1 className="text-sm font-semibold tracking-wide text-slate-100 truncate">
              {activeChat?.title || "SynthetixCore"}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 relative shrink-0">
          {/* Circle + Pencil New Chat */}
          <button
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
            className="w-9 h-9 rounded-full border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 flex items-center justify-center transition active:scale-90"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 fill-none stroke-current stroke-[2]"
            >
              <path
                d="M12 20h9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Three Dots Menu */}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            aria-label="More options"
            className="w-9 h-9 rounded-full border border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/50 text-slate-200 flex items-center justify-center transition active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>
          </button>

          {moreOpen && (
            <>
              <div
                onClick={() => setMoreOpen(false)}
                className="fixed inset-0 z-30"
              />
              <div className="absolute right-0 top-11 z-40 w-44 rounded-2xl border border-cyan-500/20 bg-[#0d1526] shadow-2xl py-1.5 synth-msg">
                <button
                  onClick={handleRenameChat}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800/80 transition"
                >
                  Rename chat
                </button>
                <button
                  onClick={handleClearChat}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800/80 transition"
                >
                  Clear messages
                </button>
                <button
                  onClick={() => activeChat && handleDeleteChat(activeChat.id)}
                  className="w-full text-left px-3.5 py-2 text-xs text-rose-300 hover:bg-rose-500/10 transition"
                >
                  Delete chat
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Slide-out Drawer Menu with Saved Chats */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-72 max-w-[84vw] h-full bg-[#0b1220] border-r border-cyan-500/20 p-4 flex flex-col justify-between synth-msg">
            <div className="space-y-4 overflow-y-auto pr-1">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <span className="text-sm font-semibold tracking-wider text-cyan-300 uppercase">
                  SynthetixCore
                </span>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="text-xs px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
              </div>

              <button
                onClick={handleNewChat}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs font-medium text-cyan-100 hover:bg-cyan-500/20 transition"
              >
                <span>New chat</span>
                <span>Pencil</span>
              </button>

              <div className="space-y-1.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Saved chats
                </p>
                {chats.map((chat) => {
                  const isActive = chat.id === activeChat?.id;
                  return (
                    <div
                      key={chat.id}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                        isActive
                          ? "bg-cyan-500/15 border border-cyan-400/35 text-cyan-100"
                          : "bg-slate-900/60 border border-slate-800/80 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <button
                        onClick={() => {
                          setActiveId(chat.id);
                          setMenuOpen(false);
                        }}
                        className="flex-1 text-left truncate"
                      >
                        {chat.title || "Untitled chat"}
                      </button>
                      <button
                        onClick={() => handleDeleteChat(chat.id)}
                        aria-label="Delete saved chat"
                        className="text-[11px] text-slate-500 hover:text-rose-300 px-1"
                      >
                        Del
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">
                  Account
                </p>
                <AuthButton onCloseMenu={() => setMenuOpen(false)} />
              </div>
            </div>

            <div className="text-[11px] text-slate-500 border-t border-slate-800/80 pt-3 mt-3">
              SynthetixCore AI
            </div>
          </aside>
        </div>
      )}

      {/* Messages Area */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="pt-16 text-center space-y-2 synth-msg">
              <p className="text-xs uppercase tracking-[0.22em] text-cyan-400/80">
                SynthetixCore
              </p>
              <h2 className="text-xl font-medium text-slate-100">
                Start a conversation
              </h2>
              <p className="text-xs text-slate-400">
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
                className={`flex synth-msg ${
                  isUser ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? "bg-cyan-500/15 border border-cyan-400/35 text-cyan-50"
                      : "bg-[#101829] border border-slate-800 text-slate-100"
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
                    <div className="flex items-center gap-2 py-0.5 text-slate-300 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full color-dot" />
                      <span>Thinking</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </main>

      {/* Bottom Input Box with Inside Arrow Send */}
      <footer className="sticky bottom-0 z-20 px-4 pb-4 pt-2 bg-gradient-to-t from-[#070b14] via-[#070b14]/95 to-transparent">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-end gap-2 rounded-3xl border border-cyan-500/25 bg-[#0e1626] px-4 py-2.5 shadow-[0_0_25px_rgba(34,211,238,0.06)] focus-within:border-cyan-400/60 transition">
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
              className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 resize-none outline-none max-h-32 py-1.5"
            />
            <button
              onClick={handleSend}
              disabled={loading || !message.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 flex items-center justify-center shrink-0 transition active:scale-90"
            >
              {loading ? (
                <span className="w-3.5 h-3.5 rounded-full color-dot" />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 fill-none stroke-current stroke-[2.4]"
                >
                  <path d="M12 19V5" strokeLinecap="round" />
                  <path
                    d="M6 11l6-6 6 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
