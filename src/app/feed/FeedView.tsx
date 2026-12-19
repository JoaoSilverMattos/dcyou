"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeMediaUrl } from "@/lib/theme";
import { uploadMedia } from "@/lib/media";
import s from "./feed.module.css";

type Author = { id: string; username: string; display_name: string; avatar_url: string | null };
export type FeedPost = {
  id: string; kind: string; body: string; media: { image?: string; title?: string; artist?: string; spotify?: string };
  like_count: number; comment_count: number; created_at: string; liked: boolean; author: Author;
  hideLikes?: boolean; hideComments?: boolean;
};
export type StoryItem = { id: string; image: string; caption: string; created_at: string; author: Author };
export type Suggestion = { id: string; username: string; display_name: string; avatar_url: string | null; bio: string; follower_count: number };
type Group = { author: Author; items: StoryItem[] };

const STORY_MS = 6000;
const SEEN_KEY = "dc-stories-seen";

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60e3));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d` : new Date(iso).toLocaleDateString("pt-BR");
}

function Avatar({ a, size = 40 }: { a: Author | Suggestion; size?: number }) {
  const name = a.display_name || a.username;
  return a.avatar_url
    ? <img className={s.av} src={a.avatar_url} alt="" style={{ width: size, height: size }} referrerPolicy="no-referrer" loading="lazy" />
    : <span className={s.av} style={{ width: size, height: size, fontSize: size * 0.42 }}>{name[0]}</span>;
}

function readSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]")); } catch { return new Set(); }
}

/** Recorta a imagem no centro em retrato 9:16 (até 1080×1920) e devolve JPEG. */
async function toPortrait(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  const bmp = await createImageBitmap(file);
  const target = 9 / 16;
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (sw / sh > target) { sw = Math.round(sh * target); sx = Math.round((bmp.width - sw) / 2); }
  else { sh = Math.round(sw / target); sy = Math.round((bmp.height - sh) / 2); }
  const w = Math.min(1080, sw), h = Math.round(w / target);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar a imagem."))), "image/jpeg", 0.86));
}

export function FeedView({ posts: initial, stories: initialStories, suggestions, viewerId, followingCount, me, mode = "following" }: {
  posts: FeedPost[]; stories: StoryItem[]; suggestions: Suggestion[]; viewerId: string; followingCount: number; me: Author | null; mode?: "following" | "public";
}) {
  const [posts, setPosts] = useState(initial);
  const [stories, setStories] = useState(initialStories);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  useEffect(() => setSeen(readSeen()), []);

  // agrupa por pessoa: o meu primeiro, depois quem tem story não visto
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const st of stories) {
      const g = map.get(st.author.id) ?? { author: st.author, items: [] };
      g.items.push(st);
      map.set(st.author.id, g);
    }
    const list = [...map.values()];
    const done = (g: Group) => g.items.every((i) => seen.has(i.id));
    return list.sort((a, b) =>
      (a.author.id === viewerId ? -1 : b.author.id === viewerId ? 1 : 0) || Number(done(a)) - Number(done(b)));
  }, [stories, seen, viewerId]);
  const mine = groups.find((g) => g.author.id === viewerId);

  const markSeen = useCallback((id: string) => {
    setSeen((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...next].slice(-500))); } catch {}
      return next;
    });
  }, []);

  const toggleLike = async (p: FeedPost) => {
    const supabase = createClient();
    const liked = !p.liked;
    setPosts((ps) => ps.map((x) => (x.id === p.id ? { ...x, liked, like_count: Math.max(0, x.like_count + (liked ? 1 : -1)) } : x)));
    const { error } = liked
      ? await supabase.from("post_likes").insert({ post_id: p.id, user_id: viewerId })
      : await supabase.from("post_likes").delete().eq("post_id", p.id).eq("user_id", viewerId);
    if (error) setPosts((ps) => ps.map((x) => (x.id === p.id ? p : x)));
  };

  return (
    <>
      <div className={s.stories} role="list" aria-label="Stories">
        {me && (
          <div role="listitem" className={s.storyMine}>
            <button className={`${s.story}${mine ? ` ${s.unseen}` : ""}`} onClick={() => (mine ? setOpen(groups.indexOf(mine)) : setComposing(true))}>
              <span className={s.ring}><Avatar a={me} size={58} /></span>
              <small>Seu story</small>
            </button>
            <button className={s.addStory} onClick={() => setComposing(true)} aria-label="Postar story">+</button>
          </div>
        )}
        {groups.filter((g) => g.author.id !== viewerId).map((g) => {
          const unseen = g.items.some((it) => !seen.has(it.id));
          return (
            <button key={g.author.id} role="listitem" className={`${s.story}${unseen ? ` ${s.unseen}` : ""}`} onClick={() => setOpen(groups.indexOf(g))}>
              <span className={s.ring}><Avatar a={g.author} size={58} /></span>
              <small>{g.author.display_name || g.author.username}</small>
            </button>
          );
        })}
      </div>

      {composing && me && (
        <StoryComposer me={me} onClose={() => setComposing(false)} onPosted={(st) => { setStories((x) => [...x, st]); setComposing(false); }} />
      )}

      {open !== null && groups[open] && (
        <StoryViewer
          groups={groups}
          start={open}
          viewerId={viewerId}
          onSeen={markSeen}
          onDelete={(id) => setStories((x) => x.filter((st) => st.id !== id))}
          onClose={() => setOpen(null)}
        />
      )}

      {me && <QuickPost me={me} onPosted={(p) => setPosts((ps) => [p, ...ps])} />}

      {posts.length === 0 ? (
        <div className={s.empty}>
          {mode === "public" ? "Ninguém postou aqui ainda. Que tal ser a primeira pessoa?" : followingCount === 0 ? "Você ainda não segue ninguém." : "Quem você segue ainda não postou nada."}
          <br /><Link href="/explore">Encontrar pessoas no Explorar →</Link>
        </div>
      ) : (
        <ul className={s.list}>
          {posts.map((p) => {
            const img = safeMediaUrl(p.media.image);
            return (
              <li key={p.id} className={s.post}>
                <header>
                  <Link href={`/@${p.author.username}`} className={s.who}>
                    <Avatar a={p.author} />
                    <span><b>{p.author.display_name || p.author.username}</b><small>@{p.author.username} · {ago(p.created_at)}</small></span>
                  </Link>
                </header>
                {p.body && <p className={s.body}>{p.body}</p>}
                {img && <img className={s.img} src={img} alt="" loading="lazy" />}
                {p.kind === "musica" && (p.media.title || p.media.artist) && (
                  <p className={s.music}>♫ <b>{p.media.title}</b> {p.media.artist && <>— {p.media.artist}</>}</p>
                )}
                <footer>
                  <button className={`${s.like}${p.liked ? ` ${s.on}` : ""}`} onClick={() => toggleLike(p)} aria-pressed={p.liked}>
                    <svg viewBox="0 0 24 24" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" /></svg>
                    {p.hideLikes ? "" : p.like_count}
                  </button>
                  <Link href={`/@${p.author.username}`} className={s.comments}>
                    {p.hideComments ? "comentar no mural" : `${p.comment_count} ${p.comment_count === 1 ? "comentário" : "comentários"} · ver no mural`}
                  </Link>
                </footer>
              </li>
            );
          })}
        </ul>
      )}

      {suggestions.length > 0 && (
        <section className={s.sugs}>
          <h2>Quem seguir</h2>
          <ul>
            {suggestions.map((p) => <SuggestionCard key={p.id} p={p} />)}
          </ul>
        </section>
      )}
    </>
  );
}

/** Caixa "o que está acontecendo?" — posta no mural da pessoa e já aparece no feed. */
function QuickPost({ me, onPosted }: { me: Author; onPosted: (p: FeedPost) => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const left = 500 - body.length;
  const post = async () => {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    const { data, error } = await createClient().from("posts")
      .insert({ author_id: me.id, kind: "pensamento", body: text })
      .select("id, kind, body, media, like_count, comment_count, created_at").single();
    setBusy(false);
    if (error || !data) return setError("Não foi possível postar. Tente de novo.");
    onPosted({ ...data, media: data.media ?? {}, liked: false, author: me } as FeedPost);
    setBody("");
  };
  return (
    <div className={s.quick}>
      <Avatar a={me} size={42} />
      <div>
        <textarea value={body} maxLength={500} rows={body ? 3 : 1} placeholder="O que está acontecendo?"
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) post(); }} />
        {(body || error) && (
          <footer>
            {error ? <small className={s.qerr}>{error}</small> : <small className={left < 40 ? s.qwarn : ""}>{left}</small>}
            <button className="btn solid" onClick={post} disabled={busy || !body.trim()}>{busy ? "Postando…" : "Postar"}</button>
          </footer>
        )}
      </div>
    </div>
  );
}

function SuggestionCard({ p }: { p: Suggestion }) {
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    const { data, error } = await createClient().rpc("toggle_follow", { p_profile: p.id });
    setBusy(false);
    const row = Array.isArray(data) ? data[0] : data;
    if (!error && row) setFollowing(row.following);
  };
  return (
    <li className={s.sug}>
      <Link href={`/@${p.username}`} className={s.who}>
        <Avatar a={p} size={44} />
        <span><b>{p.display_name || p.username}</b><small>@{p.username} · {p.follower_count.toLocaleString("pt-BR")} seguidores</small></span>
      </Link>
      <button className={`btn${following ? "" : " solid"} ${s.followBtn}`} onClick={toggle} disabled={busy}>{following ? "Seguindo ✓" : "Seguir"}</button>
    </li>
  );
}

/* ---------- postar story (retrato 9:16) ---------- */

function StoryComposer({ me, onClose, onPosted }: { me: Author; onClose: () => void; onPosted: (s: StoryItem) => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f?: File) => {
    if (!f) return;
    setError("");
    try {
      const b = await toPortrait(f);
      setBlob(b);
      setPreview(URL.createObjectURL(b));
    } catch (e) { setError((e as Error).message); }
  };

  const post = async () => {
    if (!blob) return;
    setBusy(true);
    setError("");
    try {
      const url = await uploadMedia(me.id, "story", blob);
      const { data, error } = await createClient().from("stories")
        .insert({ author_id: me.id, image: url, caption: caption.trim() })
        .select("id, image, caption, created_at").single();
      if (error || !data) throw new Error(error?.message.includes("limite") ? "Limite de 20 stories por dia." : "Não foi possível postar.");
      onPosted({ ...data, author: me });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className={s.viewer} role="dialog" aria-modal="true" aria-label="Novo story" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${s.storyCard} ${s.composer}`}>
        <header className={s.storyHead}>
          <span className={s.who}><Avatar a={me} size={34} /><span><b>Novo story</b><small>some depois de 24 h</small></span></span>
          <button className={s.close} onClick={onClose} aria-label="Fechar">✕</button>
        </header>
        {preview ? (
          <div className={`${s.storyBody} ${s.hasImg}`}>
            <img src={preview} alt="" />
            {caption.trim() && <p>{caption}</p>}
          </div>
        ) : (
          <label className={s.pick}>
            <span className={s.pickIcon} aria-hidden>＋</span>
            <b>Escolher foto</b>
            <small>vai ficar em pé (retrato 9:16); a gente centraliza e corta o que sobrar</small>
            <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
        <footer className={s.composeBar}>
          {preview && (
            <>
              <input className={s.caption} placeholder="escreva algo (opcional)" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
              <div className={s.composeBtns}>
                <label className={s.ghostBtn}>Trocar foto<input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>
                <button className={s.postBtn} onClick={post} disabled={busy}>{busy ? "Postando…" : "Postar story"}</button>
              </div>
            </>
          )}
          {error && <p className={s.err}>{error}</p>}
        </footer>
      </div>
    </div>
  );
}

