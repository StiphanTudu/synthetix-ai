export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  return Response.json({ reply: `Echo: ${body.message || 'Hello'}` });
}
