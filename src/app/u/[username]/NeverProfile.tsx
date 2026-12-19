"use client";
import Link from "next/link";
import { forwardRef, memo, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { AppFrame } from "./AppFrame";
import { SiteView, type SitePanel } from "./SiteView";
import type { SiteData } from "@/lib/site";
import { DEFAULT_AVATAR, DEFAULT_BANNER, DEFAULT_THEME, NETWORKS, fontCss, fontLinks, hexToRgb, sanitizeCss, scopeCss, type AppItem, safeLink, safeMediaUrl, spotifyEmbed, type CursorFx, type Particles as ParticleKind, type PointerStyle, type Theme } from "@/lib/theme";
import { Feed } from "./Feed";
import { Editor } from "./Editor";
import { Shelf } from "./Shelf";
import { Books } from "./Books";
import { Movies } from "./Movies";
import { Assistant } from "./Assistant";
import { useRouter } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { safeAvatar } from "@/lib/avatar";
import { Presence } from "./Presence";
import { Visits } from "./Visits";
import { ProfileLike } from "./ProfileLike";
import { FollowButton } from "./FollowButton";
import { WalletButton, type WalletData } from "./WalletButton";
import type { BookData, ConnectionData, GameData, MovieData, PostData, ProfileData } from "./types";

type Props = {
  profile: ProfileData; initialTheme: Theme; initialPosts: PostData[]; initialGames: GameData[]; initialBooks: BookData[]; initialMovies: MovieData[]; connections: ConnectionData[];
  discordId: string | null; steamImport: boolean; initialPageHtml: string; siteData: SiteData | null; viewerId: string | null; isOwner: boolean; visitCount: number; likedProfile: boolean; followingProfile: boolean; wallet: WalletData | null;
};
export type SaveState = "idle" | "saving" | "saved" | "error";

export function NeverProfile({ profile: p0, initialTheme, initialPosts, initialGames, initialBooks, initialMovies, connections, discordId, steamImport, initialPageHtml, siteData, viewerId, isOwner, visitCount, likedProfile, followingProfile, wallet }: Props) {
  const [tab, setTab] = useState<"mural" | "estante">(initialTheme.defaultTab);
  const router = useRouter();
  // quando o servidor manda a estante nova (depois do assistente), remonta as listas
  const [shelfVer, setShelfVer] = useState(0);
  const firstShelf = useRef(true);
  useEffect(() => { if (firstShelf.current) { firstShelf.current = false; return; } setShelfVer((v) => v + 1); }, [initialGames, initialBooks, initialMovies]);
  const [shelf, setShelf] = useState<"jogos" | "livros" | "filmes">(initialGames.length || (!initialBooks.length && !initialMovies.length) ? "jogos" : initialBooks.length ? "livros" : "filmes");
  const [theme, setTheme] = useState(initialTheme);
  const [profile, setProfile] = useState(p0);
  // página livre: o HTML que aparece é SEMPRE o limpo pelo servidor
  const [pageHtml, setPageHtml] = useState(initialPageHtml);
  // site próprio: painel social aberto pelo site e erros que o site teve (vão para o assistente)
  const [panel, setPanel] = useState<SitePanel | null>(null);
  const siteErrors = useRef<string[]>([]);
  const onSiteError = useCallback((m: string) => { siteErrors.current = [...siteErrors.current.filter((x) => x !== m), m].slice(-6); }, []);
  const openPanel = useCallback((p: SitePanel) => {
    if (p === "mural" || p === "perfil") setTab("mural");
    if (p === "estante") setTab("estante");
    setPanel(p);
  }, []);
  const lastPageRaw = useRef(initialTheme.page.html);
  useEffect(() => {
    if (!isOwner || theme.page.html === lastPageRaw.current) return;
    const raw = theme.page.html;
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/profile/page-preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ html: raw }) });
        const j = (await r.json()) as { html?: string };
        if (typeof j.html === "string") { lastPageRaw.current = raw; setPageHtml(j.html); }
      } catch { /* sem pré-visualização agora */ }
    }, 450);
    return () => clearTimeout(t);
  }, [theme.page.html, isOwner]);
  const [asVisitor, setAsVisitor] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [focus, setFocus] = useState<{ id: string; field?: string; n: number } | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [toast, setToast] = useState("");
  const owner = isOwner && !asVisitor;
  useEffect(() => { if (sharedAudio) sharedAudio.volume = theme.musicVolume / 100; }, [theme.musicVolume]);

  // barra de rolagem da página com as cores do tema (e escura nos temas escuros)
  useEffect(() => {
    const root = document.documentElement;
    const nv = document.querySelector<HTMLElement>(".nv");
    const bg = (nv && getComputedStyle(nv).getPropertyValue("--bg").trim()) || "";
    const dark = theme.custom.on
      ? parseInt(theme.custom.bg.slice(1, 3), 16) * .3 + parseInt(theme.custom.bg.slice(3, 5), 16) * .59 + parseInt(theme.custom.bg.slice(5, 7), 16) * .11 < 128
      : ["abismo", "sangue", "neon", "blurple"].includes(theme.mode);
    root.style.setProperty("--sb", `color-mix(in srgb, ${theme.accent} 55%, transparent)`);
    root.style.setProperty("--sb-hover", theme.accent);
    if (bg) root.style.setProperty("--sb-track", bg);
    root.style.colorScheme = dark ? "dark" : "light";
    return () => {
      ["--sb", "--sb-hover", "--sb-track"].forEach((p) => root.style.removeProperty(p));
      root.style.colorScheme = "";
    };
  }, [theme.accent, theme.mode, theme.custom.on, theme.custom.bg]);

  const notify = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); }, []);

  /* ---------- autosave (só o dono) ----------
     Cada mudança agenda um salvamento; salvamentos são sempre do estado atual,
     em ordem (um de cada vez), e o último sempre vence. */
  const first = useRef(true);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(theme);
  latest.current = theme;
  // o que já está no banco (para mandar só o que mudou: uma aba antiga não apaga
  // o que outra aba ou o assistente salvou)
  const synced = useRef<Theme>(initialTheme);
  const persist = useCallback(() => {
    saving.current = saving.current.then(async () => {
      const now = latest.current;
      const patch: Record<string, unknown> = {};
      for (const k of Object.keys(now) as (keyof Theme)[]) {
        if (JSON.stringify(now[k]) !== JSON.stringify(synced.current[k])) patch[k] = now[k];
      }
      if (!Object.keys(patch).length) { setSave("saved"); return; }
      const { error } = await createClient().rpc("patch_layout", { p_patch: patch });
      if (!error) synced.current = now;
      setSave(error ? "error" : "saved");
    });
    return saving.current;
  }, []);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isOwner) return;
    if (first.current) { first.current = false; return; }
    setSave("saving");
    pending.current = setTimeout(() => { pending.current = null; persist(); }, 600);
    return () => { if (pending.current) clearTimeout(pending.current); };
  }, [theme, isOwner, persist]);
  /** Botão "Salvar": grava agora o que estiver pendente e espera terminar. */
  const saveNow = useCallback(async () => {
    if (pending.current) { clearTimeout(pending.current); pending.current = null; }
    setSave("saving");
    await persist();
  }, [persist]);

  useEffect(() => {
    if (save !== "saving") return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [save]);

  /* ---------- desfazer: pilha local, passo a passo ---------- */
  const past = useRef<Theme[]>([]);
  const lastPush = useRef(0);
  const updateTheme = (patch: Partial<Theme>) =>
    setTheme((t) => {
      // várias mudanças seguidas (ex.: arrastar um controle) viram um passo só
      if (Date.now() - lastPush.current > 900) { past.current.push(t); if (past.current.length > 50) past.current.shift(); }
      lastPush.current = Date.now();
      return { ...t, ...patch };
    });
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return notify("Nada para desfazer.");
    lastPush.current = 0;
    setTheme(prev);
    notify("Alteração desfeita");
  };
  const resetTheme = () => {
    updateTheme({ ...DEFAULT_THEME, status: theme.status, tag: theme.tag, quote: theme.quote, links: theme.links, music: theme.music, background: theme.background });
  };

  const saveProfile = async (patch: Partial<ProfileData>) => {
    setProfile((p) => ({ ...p, ...patch }));
    setSave("saving");
    const { error } = await createClient().from("profiles").update(patch).eq("id", profile.id);
    setSave(error ? "error" : "saved");
    if (error) notify("Não foi possível salvar o perfil.");
  };

  const avatar = safeAvatar(profile.avatar_url) ?? DEFAULT_AVATAR;
  const banner = safeMediaUrl(profile.banner_url) ?? DEFAULT_BANNER;
  const background = theme.background || banner;


  /* ---------- peças do perfil (usadas no layout padrão e na página livre) ---------- */
  const cardEl = (
      <aside className={`nv-card${theme.showBanner ? "" : " nv-nobanner"}`}>
        {theme.storm && <Storm />}
        {theme.showBanner && <div className="nv-banner" style={{ backgroundImage: `url("${banner}")` }} />}
        <div className="nv-body">
          <div className="nv-avatar">
            <div><img src={avatar} alt="" referrerPolicy="no-referrer" /></div>
            {theme.status && <span className="nv-status">{theme.status}</span>}
          </div>
          <h1 className="nv-name" data-text={profile.display_name || profile.username}>{profile.display_name || profile.username}</h1>
          <p className="nv-handle">
            <span>@{profile.username}</span>
            {theme.tag && <><span aria-hidden>•</span><em>{theme.tag}</em></>}
            <Visits profileId={profile.id} initial={visitCount} owner={isOwner} hidden={theme.hide.visits} />
          </p>
          <div className="nv-likes-row">
            <FollowButton profileId={profile.id} username={profile.username} followers={profile.follower_count} following={profile.following_count}
              initialFollowing={followingProfile} viewerId={viewerId} owner={isOwner} notify={notify} hidden={theme.hide.followers} />
            {profile.likes_enabled && (
              <ProfileLike profileId={profile.id} username={profile.username} initialCount={profile.like_count} initialLiked={likedProfile}
                viewerId={viewerId} owner={isOwner} notify={notify} hidden={theme.hide.likes} />
            )}
            {wallet && <WalletButton wallet={wallet} name={profile.display_name || profile.username} />}
          </div>
          {theme.blocks.filter((b) => b.on).map((b) => {
            if (b.id === "badges") return theme.badges.length ? <div key="badges" className="nv-badges">{theme.badges.map((x, i) => <span key={i}>{x}</span>)}</div> : null;
            if (b.id === "since") return <p key="since" className="nv-since">membro desde {new Date(profile.created_at).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>;
            if (b.id === "presence") return discordId ? <Presence key="presence" discordId={discordId} owner={owner} /> : null;
            if (b.id === "bio") return profile.bio ? <p key="bio" className="nv-bio">{profile.bio}</p> : null;
            if (b.id === "links") return <Links key="links" theme={theme} />;
            if (b.id === "music") return <Player key="music" theme={theme} />;
            return theme.quote ? <blockquote key="quote" className="nv-quote">{theme.quote}</blockquote> : null;
          })}
        </div>
      </aside>
  );
  const feedEl = <Feed profile={profile} avatar={avatar} initialPosts={initialPosts} viewerId={viewerId} owner={owner} notify={notify} hideLikes={theme.hide.postLikes} />;
  const shelfEl = (
    <>
            <div className="nv-seg nv-shelf-switch" role="tablist" aria-label="Estante">
              <button className={shelf === "jogos" ? "on" : ""} onClick={() => setShelf("jogos")}>Jogos{initialGames.length ? ` · ${initialGames.length}` : ""}</button>
              <button className={shelf === "livros" ? "on" : ""} onClick={() => setShelf("livros")}>Livros{initialBooks.length ? ` · ${initialBooks.length}` : ""}</button>
              <button className={shelf === "filmes" ? "on" : ""} onClick={() => setShelf("filmes")}>Filmes{initialMovies.length ? ` · ${initialMovies.length}` : ""}</button>
            </div>
            <div hidden={shelf !== "jogos"}><Shelf key={shelfVer} profileId={profile.id} initialGames={initialGames} connections={connections} owner={owner} steamImport={steamImport} notify={notify} /></div>
            <div hidden={shelf !== "livros"}><Books key={shelfVer} profileId={profile.id} initialBooks={initialBooks} owner={owner} notify={notify} /></div>
            <div hidden={shelf !== "filmes"}><Movies key={shelfVer} profileId={profile.id} initialMovies={initialMovies} owner={owner} notify={notify} /></div>
    </>
  );
  const followEl = <FollowButton profileId={profile.id} username={profile.username} followers={profile.follower_count} following={profile.following_count}
    initialFollowing={followingProfile} viewerId={viewerId} owner={isOwner} notify={notify} hidden={theme.hide.followers} />;
  const likeEl = profile.likes_enabled ? <ProfileLike profileId={profile.id} username={profile.username} initialCount={profile.like_count} initialLiked={likedProfile}
    viewerId={viewerId} owner={isOwner} notify={notify} hidden={theme.hide.likes} /> : null;
  const shellEl = (
    <main className="nv-shell">
      {cardEl}
      <section className="nv-stage">
        <nav className="nv-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "mural"} className={tab === "mural" ? "on" : ""} onClick={() => setTab("mural")}>Mural</button>
          <button role="tab" aria-selected={tab === "estante"} className={tab === "estante" ? "on" : ""} onClick={() => setTab("estante")}>Estante{initialGames.length + initialBooks.length + initialMovies.length ? <small> {initialGames.length + initialBooks.length + initialMovies.length}</small> : null}</button>
        </nav>
        <div hidden={tab !== "mural"}>{feedEl}</div>
        <div hidden={tab !== "estante"}>{shelfEl}</div>
      </section>
    </main>
  );
  const widgets: Record<string, React.ReactNode> = {
    perfil: shellEl,
    cartao: cardEl,
    mural: feedEl,
    estante: shelfEl,
    jogos: <Shelf key={`j${shelfVer}`} profileId={profile.id} initialGames={initialGames} connections={connections} owner={owner} steamImport={steamImport} notify={notify} />,
    livros: <Books key={`l${shelfVer}`} profileId={profile.id} initialBooks={initialBooks} owner={owner} notify={notify} />,
    filmes: <Movies key={`f${shelfVer}`} profileId={profile.id} initialMovies={initialMovies} owner={owner} notify={notify} />,
    seguir: followEl,
    curtir: likeEl,
    visitas: <Visits profileId={profile.id} initial={visitCount} owner={isOwner} hidden={theme.hide.visits} />,
    carteira: wallet ? <WalletButton wallet={wallet} name={profile.display_name || profile.username} /> : null,
    links: <Links theme={theme} />,
    musica: <Player theme={theme} />,
    presenca: discordId ? <Presence discordId={discordId} owner={owner} /> : null,
    foto: <div className="nv-avatar"><div><img src={avatar} alt="" referrerPolicy="no-referrer" /></div></div>,
    nome: <h1 className="nv-name" data-text={profile.display_name || profile.username}>{profile.display_name || profile.username}</h1>,
  };

  const siteOn = theme.site.on && !!theme.site.html.trim() && !!siteData;

  return (
    <div
      className={`nv${theme.custom.on ? " custom" : ""}${siteOn ? " nv-site-on" : ""}`}
      data-mode={theme.mode}
      data-font={theme.nameFont}
      data-body={theme.bodyFont}
      data-namefx={theme.nameFx}
      data-avatar={theme.avatarShape}
      data-layout={theme.layout}
      style={{
        "--accent": theme.accent,
        "--glass": theme.glass / 100,
        "--blur": `${theme.blur}px`,
        "--radius": `${theme.radius}px`,
        "--name-size": `${theme.nameSize}px`,
        "--banner-h": `${theme.bannerHeight}px`,
        ...(theme.custom.on ? { "--bg": theme.custom.bg, "--paper": hexToRgb(theme.custom.card), "--ink": theme.custom.text } : {}),
      } as React.CSSProperties}
    >
      {["script", "mono", "pixel"].includes(theme.nameFont) || theme.bodyFont === "mono" ? (
        <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=JetBrains+Mono:wght@400;600&family=Silkscreen&display=swap" />
      ) : null}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id="nvSmoke" x="-20%" y="-40%" width="140%" height="180%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves={4} seed={7} />
          <feDisplacementMap in="SourceGraphic" scale={46} />
          <feGaussianBlur stdDeviation={1.2} />
        </filter>
      </svg>
      <div className="nv-bg" style={{ backgroundImage: `url("${background}")`, opacity: theme.bgOpacity / 100 }} aria-hidden />
      <div className="nv-vignette" aria-hidden />
      {!siteOn && theme.particles !== "none" && <Particles kind={theme.particles} mode={theme.mode} accent={theme.accent} />}
      {!siteOn && (theme.cursor !== "none" || theme.pointer !== "normal") && <CursorTrail kind={theme.cursor} pointer={theme.pointer} color={theme.cursorColor || theme.accent} />}
      {!siteOn && theme.grain && <div className="nv-grain" aria-hidden />}
      {fontLinks(theme.fonts).map((href) => <link key={href} rel="stylesheet" precedence="default" href={href} />)}
      {(theme.fonts.name || theme.fonts.body) && <style dangerouslySetInnerHTML={{ __html: fontCss(theme.fonts) }} />}
      {theme.css && <style dangerouslySetInnerHTML={{ __html: scopeCss(sanitizeCss(theme.css)) }} />}
      {theme.gate && !isOwner && <Gate name={profile.display_name || profile.username} status={theme.status} text={theme.gateText} audio={theme.music.audio} volume={theme.musicVolume} />}

      {siteOn ? (
        <>
          <SiteView site={theme.site} data={siteData!} onPanel={openPanel} onError={isOwner ? onSiteError : undefined} />
          {/* a visita conta igual no site próprio */}
          <div hidden><Visits profileId={profile.id} initial={visitCount} owner={isOwner} hidden /></div>
        </>
      ) : theme.page.on && pageHtml ? <PageView html={pageHtml} widgets={widgets} apps={theme.apps} accent={theme.accent}
        ink={theme.custom.on ? theme.custom.text : ["abismo", "sangue", "neon", "blurple"].includes(theme.mode) ? "#efe7dc" : "#1d1813"} /> : shellEl}

      {siteOn ? (
        <SiteMenu avatar={avatar} name={profile.display_name || profile.username} username={profile.username} viewerId={viewerId} isOwner={isOwner}
          likes={profile.likes_enabled} wallet={!!wallet} music={!!(theme.music.spotify || theme.music.audio)} onPanel={openPanel} />
      ) : <>
      <Link href="/" className="nv-brand">dc<b>you</b></Link>

      <nav className="nv-account" aria-label="Conta">
        {viewerId ? (
          <>
            <Link href="/feed">Feed</Link>
            {!isOwner && <Link href="/me">Meu perfil</Link>}
            {isOwner && <Link href="/settings">Configurações</Link>}
            <SignOutButton mode="trocar" label="Trocar conta" />
            <SignOutButton />
          </>
        ) : (
          <>
            <Link href={`/login?next=${encodeURIComponent(`/@${profile.username}`)}`}>Entrar</Link>
            <Link href="/" className="nv-make-own">✦ Faça o seu</Link>
          </>
        )}
      </nav>

      </>}

      {panel && (
        <div className="nv-site-panel" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          {panel === "perfil" || panel === "mural" || panel === "estante" ? (
            <div className="nv-site-sheet">
              <button className="nv-site-close" onClick={() => setPanel(null)} aria-label="Fechar">✕</button>
              {shellEl}
            </div>
          ) : (
            <div className="nv-site-mini">
              <button className="nv-site-close" onClick={() => setPanel(null)} aria-label="Fechar">✕</button>
              <img className="nv-site-av" src={avatar} alt="" referrerPolicy="no-referrer" />
              <b className="nv-site-nome">{profile.display_name || profile.username}</b>
              {panel === "musica" ? <Player theme={theme} /> : (
                <div className="nv-likes-row">
                  {followEl}
                  {likeEl}
                  {wallet && <WalletButton wallet={wallet} name={profile.display_name || profile.username} />}
                </div>
              )}
              <button className="nv-site-btn" onClick={() => openPanel("perfil")}>Ver perfil completo, mural e estante</button>
            </div>
          )}
        </div>
      )}

      {!viewerId && !siteOn && (
        <Link href="/" className="nv-cta" aria-label="Criar o seu perfil no dcyou">
          <span className="nv-cta-spark" aria-hidden>✦</span>
          <span>Curtiu? <b>Faça o seu</b> — é grátis</span>
          <span className="nv-cta-arrow" aria-hidden>→</span>
        </Link>
      )}

      {isOwner && (
        <div className="nv-fab">
          <button onClick={() => { setAsVisitor((v) => !v); setDrawer(false); }}>
            {asVisitor ? "Sair da visão de visitante" : "Ver como visitante"}
          </button>
          {!asVisitor && <button className="solid" onClick={() => setDrawer((d) => !d)}>Personalizar</button>}
        </div>
      )}
      {isOwner && !asVisitor && <Assistant profileId={profile.id} flush={saveNow}
        takeSiteErrors={() => { const e = siteErrors.current; siteErrors.current = []; return e; }}
        onChanged={() => { setTab("estante"); router.refresh(); }}
        onTheme={(t) => { synced.current = t; updateTheme(t); }}
        onProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
        onGo={(pl) => {
          if (pl.kind === "secao") { setDrawer(true); setFocus({ id: pl.id, n: Date.now() }); }
          else if (pl.kind === "campo") { setDrawer(true); setFocus({ id: pl.section, field: pl.id, n: Date.now() }); }
          else if (pl.kind === "acao" && pl.action === "visitante") { setDrawer(false); setAsVisitor(true); }
          else if (pl.kind === "aba") { setDrawer(false); setTab(pl.tab); document.querySelector(".nv-tabs")?.scrollIntoView({ behavior: "smooth", block: "center" }); }
        }} />}
      {isOwner && !asVisitor && (
        <Editor
          open={drawer}
          onClose={() => { setDrawer(false); if (save === "saving") saveNow(); }}
          theme={theme}
          updateTheme={updateTheme}
          profile={profile}
          saveProfile={saveProfile}
          saveNow={saveNow}
          save={save}
          undo={undo}
          reset={resetTheme}
          notify={notify}
          focus={focus}
        />
      )}
      {toast && <div className="nv-toast" role="status">{toast}</div>}
    </div>
  );
}

