"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage, uploadMedia } from "@/lib/media";
import { safeMediaUrl } from "@/lib/theme";
import type { BookData, BookStatus } from "./types";

type Props = { profileId: string; initialBooks: BookData[]; owner: boolean; notify: (m: string) => void };

const STATUS: Record<BookStatus, string> = { lido: "Lido", lendo: "Lendo", quero: "Quero ler", abandonado: "Abandonado" };
const FILTERS: (BookStatus | "todos")[] = ["todos", "lendo", "lido", "quero", "abandonado"];
const COLS = "id, source, external_id, title, author, cover, status, favorite, rating, note";

/** Só capas de fontes conhecidas (ou do nosso Storage). */
function safeCover(u: string | null) {
  if (!u) return null;
  if (/^https:\/\/covers\.openlibrary\.org\/b\/(id|isbn|olid)\/[\w-]+-[SML]\.jpg$/.test(u)) return u;
  if (/^https:\/\/books\.google(usercontent)?\.com\//.test(u) && !/["'()\s]/.test(u)) return u;
  return safeMediaUrl(u);
}

function Cover({ b }: { b: BookData }) {
  const [bad, setBad] = useState(false);
  const src = safeCover(b.cover);
  if (!src || bad) return <span className="nv-cover-ph nv-book-ph"><b>{b.title}</b><small>{b.author}</small></span>;
  return <img src={src} alt={b.title} loading="lazy" onError={() => setBad(true)} />;
}

export function Books({ profileId, initialBooks, owner, notify }: Props) {
  const [books, setBooks] = useState(initialBooks);
  const [filter, setFilter] = useState<BookStatus | "todos">("todos");
  const [open, setOpen] = useState<BookData | null>(null);
  const supabase = createClient();
  const fav = books.find((b) => b.favorite);
  const list = useMemo(() => (filter === "todos" ? books : books.filter((b) => b.status === filter)), [books, filter]);

  const add = async (b: Omit<BookData, "id" | "favorite" | "rating" | "note">) => {
    if (b.external_id && books.some((x) => x.source === b.source && x.external_id === b.external_id)) return notify("Esse livro já está na estante.");
    const { data, error } = await supabase.from("books").insert({ profile_id: profileId, ...b }).select(COLS).single();
    if (error) return notify(error.message.includes("limite") ? "Limite de 500 livros." : "Não foi possível adicionar.");
    setBooks((bs) => [data as BookData, ...bs]);
    notify(`${b.title} na estante ✦`);
  };
  const update = async (b: BookData, patch: Partial<BookData>) => {
    const next = { ...b, ...patch };
    setBooks((bs) => bs.map((x) => (x.id === b.id ? next : patch.favorite ? { ...x, favorite: false } : x)));
    setOpen(next);
    const { error } = await supabase.from("books").update(patch).eq("id", b.id);
    if (error) notify("Não foi possível salvar.");
  };
  const remove = async (b: BookData) => {
    const { error } = await supabase.from("books").delete().eq("id", b.id);
    if (error) return notify("Não foi possível remover.");
    setBooks((bs) => bs.filter((x) => x.id !== b.id));
    setOpen(null);
  };

  return (
    <div className="nv-shelf">
      {owner && <BookTools profileId={profileId} onAdd={add} notify={notify} />}

      {books.length === 0 ? (
        <div className="nv-empty">{owner ? "Nenhum livro ainda. Busque pelo título acima." : "nenhum livro na estante ainda…"}</div>
      ) : (
        <>
          {fav && (
            <button className="nv-surface nv-fav" onClick={() => setOpen(fav)}>
              <div className="nv-fav-cover book"><Cover b={fav} /></div>
              <div>
                <small>livro favorito</small>
                <h3>{fav.title}</h3>
                {fav.author && <span className="nv-muted">{fav.author}</span>}
                {fav.note && <p>{fav.note}</p>}
              </div>
            </button>
          )}
          <div className="nv-stats">
            <span><b>{books.length}</b> {books.length === 1 ? "livro" : "livros"}</span>
            {books.filter((b) => b.status === "lido").length > 0 && <span><b>{books.filter((b) => b.status === "lido").length}</b> lidos</span>}
            {books.filter((b) => b.status === "lendo").length > 0 && <span><b>{books.filter((b) => b.status === "lendo").length}</b> lendo</span>}
          </div>
          <div className="nv-seg nv-filters">
            {FILTERS.map((f) => (
              <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "todos" ? "Todos" : STATUS[f]}</button>
            ))}
          </div>
          <div className="nv-covers books">
            {list.map((b) => (
              <button key={b.id} className="nv-cover" onClick={() => setOpen(b)} title={`${b.title}${b.author ? ` — ${b.author}` : ""}`}>
                <Cover b={b} />
                {b.favorite && <span className="nv-star">★</span>}
                {b.status === "lendo" && <span className="nv-hours">lendo</span>}
              </button>
            ))}
          </div>
          {list.length === 0 && <p className="nv-note">Nenhum livro com esse status.</p>}
        </>
      )}

      {open && <BookModal b={open} owner={owner} onClose={() => setOpen(null)} onUpdate={(p) => update(open, p)} onRemove={() => remove(open)} />}
    </div>
  );
}

