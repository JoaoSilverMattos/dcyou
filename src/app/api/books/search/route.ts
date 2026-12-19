import { NextResponse } from "next/server";

/** GET /api/books/search?q=... — Open Library (gratuito, sem chave). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100) return NextResponse.json([]);
  try {
    const r = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=12&fields=key,title,author_name,cover_i,first_publish_year`,
      { headers: { "User-Agent": "dcyou (estante de livros)" }, next: { revalidate: 86400 } },
    );
    if (!r.ok) return NextResponse.json([], { status: 502 });
    const j = (await r.json()) as { docs?: { key: string; title: string; author_name?: string[]; cover_i?: number; first_publish_year?: number }[] };
    const out = (j.docs ?? [])
      .filter((d) => d.key?.startsWith("/works/"))
      .map((d) => ({
        id: d.key.replace("/works/", ""),
        title: d.title.slice(0, 200),
        author: (d.author_name ?? []).slice(0, 2).join(", ").slice(0, 120),
        year: d.first_publish_year ?? null,
        cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
      }))
      // com capa primeiro
      .sort((a, b) => Number(!!b.cover) - Number(!!a.cover))
      .slice(0, 8);
    return NextResponse.json(out, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
