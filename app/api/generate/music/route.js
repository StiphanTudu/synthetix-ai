import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json(
    { error: "music generation API is not configured yet on the server." },
    { status: 501 }
  );
}
