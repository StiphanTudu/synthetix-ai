"use client";

import { useEffect, useRef, useState } from "react";
import AuthButton from "./components/AuthButton";

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend() {
    const trimmed = message.trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: "user", content: trimmed }];
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setMessage("");
    setLoading(true);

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
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: `Error: ${errMsg}`,
          };
          return copy;
        });
        return;
      }

      if (contentType.includes("application/json")) {
        const data = await res.json();
        const reply = data?.reply || data?.error || "No response.";
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: reply };
          return copy;
        });
        return;
      }

      if (!res.body) {
        const text = await res.text();
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: text || "No response.",
          };
          return copy;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch (err) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: `Error: ${err?.message || "Network error"}`,
        };
        return copy;
      });
    } finally {
      setLoading(false);
    }
  }

  function startNewChat() {
    setMessages([]);
    setMenuOpen(false);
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
        .synth-msg {
          animation: synthFadeIn 0.22s ease-out both;
        }
      `}</style>

      <header className="sticky top-0 z-30 h-14 px-4 border-b border-cyan-500/15 bg-[#0a101d]/85 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="w-9 h-9 rounded-xl border border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/50 flex flex-col items-center justify-center gap-1.5 transition active:scale-95"
          >
            <span className="w-4 h-0.5 bg-cyan-300 rounded-full" />
            <span className="w-4 h-0.5 bg-slate-200 rounded-full" />
            <span className="w-4 h-0.5 bg-cyan-300 rounded-full" />
          </button>
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
            <h1 className="text-sm sm:text-base font-semibold tracking-wide text-slate-100 truncate">
              SynthetixCore
            </h1>
          </div>
        </div>

        <button
          onClick={startNewChat}
          className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:border-cyan-400/40 text-slate-200 transition active:scale-95"
        >
          New chat
        </button>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[#0b1220] border-r border-cyan-500/20 p-4 flex flex-col justify-between synth-msg">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <span className="text-sm font-semibold tracking-wider text-cyan-300 uppercase">
                  Synthetix Menu
                </span>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="text-xs px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
              </div>

              <button
                onClick={startNewChat}
                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-sm text-cyan-100 hover:bg-cyan-500/20 transition"
              >
                New conversation
              </button>

              <div className="pt-2">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">
                  Account & OAuth
                </p>
                <AuthButton onCloseMenu={() => setMenuOpen(false)} />
              </div>
            </div>

            <div className="text-[11px] text-slate-500 border-t border-slate-800/80 pt-3">
              SynthetixCore AI
            </div>
          </aside>
        </div>
      )}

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
                  {msg.content || (loading && !isUser ? "Thinking..." : "")}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </main>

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
                <span className="w-3.5 h-3.5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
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
