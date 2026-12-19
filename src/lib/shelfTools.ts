import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { searchBooks, searchGames, searchMovies, wikiPoster } from "@/lib/catalog";

/**
 * Ações que o assistente pode pedir. Rodam com o login de quem está conversando
 * (cliente do Supabase da própria pessoa + RLS): só mexem na estante DELA.
 */

export type Kind = "filme" | "livro" | "jogo";
const TABLE: Record<Kind, "movies" | "books" | "games"> = { filme: "movies", livro: "books", jogo: "games" };
export const STATUS: Record<Kind, string[]> = {
  filme: ["assistido", "assistindo", "quero", "abandonado"],
  livro: ["lido", "lendo", "quero", "abandonado"],
  jogo: ["jogando", "zerado", "quero", "abandonado", "biblioteca"],
};
const DEFAULT_STATUS: Record<Kind, string> = { filme: "assistido", livro: "lido", jogo: "zerado" };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const manualId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const isKind = (k: unknown): k is Kind => k === "filme" || k === "livro" || k === "jogo";
const clampRating = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(1, Math.min(10, Math.round(n))) : null);

type Item = { titulo?: unknown; ano?: unknown; status?: unknown; nota?: unknown; favorito?: unknown; id_catalogo?: unknown };
type Row = { id: string; title: string; year?: number | null; cover?: string | null; status: string; rating: number | null; favorite: boolean; external_id: string };

async function shelf(db: SupabaseClient, userId: string, kind: Kind): Promise<Row[]> {
  const cols = kind === "filme" ? "id, title, year, cover, status, rating, favorite, external_id" : "id, title, status, rating, favorite, external_id";
  const { data } = await db.from(TABLE[kind]).select(cols).eq("profile_id", userId).limit(1000);
  return (data ?? []) as unknown as Row[];
}

/** Acha um item da estante pelo título (e ano, se vier). */
function find(rows: Row[], titulo: string, ano?: number | null) {
  const t = norm(titulo);
  const exact = rows.filter((r) => norm(r.title) === t && (!ano || !r.year || r.year === ano));
  if (exact.length) return exact[0];
  return rows.find((r) => norm(r.title).includes(t) && (!ano || !r.year || r.year === ano)) ?? null;
}

/** Operação que desfaz uma mudança na estante (guardada no histórico do assistente). */
export type UndoOp =
  | { t: "movies" | "books" | "games"; op: "delete"; id: string }
  | { t: "movies" | "books" | "games"; op: "insert"; row: Record<string, unknown> }
  | { t: "movies" | "books" | "games"; op: "update"; id: string; values: Record<string, unknown> };

/** Antes de marcar um favorito: guarda qual era o favorito (o banco só deixa 1 por tipo). */
const keepFavorite = (rows: Row[], t: UndoOp["t"], undo: UndoOp[]) => {
  const prev = rows.find((r) => r.favorite);
  if (prev) undo.push({ t, op: "update", id: prev.id, values: { favorite: true } });
};

