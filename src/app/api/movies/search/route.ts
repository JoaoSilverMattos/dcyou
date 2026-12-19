import { NextResponse } from "next/server";
import { searchMovies } from "@/lib/catalog";

/** GET /api/movies/search?q=... — catálogo de filmes da Apple (sem chave). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100) return NextResponse.json([]);
  try {
    return NextResponse.json(await searchMovies(q), { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