/* ---------- visualizador de stories ---------- */

function StoryViewer({ groups, start, viewerId, onSeen, onDelete, onClose }: {
  groups: Group[]; start: number; viewerId: string; onSeen: (id: string) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
  const router = useRouter();
  const [g, setG] = useState(start);
  const [i, setI] = useState(() => Math.max(0, groups[start].items.findIndex((x) => !readSeen().has(x.id))));
  const [paused, setPaused] = useState(false);
  const [t0, setT0] = useState(() => performance.now());
  const [elapsed, setElapsed] = useState(0);
  const [asking, setAsking] = useState(false);
  const group = groups[g];
  const item = group?.items[i];
  const isMine = group?.author.id === viewerId;

  const next = useCallback(() => {
    if (i + 1 < group.items.length) setI(i + 1);
    else if (g + 1 < groups.length) { setG(g + 1); setI(0); }
    else onClose();
    setT0(performance.now()); setElapsed(0); setAsking(false);
  }, [i, g, group, groups.length, onClose]);
  const prev = useCallback(() => {
    if (i > 0) setI(i - 1);
    else if (g > 0) { setG(g - 1); setI(groups[g - 1].items.length - 1); }
    setT0(performance.now()); setElapsed(0); setAsking(false);
  }, [i, g, groups]);

  useEffect(() => { if (item) onSeen(item.id); }, [item, onSeen]);

  useEffect(() => {
    if (paused || asking) return;
    let raf = 0;
    const base = performance.now() - elapsed;
    const tick = () => {
      const e = performance.now() - base;
      if (e >= STORY_MS) { next(); return; }
      setElapsed(e);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, asking, t0, next]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [next, prev, onClose]);

  const remove = async () => {
    if (!item) return;
    const { error } = await createClient().from("stories").delete().eq("id", item.id);
    if (error) return;
    onDelete(item.id);
    if (group.items.length <= 1) onClose(); else next();
    router.refresh();
  };

  if (!item) return null;
  const img = safeMediaUrl(item.image);
  return (
    <div className={s.viewer} role="dialog" aria-modal="true" aria-label={`Story de ${group.author.username}`}>
      <div className={s.storyCard}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}>
        <div className={s.bars}>
          {group.items.map((it, k) => (
            <span key={it.id}><i style={{ width: `${k < i ? 100 : k === i ? (elapsed / STORY_MS) * 100 : 0}%` }} /></span>
          ))}
        </div>
        <header className={s.storyHead}>
          <Link href={`/@${group.author.username}`} className={s.who} onClick={onClose}>
            <Avatar a={group.author} size={34} />
            <span><b>{isMine ? "Seu story" : group.author.display_name || group.author.username}</b><small>{ago(item.created_at)}</small></span>
          </Link>
          <span style={{ display: "flex", alignItems: "center" }}>
            {isMine && (asking
              ? <span className={s.ask}>apagar? <button onClick={remove}>sim</button><button onClick={() => setAsking(false)}>não</button></span>
              : <button className={s.close} onClick={() => setAsking(true)} aria-label="Apagar story" title="Apagar">🗑</button>)}
            <button className={s.close} onClick={onClose} aria-label="Fechar">✕</button>
          </span>
        </header>
        <div className={`${s.storyBody} ${s.hasImg}`}>
          {img && <img src={img} alt="" />}
          {item.caption && <p>{item.caption}</p>}
        </div>
        <button className={s.tapPrev} onClick={prev} aria-label="Anterior" />
        <button className={s.tapNext} onClick={next} aria-label="Próximo" />
      </div>
    </div>
  );
}