export async function runTool(db: SupabaseClient, userId: string, name: string, args: Record<string, unknown>, undo: UndoOp[] = []): Promise<unknown> {
  const kind = args.tipo;
  if (!isKind(kind)) return { erro: "tipo deve ser filme, livro ou jogo" };
  const t = TABLE[kind];

  if (name === "buscar") {
    const q = String(args.consulta ?? "").trim().slice(0, 100);
    if (q.length < 2) return { erro: "consulta muito curta" };
    if (kind === "filme") return { resultados: (await searchMovies(q, 10)).map(({ id, title, year }) => ({ id_catalogo: id, titulo: title, ano: year })) };
    if (kind === "livro") return { resultados: (await searchBooks(q, 8)).map(({ id, title, author, year }) => ({ id_catalogo: id, titulo: title, autor: author, ano: year })) };
    return { resultados: (await searchGames(q, 8)).map(({ id, title }) => ({ id_catalogo: id, titulo: title })) };
  }

  if (name === "listar") {
    const rows = await shelf(db, userId, kind);
    return { total: rows.length, itens: rows.slice(0, 300).map((r) => ({ titulo: r.title, ano: r.year ?? undefined, status: r.status, nota: r.rating ?? undefined, favorito: r.favorite || undefined })) };
  }

  if (name === "adicionar") {
    const itens = (Array.isArray(args.itens) ? args.itens : []).slice(0, 40) as Item[];
    if (!itens.length) return { erro: "nenhum item" };
    const rows = await shelf(db, userId, kind);
    const done: string[] = [], skipped: string[] = [], failed: string[] = [];
    let favId: string | null = null;
    for (const it of itens) {
      const titulo = String(it.titulo ?? "").trim().slice(0, 200);
      if (!titulo) continue;
      const ano = typeof it.ano === "number" ? Math.round(it.ano) : null;
      const status = STATUS[kind].includes(String(it.status)) ? String(it.status) : DEFAULT_STATUS[kind];
      if (find(rows, titulo, ano)) { skipped.push(titulo); continue; }

      let row: Record<string, unknown> | null = null;
      try {
        if (kind === "filme") {
          const hits = await searchMovies(titulo, 10);
          const want = String(it.id_catalogo ?? "");
          const hit = hits.find((h) => h.id === want) ?? hits.find((h) => norm(h.title) === norm(titulo) && (!ano || !h.year || Math.abs(h.year - ano) <= 1)) ?? (ano ? hits.find((h) => h.year === ano && (norm(h.title).startsWith(norm(titulo)) || norm(titulo).startsWith(norm(h.title)))) : null) ?? null;
          row = hit
            ? { source: "itunes", external_id: hit.id, title: hit.title, year: hit.year, cover: hit.cover }
            : { source: "manual", external_id: manualId(), title: titulo, year: ano && ano >= 1870 && ano <= 2100 ? ano : null, cover: await wikiPoster(titulo, ano).catch(() => null) };
        } else if (kind === "livro") {
          const hits = await searchBooks(titulo, 8);
          const want = String(it.id_catalogo ?? "");
          const hit = hits.find((h) => h.id === want) ?? hits.find((h) => norm(h.title) === norm(titulo)) ?? null;
          row = hit
            ? { source: "openlibrary", external_id: hit.id, title: hit.title, author: hit.author, cover: hit.cover }
            : { source: "manual", external_id: "", title: titulo, author: "", cover: null };
        } else {
          const hits = await searchGames(titulo, 8);
          const want = String(it.id_catalogo ?? "");
          const hit = hits.find((h) => h.id === want) ?? hits.find((h) => norm(h.title) === norm(titulo)) ?? null;
          row = hit
            ? { source: "steam", external_id: hit.id, title: hit.title }
            : { source: "manual", external_id: manualId(), title: titulo };
        }
      } catch {
        failed.push(titulo);
        continue;
      }
      // mesmo filme com o nome em outra língua (ex.: "Sorcerer's Stone" x "Pedra Filosofal"): mesmo pôster
      if (kind === "filme") {
        const same = rows.find((r) => (row.cover && r.cover === row.cover) || (row.source === "itunes" && r.external_id === row.external_id));
        if (same) { skipped.push(`${titulo} (já está como "${same.title}")`); continue; }
      }
      const rating = clampRating(it.nota);
      const { data, error } = await db.from(TABLE[kind]).insert({ profile_id: userId, ...row, status, rating }).select("id, title").single();
      if (error || !data) { failed.push(titulo); continue; }
      undo.push({ t, op: "delete", id: data.id });
      rows.push({ id: data.id, title: data.title, year: (row.year as number | null) ?? null, cover: (row.cover as string | null) ?? null, status, rating, favorite: false, external_id: String(row.external_id ?? "") });
      done.push(data.title + (row.cover === null || row.cover === undefined ? " (sem capa)" : ""));
      if (it.favorito === true) favId = data.id;
    }
    if (favId) {
      keepFavorite(rows, t, undo);
      await db.from(t).update({ favorite: true }).eq("id", favId);
    }
    return { adicionados: done, ja_estavam: skipped, falharam: failed };
  }

  if (name === "alterar" || name === "remover") {
    const titulo = String(args.titulo ?? "").trim();
    const ano = typeof args.ano === "number" ? Math.round(args.ano) : null;
    const rows = await shelf(db, userId, kind);
    const r = find(rows, titulo, ano);
    if (!r) return { erro: `"${titulo}" não está na estante` };
    const { data: full } = await db.from(t).select("*").eq("id", r.id).single();
    if (name === "remover") {
      const { error } = await db.from(t).delete().eq("id", r.id);
      if (!error && full) undo.push({ t, op: "insert", row: full });
      return error ? { erro: "não foi possível remover" } : { removido: r.title };
    }
    const patch: Record<string, unknown> = {};
    if (args.status !== undefined) {
      if (!STATUS[kind].includes(String(args.status))) return { erro: `status inválido; use: ${STATUS[kind].join(", ")}` };
      patch.status = String(args.status);
    }
    if (args.nota !== undefined) patch.rating = args.nota === null ? null : clampRating(args.nota);
    if (typeof args.favorito === "boolean") patch.favorite = args.favorito;
    if (typeof args.comentario === "string") patch.note = args.comentario.slice(0, 500);
    if (!Object.keys(patch).length) return { erro: "nada para alterar" };
    if (patch.favorite === true && !r.favorite) keepFavorite(rows, t, undo);
    if (full) undo.push({ t, op: "update", id: r.id, values: Object.fromEntries(Object.keys(patch).map((k) => [k, (full as Record<string, unknown>)[k] ?? null])) });
    const { error } = await db.from(t).update(patch).eq("id", r.id);
    return error ? { erro: "não foi possível salvar" } : { alterado: r.title, mudancas: patch };
  }

  return { erro: `ação desconhecida: ${name}` };
}

