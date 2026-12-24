import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json(
    { error: "video generation API is not configured yet on the server." },
    { status: 501 }
  );
}
