import { NextResponse } from "next/server";

const SYSTEM_INSTRUCTION = `You are SynthetixCore AI, a helpful, smart, and friendly assistant.
- Understand typos, shorthand, broken grammar, and incomplete sentences (e.g., "Helo", "Indian kitna rajya hai", "Or kya kya naam hia") without complaining.
- Reply in the same language/style as the user (Hindi, Hinglish, or English).
- Use clean formatting with short paragraphs and bullet points when helpful.
- Keep answers accurate and concise.`;

export async function POST(req) {
  try {
    const body = await req.json();
    const message = String(body?.message || body?.prompt || "").trim();
    const history = Array.isArray(body?.history) ? body.history : [];

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing in environment variables." },
        { status: 500 }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    const contents = [
      ...history.slice(-12).map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: String(item.content ?? item.text ?? "") }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(
      apiKey
    )}`;

    const upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents,
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text();
      return NextResponse.json(
        { error: errText || "Gemini streaming error" },
        { status: upstream.status || 500 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        const reader = upstream.body.getReader();
        let buffer = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;

              const jsonStr = trimmed.slice(5).trim();
              if (!jsonStr || jsonStr === "[DONE]") continue;

              try {
                const parsed = JSON.parse(jsonStr);
                const text =
                  parsed?.candidates?.[0]?.content?.parts
                    ?.map((p) => p?.text || "")
                    .join("") || "";
                if (text) {
                  controller.enqueue(encoder.encode(text));
                }
              } catch {
                // incomplete JSON chunk skip
              }
            }
          }
        } catch (err) {
          controller.enqueue(encoder.encode(`\n[Error: ${err.message}]`));
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
