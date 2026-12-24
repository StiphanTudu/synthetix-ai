import { NextResponse } from "next/server";

export async function POST(request) {
    try {
        const { message } = await request.json();

        if (!message) {
            return NextResponse.json(
                { error: "Message is required" },
                { status: 400 }
            );
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return NextResponse.json(
                { error: "GEMINI_API_KEY is not set" },
                { status: 500 }
            );
        }

        const geminiUrl =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" +
            apiKey;

        const geminiRes = await fetch(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [{ text: message }],
                    },
                ],
            }),
        });

        if (!geminiRes.ok) {
            const errText = await geminiRes.text();
            return NextResponse.json(
                { error: "Gemini API error: " + errText },
                { status: 500 }
            );
        }

        const data = await geminiRes.json();
        const reply =
            data?.candidates?.[0]?.content?.parts?.[0]?.text ||
            "No response from Gemini.";

        return NextResponse.json({ reply });
    } catch (error) {
        return NextResponse.json(
            { error: error.message || "Server error" },
            { status: 500 }
        );
    }
}
