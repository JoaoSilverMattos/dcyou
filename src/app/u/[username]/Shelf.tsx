"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage, uploadMedia } from "@/lib/media";
import { safeMediaUrl } from "@/lib/theme";
import type { ConnectionData, GameData, GameStatus } from "./types";

type Props = {
  profileId: string;
  initialGames: GameData[];
  connections: ConnectionData[];
  owner: boolean;
  steamImport: boolean;
  notify: (m: string) => void;
};

const STATUS: Record<GameStatus, string> = { jogando: "Jogando", zerado: "Zerado", quero: "Quero jogar", abandonado: "Abandonado", biblioteca: "Na biblioteca" };
const FILTERS: (GameStatus | "todos")[] = ["todos", "jogando", "zerado", "quero", "abandonado"];
const STEAM = (id: string, file: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${encodeURIComponent(id)}/${file}`;
const hours = (m: number) => (m >= 60 ? `${Math.round(m / 60).toLocaleString("pt-BR")} h` : m > 0 ? `${m} min` : "");

function Cover({ g, big }: { g: GameData; big?: boolean }) {
  const [step, setStep] = useState(0);
  // capa enviada pela pessoa vem primeiro; depois as da Steam
  const own = safeMediaUrl(g.cover);
  const steam = g.source === "steam" && /^\d+$/.test(g.external_id) ? [STEAM(g.external_id, "library_600x900.jpg"), STEAM(g.external_id, "header.jpg")] : [];
  const srcs = own ? [own, ...steam] : steam;
  useEffect(() => setStep(0), [g.cover]);
  if (step >= srcs.length) return <span className="nv-cover-ph">{g.title}</span>;
  const wide = srcs[step].endsWith("header.jpg");
  return <img src={srcs[step]} alt={g.title} loading={big ? "eager" : "lazy"} onError={() => setStep((s) => s + 1)} className={wide ? "wide" : ""} />;
}

/** Escolhe uma imagem, reduz e envia; devolve a URL pública. */
async function pickCover(profileId: string, file: File) {
  const blob = await compressImage(file, 700, 0.85);
  return uploadMedia(profileId, "game", blob);
}
const manualId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function Shelf({ profileId, initialGames, connections, owner, steamImport, notify }: Props) {
  const [games, setGames] = useState(initialGames);
  const [filter, setFilter] = useState<GameStatus | "todos">("todos");
  const [open, setOpen] = useState<GameData | null>(null);
  const [showAll, setShowAll] = useState(false);
  const steam = connections.find((c) => c.type === "steam");
  const supabase = createClient();

  const fav = games.find((g) => g.favorite);
  const list = useMemo(() => (filter === "todos" ? games : games.filter((g) => g.status === filter)), [games, filter]);
  const visible = showAll ? list : list.slice(0, 24);
  const stats = {
    total: games.length,
    zerados: games.filter((g) => g.status === "zerado").length,
    jogando: games.filter((g) => g.status === "jogando").length,
    horas: Math.round(games.reduce((s, g) => s + g.playtime_min, 0) / 60),
  };

  const update = async (g: GameData, patch: Partial<GameData>) => {
    const next = { ...g, ...patch };
    setGames((gs) => gs.map((x) => (x.id === g.id ? next : patch.favorite ? { ...x, favorite: false } : x)));
    setOpen(next);
    const { error } = await supabase.from("games").update(patch).eq("id", g.id);
    if (error) notify("Não foi possível salvar.");
  };
  const remove = async (g: GameData) => {
    const { error } = await supabase.from("games").delete().eq("id", g.id);
    if (error) return notify("Não foi possível remover.");
    setGames((gs) => gs.filter((x) => x.id !== g.id));
    setOpen(null);
  };
  const add = async (appid: number | null, name: string, status: GameStatus, cover: string | null = null) => {
    if (appid !== null && games.some((g) => g.source === "steam" && g.external_id === String(appid))) return notify("Esse jogo já está na estante.");
    const row = appid !== null
      ? { profile_id: profileId, source: "steam", external_id: String(appid), title: name.slice(0, 120), status }
      : { profile_id: profileId, source: "manual", external_id: manualId(), title: name.slice(0, 120), status, cover };
    const { data, error } = await supabase
      .from("games")
      .insert(row)
      .select("id, source, external_id, title, cover, status, favorite, rating, note, playtime_min, last_played")
      .single();
    if (error) return notify(error.message.includes("limite") ? "Limite de 500 jogos." : "Não foi possível adicionar.");
    setGames((gs) => [data as GameData, ...gs]);
    notify(`${name} na estante ✦`);
  };

  return (
    <div className="nv-shelf">
      {owner && <ShelfTools profileId={profileId} onAdd={add} steam={steam} steamImport={steamImport} notify={notify} onImported={async () => {
        const { data } = await supabase.from("games").select("id, source, external_id, title, cover, status, favorite, rating, note, playtime_min, last_played")
          .eq("profile_id", profileId).order("favorite", { ascending: false }).order("playtime_min", { ascending: false }).limit(500);
        setGames((data ?? []) as GameData[]);
      }} />}

      {games.length === 0 ? (
        <div className="nv-empty">{owner ? "Sua estante está vazia. Busque um jogo acima" + (steamImport ? " ou importe da Steam." : ".") : "a estante ainda está vazia…"}</div>
      ) : (
        <>
          {fav && (
            <button className="nv-surface nv-fav" onClick={() => setOpen(fav)}>
              <div className="nv-fav-cover"><Cover g={fav} big /></div>
              <div>
                <small>jogo favorito</small>
                <h3>{fav.title}</h3>
                {fav.note && <p>{fav.note}</p>}
                <span className="nv-muted">{[STATUS[fav.status], hours(fav.playtime_min), fav.rating ? `${fav.rating}/10` : ""].filter(Boolean).join(" · ")}</span>
              </div>
            </button>
          )}

          <div className="nv-stats">
            <span><b>{stats.total}</b> jogos</span>
            {stats.jogando > 0 && <span><b>{stats.jogando}</b> jogando</span>}
            {stats.zerados > 0 && <span><b>{stats.zerados}</b> zerados</span>}
            {stats.horas > 0 && <span><b>{stats.horas.toLocaleString("pt-BR")}</b> horas</span>}
          </div>

          <div className="nv-seg nv-filters">
            {FILTERS.map((f) => (
              <button key={f} className={filter === f ? "on" : ""} onClick={() => { setFilter(f); setShowAll(false); }}>
                {f === "todos" ? "Todos" : STATUS[f]}
              </button>
            ))}
          </div>

          <div className="nv-covers">
            {visible.map((g) => (
              <button key={g.id} className="nv-cover" onClick={() => setOpen(g)} title={g.title}>
                <Cover g={g} />
                {g.favorite && <span className="nv-star">★</span>}
                {g.playtime_min >= 60 && <span className="nv-hours">{hours(g.playtime_min)}</span>}
              </button>
            ))}
          </div>
          {list.length === 0 && <p className="nv-note">Nenhum jogo com esse status.</p>}
          {list.length > visible.length && <button className="nv-btn" style={{ marginTop: 14 }} onClick={() => setShowAll(true)}>Mostrar todos ({list.length})</button>}
        </>
      )}

      {open && <GameModal g={open} profileId={profileId} notify={notify} owner={owner} onClose={() => setOpen(null)} onUpdate={(p) => update(open, p)} onRemove={() => remove(open)} />}
    </div>
  );
}

/* ---------- ferramentas do dono ---------- */

function ShelfTools({ profileId, onAdd, steam, steamImport, notify, onImported }: {
  profileId: string;
  onAdd: (appid: number | null, name: string, s: GameStatus, cover?: string | null) => Promise<void>;
  steam?: ConnectionData; steamImport: boolean; notify: (m: string) => void; onImported: () => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ appid: number; name: string }[]>([]);
  const [status, setStatus] = useState<GameStatus>("zerado");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/games/search?q=${encodeURIComponent(q.trim())}`);
      setResults(r.ok ? await r.json() : []);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const addManual = async () => {
    if (!title.trim()) return notify("Escreva o nome do jogo.");
    setBusy(true);
    try {
      const cover = file ? await pickCover(profileId, file) : null;
      await onAdd(null, title.trim(), status, cover);
      setManual(false); setTitle(""); setFile(null); setPreview(""); setQ("");
    } catch (e) {
      notify((e as Error).message || "Não foi possível adicionar.");
    } finally {
      setBusy(false);
    }
  };

  const importSteam = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/games/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(steam ? {} : { steam: link }) });
      const j = await r.json();
      if (!r.ok) return notify(j.error ?? "Não foi possível importar.");
      await onImported();
      notify(`${j.imported} jogos importados da Steam ✦`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nv-surface nv-composer">
      <div className="nv-row" style={{ marginTop: 0 }}>
        <input className="nv-field" style={{ flex: 1 }} placeholder="buscar jogo para adicionar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="nv-field" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value as GameStatus)} aria-label="status ao adicionar">
          {(Object.keys(STATUS) as GameStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
        </select>
      </div>
      {results.length > 0 && (
        <ul className="nv-results">
          {results.map((r) => (
            <li key={r.appid}>
              <img src={STEAM(String(r.appid), "capsule_231x87.jpg")} alt="" loading="lazy" />
              <span>{r.name}</span>
              <button className="nv-btn" onClick={async () => { await onAdd(r.appid, r.name, status); setQ(""); }}>Adicionar</button>
            </li>
          ))}
        </ul>
      )}
      {!manual ? (
        <button className="nv-btn" style={{ marginTop: 10 }} onClick={() => { setManual(true); setTitle(q.trim()); }}>Não achei — adicionar à mão</button>
      ) : (
        <div className="nv-manual">
          <label className="nv-manual-cover" title="Enviar capa">
            {preview ? <img src={preview} alt="" /> : <span>+ capa<small>opcional</small></span>}
            <input type="file" accept="image/*" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (!f.type.startsWith("image/")) return notify("Escolha uma imagem.");
              setFile(f);
              setPreview(URL.createObjectURL(f));
            }} />
          </label>
          <div className="nv-manual-fields">
            <input className="nv-field" placeholder="nome do jogo" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            <p className="nv-muted" style={{ margin: 0, fontSize: 12.5 }}>Qualquer jogo: de console, celular, indie, retrô… A capa fica melhor em pé (como pôster).</p>
            <span style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="nv-btn" onClick={() => { setManual(false); setFile(null); setPreview(""); }}>Cancelar</button>
              <button className="nv-btn solid" onClick={addManual} disabled={busy || !title.trim()}>{busy ? "Adicionando…" : "Adicionar"}</button>
            </span>
          </div>
        </div>
      )}
      {steamImport ? (
        <div className="nv-row">
          {steam
            ? <span className="nv-muted">Steam conectada pelo Discord: <b>{steam.name || steam.external_id}</b></span>
            : <input className="nv-field" style={{ flex: 1 }} placeholder="link do seu perfil da Steam" value={link} onChange={(e) => setLink(e.target.value)} />}
          <button className="nv-btn solid" onClick={importSteam} disabled={busy || (!steam && !link.trim())}>{busy ? "Importando…" : "Importar da Steam"}</button>
        </div>
      ) : (
        <p className="nv-note">
          {steam ? `Steam conectada pelo Discord: ${steam.name || steam.external_id}. ` : ""}
          A importação automática da biblioteca da Steam (com horas jogadas) está sendo ativada.
        </p>
      )}
    </div>
  );
}

