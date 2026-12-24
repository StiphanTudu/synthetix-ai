"use client";

import { useState } from "react";
import AuthButton from "./components/AuthButton";

export default function ChatPage() {
    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);

    async function handleSend() {
        if (!message.trim() || loading) return;

        const userMessage = message.trim();
        setMessages((prev) => [...prev, { role: "user", text: userMessage }]);
        setMessage("");
        setLoading(true);

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: userMessage }),
            });

            const data = await res.json();
            const reply = data.reply || data.error || "No response.";

            setMessages((prev) => [...prev, { role: "ai", text: reply }]);
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { role: "ai", text: "❌ Error: " + err.message },
            ]);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[80vh]">
                <div className="bg-slate-900 p-4 flex items-center justify-between border-b border-slate-700">
                    <h1 className="text-xl font-bold text-white">SynthetixCore Chat</h1>
                    <AuthButton />
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.length === 0 && (
                        <p className="text-center text-slate-400 mt-10">
                            Start a conversation...
                        </p>
                    )}

                    {messages.map((msg, index) => (
                        <div
                            key={index}
                            className={`flex ${
                                msg.role === "user" ? "justify-end" : "justify-start"
                            }`}
                        >
                            <div
                                className={`max-w-[75%] px-4 py-2 rounded-2xl whitespace-pre-wrap ${
                                    msg.role === "user"
                                        ? "bg-blue-600 text-white"
                                        : "bg-slate-700 text-slate-100"
                                }`}
                            >
                                {msg.text}
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="flex justify-start">
                            <div className="bg-slate-700 text-slate-300 px-4 py-2 rounded-2xl animate-pulse">
                                Thinking...
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-slate-900 border-t border-slate-700 flex gap-2">
                    <input
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") handleSend();
                        }}
                        placeholder="Type your message..."
                        className="flex-1 bg-slate-800 text-white px-4 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                        onClick={handleSend}
                        disabled={loading}
                        className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-600 text-white font-semibold px-6 py-2 rounded-xl transition"
                    >
                        {loading ? "..." : "Send"}
                    </button>
                </div>
            </div>
        </div>
    );
}
