import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/env";
import { safeAvatar } from "@/lib/avatar";
import { safeMediaUrl } from "@/lib/theme";
import s from "./explore.module.css";

export const metadata = { title: "Explorar" };

const PER_PAGE = 24;
const STEAM = (id: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${encodeURIComponent(id)}/library_600x900.jpg`;

type Row = {
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  created_at: string;
  visit_count: number;
  profile_layouts: { theme: { accent?: string; status?: string; hide?: { visits?: boolean } } | null } | null;
  games: { count: number }[];
  books: { count: number }[];
  posts: { count: number }[];
  covers: { source: string; external_id: string; cover: string | null }[];
};

type Search = { q?: string; ordem?: string; p?: string; srv?: string };
type Guild = { id: string; name: string; icon: string | null; members: number };

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const accentOf = (r: Row) => {
  const a = r.profile_layouts?.theme?.accent;
  return a && /^#[0-9a-f]{6}$/i.test(a) ? a : "#b8863b";
};

function since(iso: string) {
  const d = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5));
  if (d < 1) return "entrou hoje";
  if (d < 2) return "entrou ontem";
  if (d < 30) return `entrou há ${d} dias`;
  const m = Math.round(d / 30);
  return `entrou há ${m} ${m === 1 ? "mês" : "meses"}`;
}

export default async function Explore({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  // tira os caracteres que têm significado no filtro do PostgREST
  const q = (sp.q ?? "").replace(/[,()%*\\"']/g, " ").replace(/^@/, "").trim().slice(0, 40);
  const ordem = sp.ordem === "descobrir" ? "descobrir" : "novos";
  const page = Math.max(1, Math.min(20, parseInt(sp.p ?? "1", 10) || 1));
  const srv = /^[0-9]{5,25}$/.test(sp.srv ?? "") ? sp.srv! : "";
  let guilds: Guild[] = [];
  let activeGuild: Guild | null = null;

  let rows: Row[] = [];
  let total = 0;
  let me: { username: string; avatar_url: string | null; display_name: string } | null = null;

  if (isConfigured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from("profiles").select("username, avatar_url, display_name").eq("id", user.id).maybeSingle();
      me = data;
    }

    let query = supabase
      .from("profiles")
      .select(
        "username, display_name, bio, avatar_url, created_at, visit_count, profile_layouts(theme), games(count), books(count), posts!posts_author_id_fkey(count), covers:games(source, external_id, cover)",
        { count: "exact" },
      )
      .eq("is_public", true)
      .order("favorite", { referencedTable: "covers", ascending: false })
      .order("playtime_min", { referencedTable: "covers", ascending: false })
      .limit(3, { referencedTable: "covers" })
      .order("created_at", { ascending: false });
    if (q) {
      const like = `*${q.replace(/\s+/g, "*")}*`;
      query = query.or(`username.ilike.${like},display_name.ilike.${like}`);
    }

    // servidores do Discord (só de quem escolheu mostrar)
    const { data: gl } = await supabase.rpc("public_guilds", { p_limit: 30 });
    guilds = (gl ?? []) as Guild[];
    if (srv) {
      activeGuild = guilds.find((g) => g.id === srv) ?? null;
      const { data: members } = await supabase.from("profile_guilds").select("profile_id").eq("guild_id", srv).eq("visible", true).limit(1000);
      const ids = (members ?? []).map((m) => m.profile_id as string);
      query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    }

    if (ordem === "descobrir") {
      const { data, count, error } = await query.limit(240);
      if (error) console.error("explore", error);
      rows = shuffle((data ?? []) as unknown as Row[]).slice(0, PER_PAGE * page);
      total = count ?? rows.length;
    } else {
      const { data, count, error } = await query.range(0, PER_PAGE * page - 1);
      if (error) console.error("explore", error);
      rows = (data ?? []) as unknown as Row[];
      total = count ?? rows.length;
    }
  }

  const link = (o: Partial<Search>) => {
    const next = { q, ordem, p: "1", srv, ...o };
    const p = new URLSearchParams();
    if (next.srv) p.set("srv", next.srv);
    if (next.q) p.set("q", next.q);
    if (next.ordem !== "novos") p.set("ordem", next.ordem);
    if (next.p !== "1") p.set("p", next.p);
    const str = p.toString();
    return `/explore${str ? `?${str}` : ""}`;
  };
  const hasMore = rows.length < total && page < 20;

  return (
    <main className={s.page}>
      <div className={s.glow} aria-hidden />
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}>
          {me && <Link href="/feed">Feed</Link>}
          {me ? (
            <Link href={`/@${me.username}`} className={s.mePill}>
              {safeAvatar(me.avatar_url) ? <img src={safeAvatar(me.avatar_url)!} alt="" referrerPolicy="no-referrer" /> : <span>{(me.display_name || me.username)[0]}</span>}
              meu perfil
            </Link>
          ) : (
            <>
              <Link href="/login?next=/explore">Entrar</Link>
              <Link href="/" className={s.cta}>Criar meu perfil</Link>
            </>
          )}
        </nav>
      </header>

      <section className={s.wrap}>
        <div className={s.hero}>
          <h1 className={s.title}>Explorar</h1>
          <p className={s.lede}>
            {q
              ? <><b>{total.toLocaleString("pt-BR")}</b> {total === 1 ? "perfil encontrado" : "perfis encontrados"}</>
              : <><b>{total.toLocaleString("pt-BR")}</b> {total === 1 ? "pessoa já montou" : "pessoas já montaram"} o seu cantinho no dcyou.</>}
          </p>
        </div>

        <div className={s.tools}>
          <form action="/explore" className={s.search} role="search">
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input name="q" defaultValue={q} placeholder="Buscar por nome ou @" aria-label="Buscar perfis" autoComplete="off" spellCheck={false} />
            {ordem !== "novos" && <input type="hidden" name="ordem" value={ordem} />}
            {q && <Link href={link({ q: "" })} className={s.clear} aria-label="Limpar busca">×</Link>}
          </form>
          <div className={s.tabs} role="tablist">
            <Link href={link({ ordem: "novos" })} role="tab" aria-selected={ordem === "novos"} className={ordem === "novos" ? s.on : ""}>Novos</Link>
            <Link href={link({ ordem: "descobrir" })} role="tab" aria-selected={ordem === "descobrir"} className={ordem === "descobrir" ? s.on : ""}>Descobrir</Link>
          </div>
        </div>

        {guilds.length > 0 && (
          <nav className={s.guilds} aria-label="Filtrar por servidor do Discord">
            <Link href={link({ srv: "" })} className={!srv ? s.gOn : ""}>Todos</Link>
            {guilds.map((g) => {
              const icon = g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64` : null;
              return (
                <Link key={g.id} href={link({ srv: g.id })} className={srv === g.id ? s.gOn : ""} title={g.name}>
                  {icon ? <img src={icon} alt="" loading="lazy" /> : <span className={s.gph}>{g.name[0]}</span>}
                  <span className={s.gname}>{g.name}</span>
                  <small>{g.members}</small>
                </Link>
              );
            })}
          </nav>
        )}
        {activeGuild && (
          <p className={s.gnote}>
            Gente do servidor <b>{activeGuild.name}</b> no dcyou · <Link href={`/feed?srv=${activeGuild.id}`}>ver os posts desse servidor →</Link>
          </p>
        )}

        {rows.length === 0 && (
          <div className={s.empty}>
            {q ? <>Nenhum perfil encontrado para <b>“{q}”</b>.</> : srv ? "Ninguém desse servidor escolheu aparecer ainda." : "Ainda não há perfis públicos."}
          </div>
        )}

        <ul className={s.grid}>
          {rows.map((r, i) => {
            const avatar = safeAvatar(r.avatar_url);
            const name = r.display_name || r.username;
            const games = r.games?.[0]?.count ?? 0;
            const books = r.books?.[0]?.count ?? 0;
            const posts = r.posts?.[0]?.count ?? 0;
            const status = r.profile_layouts?.theme?.status;
            const covers = (r.covers ?? []).map((c) => ({ key: c.external_id, src: safeMediaUrl(c.cover) ?? (c.source === "steam" && /^\d+$/.test(c.external_id) ? STEAM(c.external_id) : null) })).filter((c): c is { key: string; src: string } => !!c.src);
            return (
              <li key={r.username} className={s.card} style={{ "--a": accentOf(r), animationDelay: `${(i % PER_PAGE) * 30}ms` } as React.CSSProperties}>
                <Link href={`/@${r.username}`} className={s.cardLink}>
                  <div className={s.band} aria-hidden>
                    {covers.map((c) => <img key={c.key} src={c.src} alt="" loading="lazy" />)}
                  </div>
                  <div className={s.body}>
                    <div className={s.avatar}>
                      {avatar ? <img src={avatar} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span>{name[0]}</span>}
                    </div>
                    <b className={s.name}>{name}</b>
                    <div className={s.handle}>@{r.username}{status ? <> · <i>{status}</i></> : null}</div>
                    {r.bio && <p className={s.bio}>{r.bio}</p>}
                    <div className={s.stats}>
                      {games > 0 && <span><b>{games}</b> {games === 1 ? "jogo" : "jogos"}</span>}
                      {books > 0 && <span><b>{books}</b> {books === 1 ? "livro" : "livros"}</span>}
                      {posts > 0 && <span><b>{posts}</b> {posts === 1 ? "post" : "posts"}</span>}
                      {r.visit_count > 0 && !r.profile_layouts?.theme?.hide?.visits && <span><b>{Number(r.visit_count).toLocaleString("pt-BR")}</b> {r.visit_count === 1 ? "visita" : "visitas"}</span>}
                      <span className={s.since}>{since(r.created_at)}</span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        {hasMore && (
          <div className={s.more}>
            <Link href={link({ p: String(page + 1) })} scroll={false} className="btn">Ver mais perfis</Link>
          </div>
        )}
      </section>
    </main>
  );
}