/* ---------- detalhe do jogo ---------- */

function GameModal({ g, profileId, notify, owner, onClose, onUpdate, onRemove }: {
  g: GameData; profileId: string; notify: (m: string) => void; owner: boolean; onClose: () => void; onUpdate: (p: Partial<GameData>) => void; onRemove: () => void;
}) {
  const [note, setNote] = useState(g.note);
  const [uploading, setUploading] = useState(false);
  const changeCover = async (f?: File) => {
    if (!f) return;
    setUploading(true);
    try {
      onUpdate({ cover: await pickCover(profileId, f) });
      notify("Capa trocada ✦");
    } catch (e) {
      notify((e as Error).message || "Não foi possível enviar a capa.");
    } finally {
      setUploading(false);
    }
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="nv-modal" role="dialog" aria-modal="true" aria-label={g.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="nv-surface nv-modal-box">
        <div className="nv-modal-cover"><Cover g={g} big /></div>
        <div className="nv-modal-info">
          <h3>{g.title}</h3>
          <p className="nv-muted">{[STATUS[g.status], hours(g.playtime_min) && `${hours(g.playtime_min)} jogadas`, g.last_played && `jogou em ${new Date(g.last_played).toLocaleDateString("pt-BR")}`].filter(Boolean).join(" · ")}</p>
          {owner ? (
            <>
              <label>Status
                <select className="nv-field" value={g.status} onChange={(e) => onUpdate({ status: e.target.value as GameStatus })}>
                  {(Object.keys(STATUS) as GameStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                </select>
              </label>
              <label>Nota
                <div className="nv-rating">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={g.rating && n <= g.rating ? "on" : ""} onClick={() => onUpdate({ rating: g.rating === n ? null : n })} aria-label={`nota ${n}`}>{n}</button>
                  ))}
                </div>
              </label>
              <label>O que você achou
                <textarea className="nv-field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== g.note && onUpdate({ note: note.trim() })} />
              </label>
              <div className="nv-row">
                <button className="nv-btn" onClick={() => onUpdate({ favorite: !g.favorite })}>{g.favorite ? "★ Favorito" : "☆ Marcar como favorito"}</button>
                <RemoveButton onYes={onRemove} />
              </div>
              <div className="nv-row">
                <label className="nv-btn" style={{ cursor: "pointer" }}>
                  {uploading ? "enviando…" : g.cover ? "Trocar capa" : "Enviar capa própria"}
                  <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => changeCover(e.target.files?.[0])} />
                </label>
                {g.cover && g.source === "steam" && <button className="nv-btn" onClick={() => onUpdate({ cover: null })}>Usar capa da Steam</button>}
              </div>
            </>
          ) : (
            <>
              {g.rating && <p className="nv-big-rating">{g.rating}<small>/10</small></p>}
              {g.note && <p className="nv-text">{g.note}</p>}
            </>
          )}
          {g.source === "steam" && /^\d+$/.test(g.external_id) && (
            <a className="nv-btn" style={{ marginTop: 12, textDecoration: "none" }} href={`https://store.steampowered.com/app/${g.external_id}`} target="_blank" rel="noopener noreferrer">Ver na Steam</a>
          )}
        </div>
        <button className="nv-modal-x" onClick={onClose} aria-label="Fechar">✕</button>
      </div>
    </div>
  );
}

function RemoveButton({ onYes }: { onYes: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask
    ? <span className="nv-inline-confirm">tirar da estante? <button onClick={onYes}>sim</button><button onClick={() => setAsk(false)}>não</button></span>
    : <button className="nv-btn" onClick={() => setAsk(true)}>Remover</button>;
}