/* ---------- partes do cartão ---------- */

function Links({ theme }: { theme: Theme }) {
  const items = theme.links.map((l) => ({ ...l, href: safeLink(l.url), net: NETWORKS[l.type] ?? NETWORKS.site })).filter((l) => l.href);
  if (!items.length) return null;
  return (
    <nav className="nv-links" aria-label="Redes">
      {items.map((l, i) => (
        <a key={i} className="nv-link" href={l.href!} target="_blank" rel="noopener noreferrer" title={l.net.label} aria-label={l.net.label}>
          <span className="nv-ico" style={{ "--icon": `url("${l.net.icon}")` } as React.CSSProperties} />
        </a>
      ))}
    </nav>
  );
}

function Player({ theme }: { theme: Theme }) {
  const { music } = theme;
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const embed = spotifyEmbed(music.spotify);

  useEffect(() => {
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    window.addEventListener("nv-audio-play", onPlay);
    window.addEventListener("nv-audio-pause", onPause);
    return () => { window.removeEventListener("nv-audio-play", onPlay); window.removeEventListener("nv-audio-pause", onPause); };
  }, []);

  if (embed && !music.audio) {
    return <div className="nv-player"><iframe className="nv-spotify" src={embed} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="Spotify" /></div>;
  }
  if (!music.audio && !music.title) return null;

  const toggle = () => {
    const a = getAudio(music.audio, theme.musicVolume);
    if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
    audio.current = a;
  };
  return (
    <div className="nv-player">
      <div className={`nv-track${playing ? " playing" : ""}`}>
        <div className="nv-vinyl" />
        <div className="nv-track-meta"><b>{music.title || "Música do perfil"}</b><small>{music.artist}</small></div>
        {music.audio && (
          <button className="nv-play" onClick={toggle} aria-label={playing ? "pausar" : "tocar"}>
            {playing ? "❚❚" : "▶"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Um único <audio> compartilhado entre o portal e o player. */
let sharedAudio: HTMLAudioElement | null = null;
function getAudio(src: string, volume = 45) {
  if (!src) return null;
  if (!sharedAudio || sharedAudio.src !== src) {
    sharedAudio?.pause();
    sharedAudio = new Audio(src);
    sharedAudio.loop = true;
    sharedAudio.addEventListener("play", () => window.dispatchEvent(new Event("nv-audio-play")));
    sharedAudio.addEventListener("pause", () => window.dispatchEvent(new Event("nv-audio-pause")));
  }
  sharedAudio.volume = Math.min(1, Math.max(0, volume / 100));
  return sharedAudio;
}

/* ---------- efeitos ---------- */

function Gate({ name, status, text, audio, volume }: { name: string; status: string; text: string; audio: string; volume: number }) {
  const [gone, setGone] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { if (sessionStorage.getItem("nv-gate:" + name)) setGone(true); } catch {}
    setReady(true);
  }, [name]);
  const enter = () => {
    if (!ready) return;
    setGone(true);
    try { sessionStorage.setItem("nv-gate:" + name, "1"); } catch {}
    getAudio(audio, volume)?.play().catch(() => {});
  };
  return (
    <button className={`nv-gate${gone ? " gone" : ""}${ready ? " ready" : ""}`} onClick={enter} aria-label="Entrar no perfil" aria-busy={!ready}>
      <div style={{ textAlign: "center" }}>
        <span>{status || "🌙"}</span>
        <b>{name}</b>
        <i>{ready ? text || "toque para entrar" : "carregando…"}</i>
      </div>
    </button>
  );
}

function Storm() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const strike = () => {
      const el = ref.current;
      if (el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
      t = setTimeout(strike, 7000 + Math.random() * 12000);
    };
    t = setTimeout(strike, 2500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="nv-storm" ref={ref} aria-hidden>
      <div className="nv-smoke">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
      <span className="nv-bolt" />
    </div>
  );
}

/* ---------- partículas: cinzas, neve, estrelas, chuva, pétalas ---------- */

const ASH: Record<string, string> = { pergaminho: "120,95,70", abismo: "233,150,70", cinza: "90,96,104", sangue: "200,60,60", neon: "255,90,220", minimal: "40,40,40", editorial: "120,90,60", blurple: "140,150,255" };
function rgbOf(hex: string) { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; }

function Particles({ kind, mode, accent }: { kind: ParticleKind; mode: string; accent: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dark = ["abismo", "sangue", "neon", "blurple"].includes(mode);
    const color = kind === "ash" ? ASH[mode] ?? ASH.pergaminho
      : kind === "snow" ? (dark ? "235,240,255" : "255,255,255")
      : kind === "stars" ? (dark ? "255,250,235" : "120,110,100")
      : kind === "rain" ? (dark ? "170,190,220" : "90,110,140")
      : rgbOf(accent);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let W = 0, H = 0, raf = 0, t = 0;
    type P = { x: number; y: number; r: number; v: number; s: number; a: number; rot: number };
    let parts: P[] = [];
    const density = kind === "rain" ? 9000 : kind === "stars" ? 9000 : kind === "snow" ? 14000 : 22000;
    const make = (fresh = false): P => ({
      x: Math.random() * W,
      y: fresh ? Math.random() * H : kind === "ash" ? H + 10 : -10,
      r: kind === "snow" ? Math.random() * 2.4 + 0.8 : kind === "petals" ? Math.random() * 4 + 3 : Math.random() * 1.6 + 0.4,
      v: kind === "rain" ? Math.random() * 6 + 9 : kind === "snow" ? Math.random() * 0.6 + 0.3 : kind === "petals" ? Math.random() * 0.7 + 0.4 : Math.random() * 0.35 + 0.12,
      s: Math.random() * 7, a: Math.random() * 0.5 + 0.25, rot: Math.random() * 7,
    });
    const size = () => {
      W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = Array.from({ length: Math.round((W * H) / density) }, () => make(true));
    };
    const tick = () => {
      t += 1;
      if (!document.hidden) {
        ctx.clearRect(0, 0, W, H);
        for (const p of parts) {
          if (kind === "stars") {
            const a = p.a * (0.5 + 0.5 * Math.sin(t * 0.03 + p.s));
            ctx.fillStyle = `rgba(${color},${a})`;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
            continue;
          }
          if (kind === "ash") { p.y -= p.v; p.s += 0.012; p.x += Math.sin(p.s) * 0.25; if (p.y < -10) Object.assign(p, make()); }
          else { p.y += p.v; p.s += 0.015; p.x += kind === "rain" ? -1 : Math.sin(p.s) * (kind === "petals" ? 0.9 : 0.4); p.rot += 0.02; if (p.y > H + 10) Object.assign(p, make()); }
          if (kind === "rain") {
            ctx.strokeStyle = `rgba(${color},${p.a * 0.6})`; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 1.5, p.y - 14); ctx.stroke();
          } else if (kind === "petals") {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = `rgba(${color},${p.a})`;
            ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 7); ctx.fill(); ctx.restore();
          } else {
            const fade = kind === "ash" ? Math.min(1, (p.y / H) * 1.4) : 1;
            ctx.fillStyle = `rgba(${color},${p.a * fade})`;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    size(); tick();
    addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, [kind, mode, accent]);
  return <canvas ref={ref} className="nv-ash" aria-hidden />;
}

/* ---------- cursor: ponteiro próprio + rastro ---------- */

function CursorTrail({ kind, pointer, color }: { kind: CursorFx; pointer: PointerStyle; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted || !ref.current) return;
    // celular/tablet: sem cursor, então nada a desenhar
    if (matchMedia("(pointer: coarse)").matches) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const rgb = rgbOf(color);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const root = document.querySelector(".nv") as HTMLElement | null;
    if (pointer !== "normal") root?.classList.add("nv-hide-cursor");

    type Dot = { x: number; y: number; vx: number; vy: number; life: number; r: number };
    let dots: Dot[] = [];
    const path: { x: number; y: number; t: number }[] = [];
    let raf = 0, mx = -100, my = -100, sx = -100, sy = -100, down = false, overText = false;

    let W = 0, H = 0;
    const size = () => { W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const move = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY;
      if (sx < 0) { sx = mx; sy = my; }
      // pontos intermediários do mouse (movimento rápido não "pula")
      const pts = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
      for (const p of pts) path.push({ x: p.clientX, y: p.clientY, t: performance.now() });
      const el = e.target as HTMLElement;
      overText = !!el.closest?.("input, textarea, select, [contenteditable]");
      if (reduced) return;
      path.push({ x: mx, y: my, t: performance.now() });
      if (kind === "sparkle") for (let i = 0; i < 2; i++) dots.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 1.1, vy: (Math.random() - 0.5) * 1.1, life: 1, r: Math.random() * 2 + 1.2 });
      if (kind === "hearts" && Math.random() < 0.35) dots.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 0.8, vy: -0.6 - Math.random() * 0.6, life: 1, r: 9 + Math.random() * 6 });
    };
    const press = () => { down = true; };
    const release = () => { down = false; };
    const leave = () => { mx = my = -100; };

    // contorno escuro/claro para o rastro aparecer em qualquer fundo
    const [cr, cg, cb] = rgb.split(",").map(Number);
    const dark = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255 < 0.45;
    const halo = (a: number) => (dark ? `rgba(255,255,255,${0.55 * a})` : `rgba(0,0,0,${0.35 * a})`);

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      const now = performance.now();
      while (path.length && now - path[0].t > 140) path.shift();

      if (kind === "glow" && mx > 0) {
        const g = ctx.createRadialGradient(mx, my, 0, mx, my, 130);
        g.addColorStop(0, `rgba(${rgb},.28)`); g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g; ctx.fillRect(mx - 130, my - 130, 260, 260);
      }
      if (kind === "comet" && path.length > 1) {
        for (let i = 1; i < path.length; i++) {
          const a = i / path.length;
          ctx.lineCap = "round";
          ctx.strokeStyle = halo(a); ctx.lineWidth = 3 + a * 5;
          ctx.beginPath(); ctx.moveTo(path[i - 1].x, path[i - 1].y); ctx.lineTo(path[i].x, path[i].y); ctx.stroke();
          ctx.strokeStyle = `rgba(${rgb},${a})`; ctx.lineWidth = 1 + a * 5;
          ctx.beginPath(); ctx.moveTo(path[i - 1].x, path[i - 1].y); ctx.lineTo(path[i].x, path[i].y); ctx.stroke();
        }
      }
      dots = dots.filter((d) => (d.life -= kind === "hearts" ? 0.018 : 0.028) > 0);
      for (const d of dots) {
        d.x += d.vx; d.y += d.vy;
        if (kind === "hearts") {
          ctx.font = `${d.r}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = `rgba(${rgb},${d.life})`; ctx.fillText("♥", d.x, d.y);
        } else {
          ctx.fillStyle = halo(d.life); ctx.beginPath(); ctx.arc(d.x, d.y, d.r * d.life + 1, 0, 7); ctx.fill();
          ctx.fillStyle = `rgba(${rgb},${d.life})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * d.life, 0, 7); ctx.fill();
        }
      }

      // ponteiro próprio (segue com leve suavização; some sobre campos de texto)
      if (pointer !== "normal" && mx > 0 && !overText) {
        sx += (mx - sx) * 0.85; sy += (my - sy) * 0.85;
        const s = down ? 0.8 : 1;
        ctx.lineWidth = 2;
        if (pointer === "dot") {
          ctx.fillStyle = halo(1); ctx.beginPath(); ctx.arc(mx, my, 6 * s, 0, 7); ctx.fill();
          ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath(); ctx.arc(mx, my, 4.5 * s, 0, 7); ctx.fill();
        } else if (pointer === "ring") {
          ctx.strokeStyle = halo(1); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(sx, sy, 16 * s, 0, 7); ctx.stroke();
          ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(sx, sy, 16 * s, 0, 7); ctx.stroke();
          ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, 7); ctx.fill();
        } else {
          const L = 10 * s;
          for (const [w, st] of [[3.5, halo(1)], [1.6, `rgb(${rgb})`]] as const) {
            ctx.strokeStyle = st; ctx.lineWidth = w; ctx.beginPath();
            ctx.moveTo(mx - L, my); ctx.lineTo(mx - 3, my); ctx.moveTo(mx + 3, my); ctx.lineTo(mx + L, my);
            ctx.moveTo(mx, my - L); ctx.lineTo(mx, my - 3); ctx.moveTo(mx, my + 3); ctx.lineTo(mx, my + L); ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    size(); tick();
    addEventListener("resize", size);
    addEventListener("pointermove", move);
    addEventListener("pointerdown", press);
    addEventListener("pointerup", release);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      root?.classList.remove("nv-hide-cursor");
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", press);
      removeEventListener("pointerup", release);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [kind, pointer, color, mounted]);
  return mounted ? createPortal(<canvas ref={ref} className="nv-cursor" aria-hidden />, document.body) : null;
}

/** HTML da página livre. memo: o React nunca reescreve esse HTML (senão as peças encaixadas somem). */
const PageHtml = memo(
  forwardRef<HTMLDivElement, { html: string }>(function PageHtml({ html }, ref) {
    return <div ref={ref} className="nv-page" dangerouslySetInnerHTML={{ __html: html }} />;
  }),
  (a, b) => a.html === b.html,
);

/** Página livre: HTML (já limpo) + peças vivas encaixadas nos <div data-dc="…">. */
function PageView({ html, widgets, apps, accent, ink }: { html: string; widgets: Record<string, React.ReactNode>; apps: AppItem[]; accent: string; ink: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<{ el: Element; name: string; app: string; key: string }[]>([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const scan = () => setSlots(Array.from(el.querySelectorAll("[data-dc]")).map((n, i) => ({ el: n, name: n.getAttribute("data-dc") ?? "", app: n.getAttribute("data-app") ?? "", key: `${html.length}-${i}` })));
    scan();
    // se algo trocar o HTML por baixo, encaixa de novo
    const mo = new MutationObserver((list) => { if (list.some((m) => Array.from(m.removedNodes).some((r) => r instanceof Element && (r.matches("[data-dc]") || r.querySelector("[data-dc]"))))) scan(); });
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [html]);
  return (
    <>
      <PageHtml ref={ref} html={html} />
      {slots.map((s) => {
        if (!s.el.isConnected) return null;
        if (s.name === "app") {
          const app = apps.find((a) => a.id === s.app);
          const min = Number(s.el.getAttribute("data-altura")) || undefined;
          return app ? createPortal(<AppFrame app={app} accent={accent} ink={ink} minHeight={min} />, s.el, s.key) : null;
        }
        return widgets[s.name] ? createPortal(<>{widgets[s.name]}</>, s.el, s.key) : null;
      })}
    </>
  );
}

/** Menu do dcyou por cima do site próprio (social + conta), no canto de baixo. */
function SiteMenu({ avatar, name, username, viewerId, isOwner, likes, wallet, music, onPanel }: {
  avatar: string; name: string; username: string; viewerId: string | null; isOwner: boolean; likes: boolean; wallet: boolean; music: boolean; onPanel: (p: SitePanel) => void;
}) {
  const [open, setOpen] = useState(false);
  const go = (p: SitePanel) => { setOpen(false); onPanel(p); };
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);
  return (
    <div className="nv-site-menu">
      {open && (
        <div className="nv-site-menu-pop" role="menu">
          <p className="nv-site-menu-quem"><img src={avatar} alt="" referrerPolicy="no-referrer" /><span><b>{name}</b><small>@{username}</small></span></p>
          <button onClick={() => go("perfil")}>👤 Perfil, mural e estante</button>
          <button onClick={() => go("seguir")}>➕ Seguir</button>
          {likes && <button onClick={() => go("curtir")}>♥ Curtir</button>}
          {wallet && <button onClick={() => go("carteira")}>💸 Apoiar</button>}
          {music && <button onClick={() => go("musica")}>🎵 Ouvir a música</button>}
          <hr />
          {viewerId ? (
            <>
              <Link href="/feed">Feed</Link>
              {!isOwner && <Link href="/me">Meu perfil</Link>}
              {isOwner && <Link href="/settings">Configurações</Link>}
              <SignOutButton mode="trocar" label="Trocar conta" />
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href={`/login?next=${encodeURIComponent(`/@${username}`)}`}>Entrar</Link>
              <Link href="/">✦ Faça o seu perfil — é grátis</Link>
            </>
          )}
        </div>
      )}
      <button className="nv-site-menu-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu do dcyou">
        <img src={avatar} alt="" referrerPolicy="no-referrer" />
        <span>dc<b>you</b></span>
      </button>
    </div>
  );
}