/** Declarações das ações para o Gemini (formato functionDeclarations). */
export const TOOL_DECLARATIONS = [
  {
    name: "buscar",
    description: "Busca no catálogo público (filmes: Apple; livros: Open Library; jogos: Steam). Use para conferir títulos/anos antes de adicionar quando houver dúvida.",
    parameters: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: ["filme", "livro", "jogo"] },
        consulta: { type: "string", description: "Título ou termo de busca" },
      },
      required: ["tipo", "consulta"],
    },
  },
  {
    name: "adicionar",
    description: "Adiciona um ou vários itens à estante da pessoa (até 40 por vez). O site busca o pôster/capa sozinho. Itens que já estão na estante são ignorados.",
    parameters: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: ["filme", "livro", "jogo"] },
        itens: {
          type: "array",
          items: {
            type: "object",
            properties: {
              titulo: { type: "string" },
              ano: { type: "integer", description: "Ano de lançamento, se souber" },
              status: { type: "string", description: "filme: assistido|assistindo|quero|abandonado; livro: lido|lendo|quero|abandonado; jogo: jogando|zerado|quero|abandonado|biblioteca" },
              nota: { type: "integer", description: "1 a 10" },
              favorito: { type: "boolean" },
              id_catalogo: { type: "string", description: "id vindo de buscar, se tiver" },
            },
            required: ["titulo"],
          },
        },
      },
      required: ["tipo", "itens"],
    },
  },
  {
    name: "listar",
    description: "Lista o que já está na estante da pessoa (título, ano, status, nota, favorito).",
    parameters: { type: "object", properties: { tipo: { type: "string", enum: ["filme", "livro", "jogo"] } }, required: ["tipo"] },
  },
  {
    name: "alterar",
    description: "Muda um item que já está na estante: status, nota (1-10, ou null para tirar), favorito (só 1 favorito por tipo) ou comentário.",
    parameters: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: ["filme", "livro", "jogo"] },
        titulo: { type: "string" },
        ano: { type: "integer" },
        status: { type: "string" },
        nota: { type: "integer" },
        favorito: { type: "boolean" },
        comentario: { type: "string" },
      },
      required: ["tipo", "titulo"],
    },
  },
  {
    name: "remover",
    description: "Tira um item da estante.",
    parameters: {
      type: "object",
      properties: { tipo: { type: "string", enum: ["filme", "livro", "jogo"] }, titulo: { type: "string" }, ano: { type: "integer" } },
      required: ["tipo", "titulo"],
    },
  },
];
