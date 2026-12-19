"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage, uploadMedia } from "@/lib/media";
import { safeMediaUrl, spotifyEmbed } from "@/lib/theme";
import type { CommentData, PostData, PostKind, ProfileData } from "./types";

type Props = {
  profile: ProfileData;
  avatar: string;
  initialPosts: PostData[];
  viewerId: string | null;
  owner: boolean;
  notify: (m: string) => void;
  hideLikes?: boolean;
};

const KIND: Record<PostKind, string> = { pensamento: "pensamento", foto: "foto", diario: "diário", musica: "música", texto: "" };

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `há ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

export function Feed({ profile, avatar, initialPosts, viewerId, owner, notify, hideLikes = false }: Props) {
  const [posts, setPosts] = useState(initialPosts);
  const [viewer, setViewer] = useState<string | null>(null);

  return (
    <>
      {owner && viewerId && <Composer userId={viewerId} onPost={(p) => setPosts((ps) => [p, ...ps])} notify={notify} />}
      <div className="nv-feed">
        {posts.length === 0 && <div className="nv-empty">o mural está em silêncio…</div>}
        {posts.map((post) => (
          <Post
            key={post.id}
            post={post}
            hideLikes={hideLikes}
            profile={profile}
            avatar={avatar}
            viewerId={viewerId}
            owner={owner}
            notify={notify}
            onView={setViewer}
            onChange={(np) => setPosts((ps) => {
              const next = ps.map((x) => (x.id === np.id ? np : np.pinned && x.pinned ? { ...x, pinned: false } : x));
              return [...next].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at));
            })}
            onDelete={() => setPosts((ps) => ps.filter((x) => x.id !== post.id))}
          />
        ))}
      </div>
      {viewer && (
        <button className="nv-viewer" onClick={() => setViewer(null)} aria-label="Fechar imagem">
          <img src={viewer} alt="" />
        </button>
      )}
    </>
  );
}

/* ---------- composer ---------- */

const HINT: Record<string, string> = {
  pensamento: "o que passa pela sua mente…",
  foto: "uma legenda, se quiser…",
  diario: "como foi o dia?",
  musica: "por que essa música?",
};

function Composer({ userId, onPost, notify }: { userId: string; onPost: (p: PostData) => void; notify: (m: string) => void }) {
  const [kind, setKind] = useState<PostKind>("pensamento");
  const [text, setText] = useState("");
  const [image, setImage] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [music, setMusic] = useState({ spotify: "", title: "", artist: "" });
  const [busy, setBusy] = useState(false);

  const pick = async (f?: File) => {
    if (!f) return;
    try { const b = await compressImage(f, 1600, 0.82); setImage(b); setPreview(URL.createObjectURL(b)); }
    catch (e) { notify((e as Error).message); }
  };

  const publish = async () => {
    if (kind === "foto" && !image) return notify("Escolha uma imagem.");
    if (kind === "musica" && !music.spotify && !music.title) return notify("Cole um link do Spotify ou escreva o nome da música.");
    if (!text.trim() && kind !== "foto" && kind !== "musica") return notify("Escreva alguma coisa.");
    if (kind === "musica" && music.spotify && !spotifyEmbed(music.spotify)) return notify("Esse link do Spotify não é válido.");
    setBusy(true);
    try {
      const media: PostData["media"] = {};
      if (kind === "foto" && image) media.image = await uploadMedia(userId, "post", image);
      if (kind === "musica") Object.assign(media, { spotify: music.spotify.trim(), title: music.title.trim(), artist: music.artist.trim() });
      const { data, error } = await createClient()
        .from("posts")
        .insert({ author_id: userId, kind, body: text.trim(), media })
        .select("id, kind, body, media, like_count, comment_count, comments_enabled, created_at, pinned")
        .single();
      if (error) throw error;
      onPost({ ...(data as PostData), liked: false });
      setText(""); setImage(null); setPreview(""); setMusic({ spotify: "", title: "", artist: "" });
      notify("publicado ✦");
    } catch {
      notify("Não foi possível publicar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nv-surface nv-composer">
      <div className="nv-seg" role="tablist">
        {(["pensamento", "foto", "diario", "musica"] as PostKind[]).map((k) => (
          <button key={k} className={k === kind ? "on" : ""} onClick={() => setKind(k)}>{k === "diario" ? "Diário" : k === "musica" ? "Música" : k[0].toUpperCase() + k.slice(1)}</button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={HINT[kind]} maxLength={4000} rows={2} />
      {kind === "foto" && (
        <>
          {preview && <img className="nv-preview" src={preview} alt="" />}
          <label className="nv-btn" style={{ marginTop: 10, cursor: "pointer" }}>
            {preview ? "Trocar imagem" : "Escolher imagem"}
            <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </>
      )}
      {kind === "musica" && (
        <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <input className="nv-field" placeholder="link do Spotify (opcional)" value={music.spotify} onChange={(e) => setMusic({ ...music, spotify: e.target.value })} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <input className="nv-field" placeholder="música" value={music.title} onChange={(e) => setMusic({ ...music, title: e.target.value })} />
            <input className="nv-field" placeholder="artista" value={music.artist} onChange={(e) => setMusic({ ...music, artist: e.target.value })} />
          </div>
        </div>
      )}
      <div className="nv-row">
        <span className="nv-muted">{kind === "diario" ? new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : ""}</span>
        <button className="nv-btn solid" onClick={publish} disabled={busy}>{busy ? "Publicando…" : "Publicar"}</button>
      </div>
    </div>
  );
}

/* ---------- post ---------- */

type PostProps = {
  post: PostData; profile: ProfileData; avatar: string; viewerId: string | null; owner: boolean;
  notify: (m: string) => void; onView: (src: string) => void; onChange: (p: PostData) => void; onDelete: () => void; hideLikes?: boolean;
};

function Post({ post, profile, avatar, viewerId, owner, notify, onView, onChange, onDelete, hideLikes = false }: PostProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const needLogin = () => router.push(`/login?next=${encodeURIComponent(`/@${profile.username}`)}`);
  const image = safeMediaUrl(post.media.image);
  const embed = post.kind === "musica" ? spotifyEmbed(post.media.spotify ?? "") : "";
  const d = new Date(post.created_at);

  const like = async () => {
    if (!viewerId) return needLogin();
    onChange({ ...post, liked: !post.liked, like_count: post.like_count + (post.liked ? -1 : 1) });
    const { data, error } = await createClient().rpc("toggle_like", { p_post: post.id });
    if (error) { onChange(post); return notify("Não foi possível curtir."); }
    const r = (data as { liked: boolean; like_count: number }[])[0];
    onChange({ ...post, liked: r.liked, like_count: r.like_count });
  };

  const remove = async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("delete_post", { p_post: post.id });
    if (error) return notify("Não foi possível apagar.");
    // apaga também a foto do Storage (só a do próprio usuário passa pela policy)
    const img = typeof data === "string" ? data : null;
    const path = img?.split("/storage/v1/object/public/media/")[1];
    if (path) await supabase.storage.from("media").remove([decodeURIComponent(path)]);
    onDelete();
    notify("Post apagado");
  };

  const togglePin = async () => {
    const { error } = await createClient().from("posts").update({ pinned: !post.pinned }).eq("id", post.id);
    if (error) return notify("Não foi possível fixar.");
    onChange({ ...post, pinned: !post.pinned });
    notify(post.pinned ? "Post desafixado" : "Post fixado no topo");
  };

  const saveEdit = async () => {
    const body = draft.trim();
    const { error } = await createClient().from("posts").update({ body, edited_at: new Date().toISOString() }).eq("id", post.id);
    if (error) return notify("Não foi possível editar.");
    onChange({ ...post, body }); setEditing(false);
  };

  const toggleComments = async () => {
    const { error } = await createClient().from("posts").update({ comments_enabled: !post.comments_enabled }).eq("id", post.id);
    if (error) return notify("Não foi possível alterar.");
    onChange({ ...post, comments_enabled: !post.comments_enabled });
  };

  return (
    <article className={`nv-surface nv-post ${post.kind}`}>
      <header className="nv-post-head">
        <img src={avatar} alt="" referrerPolicy="no-referrer" />
        <div><b>{profile.display_name || profile.username}</b><small suppressHydrationWarning>{ago(post.created_at)}</small></div>
        {post.pinned ? <span className="nv-kind">📌 fixado</span> : KIND[post.kind] && <span className="nv-kind">{KIND[post.kind]}</span>}
      </header>

      {post.kind === "diario" && (
        <div className="nv-diary"><b>{d.getDate()}</b><span>{d.toLocaleDateString("pt-BR", { month: "long" })} · {d.toLocaleDateString("pt-BR", { weekday: "long" })}</span></div>
      )}
      {editing ? (
        <>
          <textarea className="nv-field" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={4000} />
          <div className="nv-row"><span /><span style={{ display: "flex", gap: 8 }}><button className="nv-btn" onClick={() => setEditing(false)}>Cancelar</button><button className="nv-btn solid" onClick={saveEdit}>Salvar</button></span></div>
        </>
      ) : post.body && <p className="nv-text">{post.body}</p>}
      {image && <button className="nv-img" onClick={() => onView(image)} aria-label="Ver imagem"><img src={image} alt="" loading="lazy" /></button>}
      {post.kind === "musica" && (embed
        ? <iframe className="nv-embed" src={embed} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="Spotify" />
        : <div className="nv-track" style={{ marginTop: 12 }}><div className="nv-vinyl" /><div className="nv-track-meta"><b>{post.media.title || "sem título"}</b><small>{post.media.artist}</small></div></div>)}

      <footer className="nv-actions">
        <button className={`nv-act${post.liked ? " liked" : ""}`} onClick={like} aria-label="curtir">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
          <span>{hideLikes && !owner ? "" : post.like_count || ""}</span>
        </button>
        {(post.comments_enabled || owner) && (
          <button className="nv-act" onClick={() => (viewerId ? setOpen((o) => !o) : needLogin())} aria-label="comentários">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 5h16v11H9l-5 4z" /></svg>
            <span>{owner ? post.comment_count || "" : ""}</span>
          </button>
        )}
        {owner && (
          <PostMenu
            pinned={post.pinned}
            commentsOn={post.comments_enabled}
            onEdit={() => { setDraft(post.body); setEditing(true); }}
            onPin={togglePin}
            onComments={toggleComments}
            onDelete={remove}
          />
        )}
      </footer>
      {open && viewerId && <Comments post={post} owner={owner} notify={notify} onCount={(n) => onChange({ ...post, comment_count: n })} />}
    </article>
  );
}

/* ---------- comentários (anônimos) ---------- */

function Comments({ post, owner, notify, onCount }: { post: PostData; owner: boolean; notify: (m: string) => void; onCount: (n: number) => void }) {
  const [list, setList] = useState<CommentData[] | null>(null);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const supabase = createClient();

  const load = async () => {
    const { data, error } = await supabase.rpc("get_post_comments", { p_post: post.id });
    if (error) return notify("Não foi possível carregar os comentários.");
    const rows = (data as CommentData[]) ?? [];
    setList(rows);
    if (owner) onCount(rows.filter((c) => !c.is_owner_reply).length);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!text.trim()) return;
    const { error } = await supabase.rpc("add_comment", { p_post: post.id, p_body: text.trim(), p_parent: owner ? replyTo : null });
    if (error) return notify(error.message.includes("calma") ? "Muitos comentários em pouco tempo. Espere um minuto." : error.message.includes("desativados") ? "Os comentários deste post estão fechados." : "Não foi possível comentar.");
    setText(""); setReplyTo(null); load();
  };
  const del = async (id: string) => {
    const { error } = await supabase.rpc("delete_comment", { p_comment: id });
    if (error) return notify("Não foi possível apagar.");
    load();
  };
  const report = async (id: string, reason: string) => {
    const { error } = await supabase.rpc("report_comment", { p_comment: id, p_reason: reason });
    notify(error ? "Não foi possível denunciar." : "Denúncia enviada. Obrigado.");
  };

  if (list === null) return <p className="nv-note">carregando…</p>;
  const roots = list.filter((c) => !c.parent_id);

  return (
    <div className="nv-comments">
      <p className="nv-note">
        {owner ? "Comentários são anônimos: você lê, responde e modera, mas nunca vê quem escreveu."
               : "Seu comentário é anônimo e só o dono do perfil consegue ler."}
      </p>
      {roots.map((c) => (
        <div key={c.id}>
          <CommentRow c={c} owner={owner} onReply={() => setReplyTo(c.id)} onDelete={() => del(c.id)} onReport={(why) => report(c.id, why)} />
          {list.filter((r) => r.parent_id === c.id).map((r) => (
            <CommentRow key={r.id} c={r} owner={owner} reply onDelete={() => del(r.id)} />
          ))}
        </div>
      ))}
      {(!owner || replyTo) && post.comments_enabled && (
        <div className="nv-form">
          <input className="nv-field" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
            placeholder={replyTo ? "responder (anônimo)…" : "escreva um comentário anônimo…"} onKeyDown={(e) => e.key === "Enter" && send()} />
          {replyTo && <button className="nv-btn" onClick={() => setReplyTo(null)}>Cancelar</button>}
          <button className="nv-btn solid" onClick={send}>Enviar</button>
        </div>
      )}
      {owner && roots.length === 0 && <p className="nv-note">Nenhum comentário ainda.</p>}
      {!post.comments_enabled && <p className="nv-note">Comentários fechados.</p>}
    </div>
  );
}

function CommentRow({ c, owner, reply, onReply, onDelete, onReport }: {
  c: CommentData; owner: boolean; reply?: boolean; onReply?: () => void; onDelete: () => void; onReport?: (why: string) => void;
}) {
  const [reporting, setReporting] = useState(false);
  const who = c.is_owner_reply ? "resposta do perfil" : c.is_mine ? "você" : "anônimo";
  return (
    <div className={`nv-comment${reply ? " reply" : ""}`}>
      <div style={{ minWidth: 0, overflowWrap: "anywhere" }}><span className="who">{who}</span>{c.body}<small>{ago(c.created_at)}</small></div>
      <div className="nv-comment-tools">
        {owner && !c.is_owner_reply && onReply && <button onClick={onReply}>responder</button>}
        {owner && !c.is_owner_reply && onReport && (reporting
          ? <span className="nv-inline-confirm">motivo:{["spam", "ofensivo", "outro"].map((w) => <button key={w} onClick={() => { setReporting(false); onReport(w); }}>{w}</button>)}<button onClick={() => setReporting(false)}>✕</button></span>
          : <button onClick={() => setReporting(true)}>denunciar</button>)}
        {(owner || c.is_mine) && <ConfirmDelete onYes={onDelete} />}
      </div>
    </div>
  );
}

/* ---------- menu "⋯" do dono + confirmação dentro da página ---------- */

function PostMenu({ pinned, commentsOn, onEdit, onPin, onComments, onDelete }: {
  pinned: boolean; commentsOn: boolean; onEdit: () => void; onPin: () => void; onComments: () => void; onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = () => { setOpen(false); setConfirming(false); };
    const t = setTimeout(() => addEventListener("click", close), 0);
    return () => { clearTimeout(t); removeEventListener("click", close); };
  }, [open]);
  const pick = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); setOpen(false); fn(); };
  return (
    <span className="nv-menu-wrap end">
      <button className="nv-act" aria-label="opções do post" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); setConfirming(false); }}>⋯</button>
      {open && (
        <div className="nv-menu" role="menu" onClick={(e) => e.stopPropagation()}>
          <button role="menuitem" onClick={pick(onEdit)}>Editar</button>
          <button role="menuitem" onClick={pick(onPin)}>{pinned ? "Desafixar" : "Fixar no topo"}</button>
          <button role="menuitem" onClick={pick(onComments)}>{commentsOn ? "Fechar comentários" : "Abrir comentários"}</button>
          {confirming ? (
            <div className="nv-confirm">Apagar mesmo?
              <button onClick={pick(onDelete)} className="danger">Sim</button>
              <button onClick={() => setConfirming(false)}>Não</button>
            </div>
          ) : (
            <button role="menuitem" className="danger" onClick={() => setConfirming(true)}>Apagar</button>
          )}
        </div>
      )}
    </span>
  );
}

function ConfirmDelete({ onYes }: { onYes: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <span className="nv-inline-confirm">apagar? <button onClick={onYes}>sim</button><button onClick={() => setAsk(false)}>não</button></span>
  ) : (
    <button onClick={() => setAsk(true)}>apagar</button>
  );
}
