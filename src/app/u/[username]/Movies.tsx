"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage, uploadMedia } from "@/lib/media";
import { safeMediaUrl } from "@/lib/theme";
import type { MovieData, MovieStatus } from "./types";

type Props = { profileId: string; initialMovies: MovieData[]; owner: boolean; notify: (m: string) => void };

const STATUS: Record<MovieStatus, string> = { assistido: "Assistido", assistindo: "Assistindo", quero: "Quero ver", abandonado: "Abandonado" };
const FILTERS: (MovieStatus | "todos")[] = ["todos", "assistido", "assistindo", "quero", "abandonado"];
const COLS = "id, source, external_id, title, year, cover, status, favorite, rating, note, watched_at";
const manualId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Só pôsteres de fontes conhecidas (Letterboxd, Apple, Wikipedia) ou do nosso Storage. */
function safeCover(u: string | null) {
  if (!u || /["'()\s]/.test(u)) return null;
  if (/^https:\/\/a\.ltrbxd\.com\//.test(u)) return u;
  if (/^https:\/\/is\d-ssl\.mzstatic\.com\//.test(u)) return u;
  if (/^https:\/\/upload\.wikimedia\.org\//.test(u)) return u;
  return safeMediaUrl(u);
}

/** Nota 1–10 em estrelas do jeito do Letterboxd (★★★½). */
const stars = (r: number | null) => (r ? "★".repeat(Math.floor(r / 2)) + (r % 2 ? "½" : "") : "");

function Cover({ m }: { m: MovieData }) {
  const [bad, setBad] = useState(false);
  const src = safeCover(m.cover);
  if (!src || bad) return <span className="nv-cover-ph nv-book-ph"><b>{m.title}</b><small>{m.year ?? ""}</small></span>;
  return <img src={src} alt={m.title} loading="lazy" onError={() => setBad(true)} />;
}

export function Movies({ profileId, initialMovies, owner, notify }: Props) {
  const [movies, setMovies] = useState(initialMovies);
  const [filter, setFilter] = useState<MovieStatus | "todos">("todos");
  const [open, setOpen] = useState<MovieData | null>(null);
  const supabase = createClient();
  const fav = movies.find((m) => m.favorite);
  const list = useMemo(() => (filter === "todos" ? movies : movies.filter((m) => m.status === filter)), [movies, filter]);
  const watched = movies.filter((m) => m.status === "assistido").length;
  const rated = movies.filter((m) => m.rating);
  const avg = rated.length ? rated.reduce((s, m) => s + (m.rating ?? 0), 0) / rated.length : 0;

  const add = async (m: Omit<MovieData, "id" | "favorite" | "rating" | "note" | "watched_at">) => {
    if (m.source !== "manual" && movies.some((x) => x.source === m.source && x.external_id === m.external_id)) return notify("Esse filme já está na estante.");
    const { data, error } = await supabase.from("movies").insert({ profile_id: profileId, ...m }).select(COLS).single();
    if (error) return notify(error.message.includes("limite") ? "Limite de 1000 filmes." : "Não foi possível adicionar.");
    setMovies((ms) => [data as MovieData, ...ms]);
    notify(`${m.title} na estante 🎬`);
  };
  const update = async (m: MovieData, patch: Partial<MovieData>) => {
    const next = { ...m, ...patch };
    setMovies((ms) => ms.map((x) => (x.id === m.id ? next : patch.favorite ? { ...x, favorite: false } : x)));
    setOpen(next);
    const { error } = await supabase.from("movies").update(patch).eq("id", m.id);
    if (error) notify("Não foi possível salvar.");
  };
  const remove = async (m: MovieData) => {
    const { error } = await supabase.from("movies").delete().eq("id", m.id);
    if (error) return notify("Não foi possível remover.");
    setMovies((ms) => ms.filter((x) => x.id !== m.id));
    setOpen(null);
  };

  return (
    <div className="nv-shelf">
      {owner && <MovieTools profileId={profileId} onAdd={add} notify={notify} />}

      {movies.length === 0 ? (
        <div className="nv-empty">{owner ? "Nenhum filme ainda. Adicione o primeiro acima." : "nenhum filme na estante ainda…"}</div>
      ) : (
        <>
          {fav && (
            <button className="nv-surface nv-fav" onClick={() => setOpen(fav)}>
              <div className="nv-fav-cover book"><Cover m={fav} /></div>
              <div>
                <small>filme favorito</small>
                <h3>{fav.title}</h3>
                <span className="nv-muted">{[fav.year, stars(fav.rating)].filter(Boolean).join(" · ")}</span>
                {fav.note && <p>{fav.note}</p>}
              </div>
            </button>
          )}
          <div className="nv-stats">
            <span><b>{movies.length}</b> {movies.length === 1 ? "filme" : "filmes"}</span>
            {watched > 0 && <span><b>{watched}</b> assistidos</span>}
            {avg > 0 && <span>média <b>{stars(Math.round(avg))}</b></span>}
          </div>
          <div className="nv-seg nv-filters">
            {FILTERS.map((f) => (
              <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "todos" ? "Todos" : STATUS[f]}</button>
            ))}
          </div>
          <div className="nv-covers books">
            {list.map((m) => (
              <button key={m.id} className="nv-cover" onClick={() => setOpen(m)} title={`${m.title}${m.year ? ` (${m.year})` : ""}`}>
                <Cover m={m} />
                {m.favorite && <span className="nv-star">★</span>}
                {m.rating ? <span className="nv-hours">{stars(m.rating)}</span> : m.status === "assistindo" ? <span className="nv-hours">assistindo</span> : null}
              </button>
            ))}
          </div>
          {list.length === 0 && <p className="nv-note">Nenhum filme com esse status.</p>}
        </>
      )}

      {open && <MovieModal m={open} profileId={profileId} owner={owner} notify={notify} onClose={() => setOpen(null)} onUpdate={(p) => update(open, p)} onRemove={() => remove(open)} />}
    </div>
  );
}

/* ---------- ferramentas do dono ---------- */

/** Adicionar filme à mão (nome, ano, status, pôster). A busca é só uma ajuda para pegar o pôster. */
function MovieTools({ profileId, onAdd, notify }: {
  profileId: string;
  onAdd: (m: Omit<MovieData, "id" | "favorite" | "rating" | "note" | "watched_at">) => Promise<void>;
  notify: (m: string) => void;
}) {
  const [m, setM] = useState({ title: "", year: "" });
  const [status, setStatus] = useState<MovieStatus>("assistido");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string; year: number | null; genre: string; cover: string | null }[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/movies/search?q=${encodeURIComponent(q.trim())}`);
      setResults(r.ok ? await r.json() : []);
    }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const reset = () => { setM({ title: "", year: "" }); setFile(null); setPreview(""); };

  const addManual = async () => {
    if (!m.title.trim()) return notify("Escreva o nome do filme.");
    setBusy(true);
    try {
      const cover = file ? await uploadMedia(profileId, "movie", await compressImage(file, 700, 0.85)) : null;
      const year = Number(m.year) || null;
      await onAdd({ source: "manual", external_id: manualId(), title: m.title.trim(), year: year && year >= 1870 && year <= 2100 ? year : null, cover, status });
      reset();
    } catch (e) {
      notify((e as Error).message || "Não foi possível adicionar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nv-surface nv-composer">
      <div className="nv-manual" style={{ marginTop: 0 }}>
        <label className="nv-manual-cover" title="Enviar pôster">
          {preview ? <img src={preview} alt="" /> : <span>+ pôster<small>opcional</small></span>}
          <input type="file" accept="image/*" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (!f.type.startsWith("image/")) return notify("Escolha uma imagem.");
            setFile(f);
            setPreview(URL.createObjectURL(f));
          }} />
        </label>
        <div className="nv-manual-fields">
          <input className="nv-field" placeholder="nome do filme" maxLength={200} value={m.title}
            onChange={(e) => setM({ ...m, title: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addManual()} />
          <div className="nv-2">
            <input className="nv-field" placeholder="ano (opcional)" inputMode="numeric" maxLength={4} value={m.year}
              onChange={(e) => setM({ ...m, year: e.target.value.replace(/\D/g, "") })} />
            <select className="nv-field" value={status} onChange={(e) => setStatus(e.target.value as MovieStatus)} aria-label="status">
              {(Object.keys(STATUS) as MovieStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
            </select>
          </div>
          <button className="nv-btn solid" onClick={addManual} disabled={busy || !m.title.trim()}>{busy ? "Adicionando…" : "Adicionar filme"}</button>
        </div>
      </div>

      <details className="nv-movie-search">
        <summary>ou buscar o filme para pegar o pôster pronto</summary>
        <input className="nv-field" style={{ marginTop: 8 }} placeholder="buscar filme…" value={q} onChange={(e) => setQ(e.target.value)} />
        {results.length > 0 && (
          <ul className="nv-results">
            {results.map((r) => (
              <li key={r.id}>
                {r.cover ? <img src={r.cover.replace("600x900bb", "100x150bb")} alt="" loading="lazy" className="book" /> : <span className="nv-results-ph" />}
                <span>{r.title}<small> {[r.year, r.genre].filter(Boolean).join(" · ")}</small></span>
                <button className="nv-btn" onClick={async () => { await onAdd({ source: "itunes", external_id: r.id, title: r.title, year: r.year, cover: r.cover, status }); setQ(""); }}>Adicionar</button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}

/* ---------- detalhe do filme ---------- */

function MovieModal({ m, profileId, owner, notify, onClose, onUpdate, onRemove }: {
  m: MovieData; profileId: string; owner: boolean; notify: (msg: string) => void; onClose: () => void; onUpdate: (p: Partial<MovieData>) => void; onRemove: () => void;
}) {
  const [note, setNote] = useState(m.note);
  const [ask, setAsk] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  const changeCover = async (f?: File) => {
    if (!f) return;
    setUploading(true);
    try { onUpdate({ cover: await uploadMedia(profileId, "movie", await compressImage(f, 700, 0.85)) }); notify("Pôster trocado 🎬"); }
    catch (e) { notify((e as Error).message || "Não foi possível enviar."); }
    finally { setUploading(false); }
  };
  const watched = m.watched_at ? new Date(`${m.watched_at}T12:00:00`).toLocaleDateString("pt-BR") : "";
  return (
    <div className="nv-modal" role="dialog" aria-modal="true" aria-label={m.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="nv-surface nv-modal-box">
        <div className="nv-modal-cover book"><Cover m={m} /></div>
        <div className="nv-modal-info">
          <h3>{m.title}{m.year ? <span className="nv-muted" style={{ fontWeight: 400 }}> ({m.year})</span> : null}</h3>
          <p className="nv-muted">{[STATUS[m.status], stars(m.rating), watched && `visto em ${watched}`].filter(Boolean).join(" · ")}</p>
          {owner ? (
            <>
              <label>Status
                <select className="nv-field" value={m.status} onChange={(e) => onUpdate({ status: e.target.value as MovieStatus })}>
                  {(Object.keys(STATUS) as MovieStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                </select>
              </label>
              <label>Nota
                <div className="nv-rating">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={m.rating && n <= m.rating ? "on" : ""} onClick={() => onUpdate({ rating: m.rating === n ? null : n })} aria-label={`nota ${n}`}>{n}</button>
                  ))}
                </div>
              </label>
              <label>O que você achou
                <textarea className="nv-field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== m.note && onUpdate({ note: note.trim() })} />
              </label>
              <div className="nv-row">
                <button className="nv-btn" onClick={() => onUpdate({ favorite: !m.favorite })}>{m.favorite ? "★ Favorito" : "☆ Marcar como favorito"}</button>
                <label className="nv-btn" style={{ cursor: "pointer" }}>
                  {uploading ? "enviando…" : "Trocar pôster"}
                  <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => changeCover(e.target.files?.[0])} />
                </label>
                {ask
                  ? <span className="nv-inline-confirm">tirar da estante? <button onClick={onRemove}>sim</button><button onClick={() => setAsk(false)}>não</button></span>
                  : <button className="nv-btn" onClick={() => setAsk(true)}>Remover</button>}
              </div>
            </>
          ) : (
            <>
              {m.rating && <p className="nv-big-rating">{stars(m.rating)}<small> {m.rating}/10</small></p>}
              {m.note && <p className="nv-text">{m.note}</p>}
            </>
          )}
          {m.source === "letterboxd" && /^[a-z0-9-]+$/.test(m.external_id) && (
            <a className="nv-btn" style={{ marginTop: 12, textDecoration: "none" }} href={`https://letterboxd.com/film/${m.external_id}/`} target="_blank" rel="noopener noreferrer">Ver no Letterboxd</a>
          )}
        </div>
        <button className="nv-modal-x" onClick={onClose} aria-label="Fechar">✕</button>
      </div>
    </div>
  );
}
