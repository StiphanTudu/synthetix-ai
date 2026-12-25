import { NextResponse } from "next/server";

function dataUrlToParts(dataUrl = "") {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function decodeTextAttachment(att) {
  const parsed = dataUrlToParts(att.dataUrl || "");
  if (!parsed) return "";
  try {
    return Buffer.from(parsed.data, "base64").toString("utf8").slice(0, 8000);
  } catch {
    return "";
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const prompt = String(body.message || body.prompt || "").trim();
    const history = Array.isArray(body.history) ? body.history : [];
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY missing" }, { status: 500 });
    }

    const contents = history
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.text)
      .slice(-12)
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.text) }],
      }));

    const parts = [];
    const textNotes = [];

    for (const att of attachments) {
      if (att?.type?.startsWith("image/") && att?.dataUrl) {
        const img = dataUrlToParts(att.dataUrl);
        if (img) {
          parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
        }
      } else if (att?.dataUrl) {
        const decoded = decodeTextAttachment(att);
        if (decoded) textNotes.push(`[File: ${att.name || "file"}]\n${decoded}`);
      }
    }

    const combinedPrompt =
      [prompt, ...textNotes].filter(Boolean).join("\n\n") || "Analyze the attached file.";
    parts.push({ text: combinedPrompt });
    contents.push({ role: "user", parts });

    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Upstream error" },
        { status: res.status }
      );
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";

    return NextResponse.json({ reply, text: reply });
  } catch (err) {
    return NextResponse.json({ error: err?.message || "Request failed" }, { status: 500 });
  }
}