function BookTools({ profileId, onAdd, notify }: {
  profileId: string; onAdd: (b: Omit<BookData, "id" | "favorite" | "rating" | "note">) => Promise<void>; notify: (m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string; author: string; year: number | null; cover: string | null }[]>([]);
  const [status, setStatus] = useState<BookStatus>("lido");
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ title: "", author: "" });
  const [cover, setCover] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/books/search?q=${encodeURIComponent(q.trim())}`);
      setResults(r.ok ? await r.json() : []);
    }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const addManual = async () => {
    if (!m.title.trim()) return notify("Escreva o título.");
    setBusy(true);
    try {
      const url = cover ? await uploadMedia(profileId, "book", cover) : null;
      await onAdd({ source: "manual", external_id: "", title: m.title.trim(), author: m.author.trim(), cover: url, status });
      setM({ title: "", author: "" }); setCover(null); setManual(false);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nv-surface nv-composer">
      <div className="nv-row" style={{ marginTop: 0 }}>
        <input className="nv-field" style={{ flex: 1 }} placeholder="buscar livro pelo título ou autor…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="nv-field" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value as BookStatus)} aria-label="status ao adicionar">
          {(Object.keys(STATUS) as BookStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
        </select>
      </div>
      {results.length > 0 && (
        <ul className="nv-results">
          {results.map((r) => (
            <li key={r.id}>
              {r.cover ? <img src={r.cover.replace("-L.jpg", "-S.jpg")} alt="" loading="lazy" className="book" /> : <span className="nv-results-ph" />}
              <span>{r.title}<small> {r.author}{r.year ? ` · ${r.year}` : ""}</small></span>
              <button className="nv-btn" onClick={async () => { await onAdd({ source: "openlibrary", external_id: r.id, title: r.title, author: r.author, cover: r.cover, status }); setQ(""); }}>Adicionar</button>
            </li>
          ))}
        </ul>
      )}
      {!manual ? (
        <button className="nv-btn" style={{ marginTop: 10 }} onClick={() => setManual(true)}>Não achei — adicionar à mão</button>
      ) : (
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <input className="nv-field" placeholder="título" maxLength={200} value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} />
          <input className="nv-field" placeholder="autor (opcional)" maxLength={120} value={m.author} onChange={(e) => setM({ ...m, author: e.target.value })} />
          <div className="nv-row" style={{ marginTop: 0 }}>
            <label className="nv-btn" style={{ cursor: "pointer" }}>
              {cover ? "capa escolhida ✓" : "Enviar capa (opcional)"}
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setCover(await compressImage(f, 700, 0.85)); } catch (err) { notify((err as Error).message); } } }} />
            </label>
            <span style={{ display: "flex", gap: 8 }}>
              <button className="nv-btn" onClick={() => setManual(false)}>Cancelar</button>
              <button className="nv-btn solid" onClick={addManual} disabled={busy}>{busy ? "Adicionando…" : "Adicionar"}</button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function BookModal({ b, owner, onClose, onUpdate, onRemove }: {
  b: BookData; owner: boolean; onClose: () => void; onUpdate: (p: Partial<BookData>) => void; onRemove: () => void;
}) {
  const [note, setNote] = useState(b.note);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="nv-modal" role="dialog" aria-modal="true" aria-label={b.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="nv-surface nv-modal-box">
        <div className="nv-modal-cover book"><Cover b={b} /></div>
        <div className="nv-modal-info">
          <h3>{b.title}</h3>
          <p className="nv-muted">{[b.author, STATUS[b.status], b.rating ? `${b.rating}/10` : ""].filter(Boolean).join(" · ")}</p>
          {owner ? (
            <>
              <label>Status
                <select className="nv-field" value={b.status} onChange={(e) => onUpdate({ status: e.target.value as BookStatus })}>
                  {(Object.keys(STATUS) as BookStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                </select>
              </label>
              <label>Nota
                <div className="nv-rating">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={b.rating && n <= b.rating ? "on" : ""} onClick={() => onUpdate({ rating: b.rating === n ? null : n })} aria-label={`nota ${n}`}>{n}</button>
                  ))}
                </div>
              </label>
              <label>O que você achou
                <textarea className="nv-field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== b.note && onUpdate({ note: note.trim() })} />
              </label>
              <div className="nv-row">
                <button className="nv-btn" onClick={() => onUpdate({ favorite: !b.favorite })}>{b.favorite ? "★ Favorito" : "☆ Marcar como favorito"}</button>
                {ask
                  ? <span className="nv-inline-confirm">tirar da estante? <button onClick={onRemove}>sim</button><button onClick={() => setAsk(false)}>não</button></span>
                  : <button className="nv-btn" onClick={() => setAsk(true)}>Remover</button>}
              </div>
            </>
          ) : (
            <>
              {b.rating && <p className="nv-big-rating">{b.rating}<small>/10</small></p>}
              {b.note && <p className="nv-text">{b.note}</p>}
            </>
          )}
          {b.source === "openlibrary" && /^OL\d+W$/.test(b.external_id) && (
            <a className="nv-btn" style={{ marginTop: 12, textDecoration: "none" }} href={`https://openlibrary.org/works/${b.external_id}`} target="_blank" rel="noopener noreferrer">Ver no Open Library</a>
          )}
        </div>
        <button className="nv-modal-x" onClick={onClose} aria-label="Fechar">✕</button>
      </div>
    </div>
  );
}
