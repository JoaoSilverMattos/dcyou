import { NextResponse } from "next/server";
import { searchStore } from "@/lib/steam";

/** GET /api/games/search?q=... — busca pública na loja da Steam (sem chave). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 80) return NextResponse.json([]);
  try {
    return NextResponse.json(await searchStore(q), { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
