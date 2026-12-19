import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeAvatar } from "@/lib/avatar";
import { FeedView, type FeedPost, type StoryItem, type Suggestion } from "./FeedView";
import s from "./feed.module.css";

export const metadata = { title: "Feed" };

type Guild = { id: string; name: string; icon: string | null; members: number };
type Search = { aba?: string; srv?: string };

export default async function Feed({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const srv = /^[0-9]{5,25}$/.test(sp.srv ?? "") ? sp.srv! : "";
  // aba: "seguindo" (padrão), "todos" (feed universal) ou um servidor
  const aba = srv ? "servidor" : sp.aba === "todos" ? "todos" : "seguindo";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/feed");

  const [{ data: me }, { data: follows }, { data: gl }] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", user.id).single(),
    supabase.from("follows").select("following_id").eq("follower_id", user.id).limit(1000),
    supabase.rpc("public_guilds", { p_limit: 30 }),
  ]);
  const ids = (follows ?? []).map((f) => f.following_id as string);
  const guilds = (gl ?? []) as Guild[];
  const activeGuild = guilds.find((g) => g.id === srv) ?? null;

  // stories das últimas 24 h: os meus + de quem eu sigo
  const { data: st } = await supabase
    .from("stories")
    .select("id, image, caption, created_at, author:profiles!stories_author_id_fkey(id, username, display_name, avatar_url)")
    .in("author_id", [user.id, ...ids])
    .gt("created_at", new Date(Date.now() - 864e5).toISOString())
    .order("created_at", { ascending: true })
    .limit(400);
  const stories: StoryItem[] = ((st ?? []) as unknown as StoryItem[])
    .filter((x) => x.author)
    .map((x) => ({ ...x, author: { ...x.author, avatar_url: safeAvatar(x.author.avatar_url) } }));

  // de quem são os posts desta aba
  let authors: string[] | null = null; // null = todo mundo
  if (aba === "seguindo") authors = [user.id, ...ids];
  if (aba === "servidor") {
    const { data: members } = await supabase.from("profile_guilds").select("profile_id").eq("guild_id", srv).eq("visible", true).limit(1000);
    authors = (members ?? []).map((m) => m.profile_id as string);
  }

  let posts: FeedPost[] = [];
  if (authors === null || authors.length) {
    let query = supabase
      .from("posts")
      .select("id, kind, body, media, like_count, comment_count, created_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, profile_layouts(theme))")
      .is("deleted_at", null)
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(80);
    if (authors) query = query.in("author_id", authors);
    const { data } = await query;
    type Row = Omit<FeedPost, "liked" | "hideLikes" | "hideComments"> & { author: FeedPost["author"] & { profile_layouts?: { theme?: { hide?: { postLikes?: boolean; comments?: boolean } } } | null } };
    const rows = (data ?? []) as unknown as Row[];
    let mine = new Set<string>();
    if (rows.length) {
      const { data: l } = await supabase.rpc("my_likes", { p_posts: rows.map((r) => r.id) });
      mine = new Set((l as string[] | null) ?? []);
    }
    posts = rows
      .filter((r) => r.author)
      .map(({ author: { profile_layouts, ...author }, ...r }) => {
        // respeita o que o autor escondeu (curtidas / comentários)
        const hide = profile_layouts?.theme?.hide ?? {};
        return {
          ...r, media: r.media ?? {}, liked: mine.has(r.id),
          hideLikes: hide.postLikes === true, hideComments: hide.comments === true,
          author: { ...author, avatar_url: safeAvatar(author.avatar_url) },
        };
      });
  }

  // sugestões: perfis com mais seguidores que eu ainda não sigo
  const { data: sug } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, follower_count")
    .eq("is_public", true)
    .neq("id", user.id)
    .order("follower_count", { ascending: false })
    .limit(30);
  const suggestions: Suggestion[] = (sug ?? [])
    .filter((p) => !ids.includes(p.id))
    .slice(0, 8)
    .map((p) => ({ ...p, avatar_url: safeAvatar(p.avatar_url), follower_count: Number(p.follower_count ?? 0) }));

  const lede = aba === "todos"
    ? "Tudo o que está sendo postado no dcyou agora."
    : aba === "servidor"
      ? <>Posts de quem está no servidor <b>{activeGuild?.name ?? "selecionado"}</b>.</>
      : ids.length === 1 ? "O que a pessoa que você segue anda postando." : ids.length ? `O que as ${ids.length} pessoas que você segue andam postando.` : "Siga pessoas para ver aqui o que elas postam no mural.";

  return (
    <main className={s.page}>
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}>
          <Link href="/explore">Explorar</Link>
          {me && <Link href={`/@${me.username}`}>Meu perfil</Link>}
        </nav>
      </header>
      <section className={s.wrap}>
        <h1 className={s.title}>Seu <em>feed.</em></h1>
        <p className={s.lede}>{lede}</p>
        <nav className={s.tabs} aria-label="Abas do feed">
          <Link href="/feed" className={aba === "seguindo" ? s.tabOn : ""}>Seguindo</Link>
          <Link href="/feed?aba=todos" className={aba === "todos" ? s.tabOn : ""}>Todos</Link>
          {guilds.slice(0, 12).map((g) => (
            <Link key={g.id} href={`/feed?srv=${g.id}`} className={srv === g.id ? s.tabOn : ""} title={`${g.name} · ${g.members}`}>
              {g.icon ? <img src={`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=32`} alt="" /> : null}
              <span>{g.name}</span>
            </Link>
          ))}
        </nav>
        <FeedView posts={posts} stories={stories} suggestions={suggestions} viewerId={user.id} followingCount={ids.length}
          mode={aba === "seguindo" ? "following" : "public"}
          me={me ? { id: user.id, username: me.username, display_name: me.display_name, avatar_url: safeAvatar(me.avatar_url) } : null} />
      </section>
    </main>
  );
}
