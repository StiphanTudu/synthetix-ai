"use client";

import { useState } from "react";

export default function ChatPage() {
    const [message, setMessage] = useState("");
    const [response, setResponse] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSend() {
        if (!message.trim()) return;

        setLoading(true);
        setError("");
        setResponse("");

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message }),
            });

            if (!res.ok) {
                throw new Error("Request failed with status " + res.status);
            }

            const data = await res.json();
            setResponse(data.reply || data.message || "No response received.");
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ maxWidth: 600, margin: "40px auto", padding: 20 }}>
            <h1>SynthetixCore Chat</h1>

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your message..."
                    style={{ flex: 1, padding: 10, borderRadius: 6, border: "1px solid #ccc" }}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") handleSend();
                    }}
                />
                <button
                    onClick={handleSend}
                    disabled={loading}
                    style={{
                        padding: "10px 20px",
                        borderRadius: 6,
                        border: "none",
                        backgroundColor: loading ? "#9aa3b2" : "#0f3460",
                        color: "#fff",
                        cursor: loading ? "not-allowed" : "pointer",
                    }}
                >
                    {loading ? "Sending..." : "Send"}
                </button>
            </div>

            {loading && (
                <p style={{ marginTop: 20, color: "#555" }}>⏳ Waiting for response...</p>
            )}

            {error && (
                <p style={{ marginTop: 20, color: "#c0392b" }}>❌ {error}</p>
            )}

            {response && (
                <div
                    style={{
                        marginTop: 20,
                        padding: 15,
                        borderRadius: 8,
                        backgroundColor: "#f0f4ff",
                        border: "1px solid #d0d7e2",
                        whiteSpace: "pre-wrap",
                    }}
                >
                    <strong>Response:</strong>
                    <p style={{ marginTop: 8 }}>{response}</p>
                </div>
            )}
        </div>
    );
}
