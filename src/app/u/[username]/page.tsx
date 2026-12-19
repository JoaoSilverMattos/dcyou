import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/env";
import { readTheme } from "@/lib/theme";
import { buildPageHtml, pageDataFrom } from "@/lib/pageHtml";
import { buildSiteData } from "@/lib/siteData";
import { NeverProfile } from "./NeverProfile";
import type { BookData, ConnectionData, GameData, MovieData, PostData, ProfileData } from "./types";
import { hasSteamKey } from "@/lib/steam";
import "./never.css";

type Params = { params: Promise<{ username: string }> };

async function getProfile(username: string) {
  if (!isConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, banner_url, is_public, created_at, visit_count, like_count, likes_enabled, follower_count, following_count")
    .eq("username", decodeURIComponent(username).replace(/^@/, "").toLowerCase())
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await getProfile((await params).username);
  if (!p) return { title: "Perfil não encontrado", robots: { index: false } };
  const title = p.display_name || p.username;
  return {
    title,
    description: p.bio || `@${p.username} no dcyou`,
    alternates: { canonical: `/@${p.username}` },
    openGraph: { title, description: p.bio, images: p.avatar_url ? [p.avatar_url] : [] },
    robots: { index: p.is_public, follow: p.is_public },
  };
}

export default async function Profile({ params }: Params) {
  const asked = (await params).username;
  const p = await getProfile(asked);
  if (!p) {
    // @ antigo? leva para o @ novo
    if (isConfigured) {
      const sb = await createClient();
      const old = decodeURIComponent(asked).replace(/^@/, "").toLowerCase();
      const { data: h } = await sb.from("username_history").select("profile_id").eq("old_username", old).maybeSingle();
      if (h) {
        const { data: cur } = await sb.from("profiles").select("username").eq("id", h.profile_id).maybeSingle();
        if (cur) permanentRedirect(`/@${cur.username}`);
      }
    }
    notFound();
  }

  const supabase = await createClient();
  const [{ data: { user } }, { data: layout }, { data: games }, { data: conns }, { data: extra }, { data: rows }, { data: books }, { data: movies }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profile_layouts").select("theme").eq("profile_id", p.id).maybeSingle(),
    supabase
      .from("games")
      .select("id, source, external_id, title, cover, status, favorite, rating, note, playtime_min, last_played")
      .eq("profile_id", p.id)
      .order("favorite", { ascending: false })
      .order("playtime_min", { ascending: false })
      .limit(500),
    supabase.from("profile_connections").select("type, external_id, name").eq("profile_id", p.id),
    supabase.from("profiles").select("discord_id").eq("id", p.id).maybeSingle(),
    supabase
      .from("posts")
      .select("id, kind, body, media, like_count, comment_count, comments_enabled, created_at, pinned")
      .eq("author_id", p.id)
      .is("deleted_at", null)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("books").select("id, source, external_id, title, author, cover, status, favorite, rating, note")
      .eq("profile_id", p.id).order("favorite", { ascending: false }).order("created_at", { ascending: false }).limit(500),
    supabase.from("movies").select("id, source, external_id, title, year, cover, status, favorite, rating, note, watched_at")
      .eq("profile_id", p.id).order("favorite", { ascending: false }).order("watched_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }).limit(1000),
  ]);

  // eu sigo este perfil?
  let followingProfile = false;
  if (user && user.id !== p.id) {
    const { data } = await supabase.from("follows").select("following_id").eq("follower_id", user.id).eq("following_id", p.id).maybeSingle();
    followingProfile = !!data;
  }

  // carteira (Pix) ativa do perfil
  const { data: walletRow } = await supabase.from("wallets").select("enabled, pix_key, link, holder_name, message, amounts").eq("profile_id", p.id).maybeSingle();
  const wallet = walletRow?.enabled ? { pix_key: walletRow.pix_key ?? "", link: walletRow.link ?? "", holder_name: walletRow.holder_name ?? "", message: walletRow.message ?? "", amounts: (walletRow.amounts ?? []) as number[] } : null;

  // eu curti este perfil? (só a minha curtida é visível para mim)
  let likedProfile = false;
  if (user && user.id !== p.id) {
    const { data } = await supabase.from("profile_likes").select("profile_id").eq("profile_id", p.id).eq("user_id", user.id).maybeSingle();
    likedProfile = !!data;
  }

  // só as MINHAS curtidas (nunca de outras pessoas)
  let mine = new Set<string>();
  if (user && rows?.length) {
    const { data } = await supabase.rpc("my_likes", { p_posts: rows.map((r) => r.id) });
    mine = new Set((data as string[] | null) ?? []);
  }

  const posts: PostData[] = (rows ?? []).map((r) => ({ ...r, media: r.media ?? {}, liked: mine.has(r.id) }) as PostData);
  const profile: ProfileData = {
    id: p.id, username: p.username, display_name: p.display_name, bio: p.bio,
    avatar_url: p.avatar_url, banner_url: p.banner_url, created_at: p.created_at,
    likes_enabled: p.likes_enabled ?? true, like_count: Number(p.like_count ?? 0),
    follower_count: Number(p.follower_count ?? 0), following_count: Number(p.following_count ?? 0),
  };

  const theme = readTheme(layout?.theme);
  // página livre: limpa o HTML aqui no servidor (nunca confia no que está salvo)
  const initialPageHtml = theme.page.html ? buildPageHtml(theme.page.html, pageDataFrom(profile, theme)) : "";
  // site próprio: dados públicos do perfil para o site (o dono recebe sempre, para poder ligar/editar)
  const isOwnerHere = !!user && user.id === p.id;
  const siteData = theme.site.on || isOwnerHere
    ? buildSiteData(profile, theme, posts, (games ?? []) as GameData[], (books ?? []) as BookData[], (movies ?? []) as MovieData[], Number(p.visit_count ?? 0), !!wallet)
    : null;

  return (
    <NeverProfile
      profile={profile}
      initialTheme={theme}
      initialPageHtml={initialPageHtml}
      siteData={siteData}
      initialPosts={posts}
      initialGames={(games ?? []) as GameData[]}
      initialBooks={(books ?? []) as BookData[]}
      initialMovies={(movies ?? []) as MovieData[]}
      connections={(conns ?? []) as ConnectionData[]}
      discordId={(extra?.discord_id as string | null) ?? null}
      steamImport={hasSteamKey()}
      viewerId={user?.id ?? null}
      isOwner={user?.id === p.id}
      visitCount={Number(p.visit_count ?? 0)}
      likedProfile={likedProfile}
      followingProfile={followingProfile}
      wallet={wallet}
    />
  );
}
