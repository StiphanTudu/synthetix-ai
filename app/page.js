"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "synthetix_chats_v1";

function formatInline(text) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function MessageContent({ content }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 leading-relaxed break-words">
      {parts.map((part, pIdx) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const code = part.replace(/^```[a-zA-Z]*\n?/, "").replace(/```$/, "");
          return (
            <pre
              key={pIdx}
              className="bg-black/60 border border-neutral-700 rounded-xl p-3 overflow-x-auto text-xs font-mono text-emerald-300"
            >
              <code>{code}</code>
            </pre>
          );
        }

        const lines = part.split("\n");
        return (
          <div key={pIdx} className="space-y-1.5">
            {lines.map((line, idx) => {
              if (!line.trim()) return <div key={idx} className="h-2" />;
              const trimmed = line.trim();
              if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
                return (
                  <div key={idx} className="flex gap-2 pl-2">
                    <span>•</span>
                    <span>{formatInline(trimmed.slice(2))}</span>
                  </div>
                );
              }
              return <p key={idx}>{formatInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mode, setMode] = useState("Synthetix Auto");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [feedback, setFeedback] = useState({});
  const [attachedFile, setAttachedFile] = useState(null);

  const abortRef = useRef(null);
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved) && saved.length > 0) {
        setChats(saved);
        setActiveId(saved[0].id);
        return;
      }
    } catch {}
    const initial = {
      id: String(Date.now()),
      title: "New Chat",
      messages: [
        {
          role: "assistant",
          content:
            "Namaste! Main **SynthetixCore AI** hoon. Short ya typo mein bhi likhoge to samajh jaunga.",
        },
      ],
    };
    setChats([initial]);
    setActiveId(initial.id);
  }, []);

  useEffect(() => {
    if (chats.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
      } catch {}
    }
  }, [chats]);

  const activeChat = chats.find((c) => c.id === activeId) || chats[0];
  const messages = activeChat?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  function createNewChat() {
    const id = String(Date.now());
    const newChat = {
      id,
      title: "New Chat",
      messages: [
        {
          role: "assistant",
          content: "Nayi chat shuru! Kya jaanna hai?",
        },
      ],
    };
    setChats((prev) => [newChat, ...prev]);
    setActiveId(id);
    setSidebarOpen(false);
  }

  function updateChatMessages(chatId, updater, newTitle) {
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              title: newTitle || c.title,
              messages: updater(c.messages),
            }
          : c
      )
    );
  }

  async function runStream(chatId, historyForApi) {
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    updateChatMessages(chatId, (msgs) => [...msgs, { role: "assistant", content: "" }]);

    const lastUser = historyForApi[historyForApi.length - 1]?.content || "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: lastUser,
          history: historyForApi.slice(-10),
          mode,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || "Request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let aiText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        aiText += decoder.decode(value, { stream: true });

        updateChatMessages(chatId, (msgs) => {
          const copy = [...msgs];
          copy[copy.length - 1] = { role: "assistant", content: aiText };
          return copy;
        });
      }
    } catch (err) {
      const msg =
        err?.name === "AbortError"
          ? "\n*(Response stopped)*"
          : `Error: ${err.message}`;
      updateChatMessages(chatId, (msgs) => {
        const copy = [...msgs];
        const prevText = copy[copy.length - 1]?.content || "";
        copy[copy.length - 1] = {
          role: "assistant",
          content: prevText ? `${prevText}\n${msg}` : msg,
        };
        return copy;
      });
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  async function sendMessage(e) {
    e?.preventDefault();
    if (!activeChat || loading) return;

    const rawText = input.trim();
    const attachmentNote = attachedFile ? `\n[Attached: ${attachedFile.name}]` : "";
    const finalText = `${rawText}${attachmentNote}`.trim();
    if (!finalText) return;

    const nextMessages = [...messages, { role: "user", content: finalText }];
    const title =
      activeChat.title === "New Chat"
        ? rawText.slice(0, 28) || attachedFile?.name || "New Chat"
        : activeChat.title;

    updateChatMessages(activeChat.id, () => nextMessages, title);
    setInput("");
    setAttachedFile(null);

    await runStream(activeChat.id, nextMessages);
  }

  function stopStreaming() {
    abortRef.current?.abort();
  }

  function regenerateLast() {
    if (!activeChat || loading) return;
    const trimmed = [...messages];
    while (trimmed.length && trimmed[trimmed.length - 1].role === "assistant") {
      trimmed.pop();
    }
    if (!trimmed.length) return;
    updateChatMessages(activeChat.id, () => trimmed);
    runStream(activeChat.id, trimmed);
  }

  async function copyText(text, idx) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {}
  }

  function speakText(text) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ""));
    window.speechSynthesis.speak(utter);
  }

  function startVoiceInput() {
    if (typeof window === "undefined") return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "hi-IN";
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.start();
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col">
      <header className="sticky top-0 z-20 bg-neutral-950/90 backdrop-blur border-b border-neutral-800/80 px-3 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center text-lg"
            title="Chats"
          >
            ☰
          </button>
          <div>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="bg-transparent text-sm font-semibold outline-none cursor-pointer"
            >
              <option className="bg-neutral-900" value="Synthetix Auto">
                Synthetix Auto
              </option>
              <option className="bg-neutral-900" value="Fast Hindi/Hinglish">
                Fast Hindi/Hinglish
              </option>
              <option className="bg-neutral-900" value="Study & Code">
                Study & Code
              </option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={createNewChat}
            className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center text-base"
            title="New Chat"
          >
            ✎
          </button>
          <button
            onClick={() => {
              localStorage.removeItem(STORAGE_KEY);
              window.location.reload();
            }}
            className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center text-base"
            title="Reset History"
          >
            ⋯
          </button>
        </div>
      </header>

      {sidebarOpen && (
        <aside className="fixed inset-y-0 left-0 z-30 w-64 bg-neutral-900 border-r border-neutral-800 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
            <span className="text-sm font-semibold">Saved Chats</span>
            <button
              onClick={() => setSidebarOpen(false)}
              className="text-xs px-2 py-1 rounded bg-neutral-800"
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1">
            {chats.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setActiveId(c.id);
                  setSidebarOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs truncate ${
                  c.id === activeChat?.id ? "bg-neutral-800 text-white" : "text-neutral-300 hover:bg-neutral-800/60"
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </aside>
      )}

      <main className="flex-1 overflow-y-auto px-4 py-5 pb-32 max-w-3xl w-full mx-auto space-y-5">
        {messages.map((m, i) => (
          <div key={i} className="space-y-1.5">
            <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === "user"
                    ? "bg-neutral-800 text-white rounded-br-sm"
                    : "bg-neutral-900/90 border border-neutral-800 text-neutral-100 rounded-bl-sm"
                }`}
              >
                {m.content ? (
                  <MessageContent content={m.content} />
                ) : (
                  <span className="text-neutral-400 animate-pulse">Soch raha hoon...</span>
                )}
              </div>
            </div>

            {m.role === "assistant" && m.content && (
              <div className="flex items-center gap-3 px-1 text-xs text-neutral-400">
                <button
                  onClick={() => setFeedback((f) => ({ ...f, [i]: "up" }))}
                  className={feedback[i] === "up" ? "text-emerald-400" : "hover:text-white"}
                  title="Like"
                >
                  👍
                </button>
                <button
                  onClick={() => setFeedback((f) => ({ ...f, [i]: "down" }))}
                  className={feedback[i] === "down" ? "text-rose-400" : "hover:text-white"}
                  title="Dislike"
                >
                  👎
                </button>
                {i === messages.length - 1 && !loading && (
                  <button onClick={regenerateLast} className="hover:text-white" title="Regenerate">
                    ↻
                  </button>
                )}
                <button
                  onClick={() => copyText(m.content, i)}
                  className="hover:text-white"
                  title="Copy"
                >
                  {copiedIdx === i ? "Copied" : "📋"}
                </button>
                <button onClick={() => speakText(m.content)} className="hover:text-white" title="Listen">
                  🔊
                </button>
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </main>

      <div className="fixed bottom-0 inset-x-0 z-20 bg-gradient-to-t from-neutral-950 via-neutral-950/95 to-transparent pt-3 pb-4 px-3">
        <div className="max-w-3xl mx-auto space-y-2">
          <div className="text-[11px] text-center text-neutral-500">
            SynthetixCore AI can make mistakes.
          </div>

          {attachedFile && (
            <div className="flex items-center justify-between text-xs bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5">
              <span className="truncate">{attachedFile.name}</span>
              <button onClick={() => setAttachedFile(null)} className="text-neutral-400 hover:text-white">
                ✕
              </button>
            </div>
          )}

          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 rounded-full px-3 py-2 shadow-lg"
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => setAttachedFile(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-8 h-8 rounded-full hover:bg-neutral-800 flex items-center justify-center text-lg"
              title="Attach"
            >
              +
            </button>

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Synthetix..."
              className="flex-1 bg-transparent text-sm outline-none px-1"
            />

            <button
              type="button"
              onClick={startVoiceInput}
              className="w-8 h-8 rounded-full hover:bg-neutral-800 flex items-center justify-center text-sm"
              title="Voice Input"
            >
              🎤
            </button>

            {loading ? (
              <button
                type="button"
                onClick={stopStreaming}
                className="px-3 h-8 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-medium"
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                className="px-3.5 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-xs font-medium"
              >
                Send
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
