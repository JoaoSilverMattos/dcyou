import "server-only";
import { searchStore } from "@/lib/steam";

/** Buscas nos catálogos públicos (sem chave). Usadas pelas rotas de busca e pelo assistente. */

export type MovieHit = { id: string; title: string; year: number | null; genre: string; cover: string | null };
export type BookHit = { id: string; title: string; author: string; year: number | null; cover: string | null };
export type GameHit = { id: string; title: string };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type ItunesItem = { kind?: string; trackId: number; trackName: string; releaseDate?: string; artworkUrl100?: string; primaryGenreName?: string };

async function itunes(q: string, country: string) {
  const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=${country}&limit=50`, { next: { revalidate: 86400 } });
  if (!r.ok) return [];
  const j = (await r.json()) as { results?: ItunesItem[] };
  // o filtro media=movie da Apple parou de responder: busca geral e fica só com filmes
  return (j.results ?? []).filter((m) => m.kind === "feature-movie" && m.trackId && m.trackName);
}

/** Filmes (catálogo da Apple; Brasil primeiro, completa com EUA). Títulos que batem vêm antes. */
export async function searchMovies(q: string, limit = 8): Promise<MovieHit[]> {
  let items = await itunes(q, "BR");
  if (items.length < 4) {
    const seen = new Set(items.map((m) => m.trackId));
    items = [...items, ...(await itunes(q, "US")).filter((m) => !seen.has(m.trackId))];
  }
  const nq = norm(q);
  return items
    .map((m, i) => ({ m, score: (norm(m.trackName).startsWith(nq) ? 0 : norm(m.trackName).includes(nq) ? 1 : 2) * 100 + i }))
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ m }) => ({
      id: String(m.trackId),
      title: m.trackName.slice(0, 200),
      year: m.releaseDate ? Number(m.releaseDate.slice(0, 4)) || null : null,
      genre: m.primaryGenreName ?? "",
      cover: m.artworkUrl100 ? m.artworkUrl100.replace(/\/\d+x\d+bb\.(jpg|png)$/, "/600x900bb.jpg") : null,
    }));
}

/** Livros (Open Library). */
export async function searchBooks(q: string, limit = 8): Promise<BookHit[]> {
  const r = await fetch(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=12&fields=key,title,author_name,cover_i,first_publish_year`,
    { headers: { "User-Agent": "dcyou (estante de livros)" }, next: { revalidate: 86400 } },
  );
  if (!r.ok) return [];
  const j = (await r.json()) as { docs?: { key: string; title: string; author_name?: string[]; cover_i?: number; first_publish_year?: number }[] };
  return (j.docs ?? [])
    .filter((d) => d.key?.startsWith("/works/"))
    .map((d) => ({
      id: d.key.replace("/works/", ""),
      title: d.title.slice(0, 200),
      author: (d.author_name ?? []).slice(0, 2).join(", ").slice(0, 120),
      year: d.first_publish_year ?? null,
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
    }))
    .sort((a, b) => Number(!!b.cover) - Number(!!a.cover))
    .slice(0, limit);
}

/** Jogos (loja da Steam). */
export async function searchGames(q: string, limit = 8): Promise<GameHit[]> {
  const list = (await searchStore(q)) as { appid: number; name: string }[];
  return list.slice(0, limit).map((g) => ({ id: String(g.appid), title: g.name.slice(0, 120) }));
}

type WikiPage = { title: string; index?: number; description?: string; thumbnail?: { source: string } };

async function wikiQuery(lang: "pt" | "en", params: string): Promise<WikiPage[]> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|description&piprop=thumbnail&pithumbsize=600&pilicense=any&${params}`;
  const get = () => fetch(url, { headers: { "User-Agent": "dcyou/1.0 (https://dcyou.com.br; estante de filmes)", "Api-User-Agent": "dcyou/1.0 (https://dcyou.com.br)" }, next: { revalidate: 604800 } });
  let r = await get();
  if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1500)); r = await get(); }
  if (!r.ok) return [];
  const j = (await r.json()) as { query?: { pages?: Record<string, WikiPage> } };
  return Object.values(j.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
}

/**
 * Pôster de filme pela Wikipedia (quando a Apple não tem o filme).
 * Só aceita página cuja descrição diz que é um filme (e do ano certo, se vier o ano).
 */
export async function wikiPoster(title: string, year?: number | null): Promise<string | null> {
  const want = norm(title).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length > 2);
  for (const lang of ["pt", "en"] as const) {
    const word = lang === "pt" ? "filme" : "film";
    // 1º o título exato ("X (filme)", "X (filme de 2007)", "X"); se não achar, a busca
    const exact = [`${title} (${word})`, year ? (lang === "pt" ? `${title} (filme de ${year})` : `${title} (${year} film)`) : "", title].filter(Boolean).join("|");
    let pages: WikiPage[] = (await wikiQuery(lang, `titles=${encodeURIComponent(exact)}`)).map((p) => ({ ...p, index: 0 }));
    if (!pick(pages)) pages = await wikiQuery(lang, `generator=search&gsrlimit=8&gsrsearch=${encodeURIComponent(`${title} ${year ?? ""} ${word}`.replace(/\s+/g, " ").trim())}`);
    const best = pick(pages);
    if (best) return best.thumbnail!.source.replace(/\?.*$/, "").replace(/\(/g, "%28").replace(/\)/g, "%29");
  }
  return null;

  function pick(pages: WikiPage[]) {
    const scored = pages
      .filter((p) => p.thumbnail?.source.startsWith("https://upload.wikimedia.org/") && /(^|[^a-z])filme?([^a-z]|$)/.test(norm(p.description ?? "")))
      .map((p) => {
        const d = norm(p.description ?? ""), t = norm(p.title);
        const overlap = want.filter((w) => t.includes(w)).length / Math.max(want.length, 1);
        const yearOk = !year || d.includes(String(year)) || t.includes(String(year));
        return { p, yearOk, s: overlap + (yearOk ? 1 : 0) - (p.index ?? 0) * 0.01 };
      })
      .filter((x) => (year ? x.yearOk : x.s >= 0.5))
      .sort((a, b) => b.s - a.s);
    return scored[0]?.p ?? null;
  }
}
