import { safeAvatar } from "@/lib/avatar";
import { DEFAULT_AVATAR, DEFAULT_BANNER, NETWORKS, safeLink, safeMediaUrl, type Theme } from "@/lib/theme";
import type { SiteData, SiteItem, SitePost } from "@/lib/site";

/**
 * Dados públicos do perfil para o Site próprio (window.DCYOU).
 * Só o que qualquer visitante já poderia ver; números escondidos viram null.
 */

type ProfileIn = {
  username: string; display_name: string | null; bio: string | null; avatar_url: string | null; banner_url: string | null; created_at: string;
  follower_count?: number | null; following_count?: number | null; like_count?: number | null;
};
type PostIn = { id: string; kind: string; body: string; media: { image?: string; title?: string; artist?: string } | null; like_count: number; comment_count: number; created_at: string; pinned: boolean };
type GameIn = { title: string; source: string; external_id: string; cover: string | null; status: string; favorite: boolean; rating: number | null; playtime_min: number };
type BookIn = { title: string; author: string; cover: string | null; status: string; favorite: boolean; rating: number | null };
type MovieIn = { title: string; year: number | null; cover: string | null; status: string; favorite: boolean; rating: number | null };

const STEAM = (id: string, file: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${encodeURIComponent(id)}/${file}`;
/** capas de catálogo (Apple, Wikipedia, Open Library) ou do nosso Storage */
const okCover = (u: string | null) => (u && (safeMediaUrl(u) || /^https:\/\/(is\d-ssl\.mzstatic\.com|upload\.wikimedia\.org|covers\.openlibrary\.org)\//.test(u)) ? u : null);
const LIMIT = 80;

export function buildSiteData(
  p: ProfileIn, t: Theme, posts: PostIn[], games: GameIn[], books: BookIn[], movies: MovieIn[], visitCount: number, hasWallet: boolean,
): SiteData {
  const links = t.links
    .map((l) => ({ l, href: safeLink(l.url), net: NETWORKS[l.type] ?? NETWORKS.site }))
    .filter((x) => x.href)
    .map(({ l, href, net }) => ({ tipo: l.type, rotulo: net.label, url: href!, icone: net.icon }));

  const sitePosts: SitePost[] = posts.slice(0, 30).map((x) => ({
    id: x.id,
    tipo: x.kind,
    texto: x.body ?? "",
    imagem: safeMediaUrl(x.media?.image) ?? null,
    musica: x.kind === "musica" ? { titulo: x.media?.title ?? "", artista: x.media?.artist ?? "" } : null,
    data: x.created_at,
    curtidas: t.hide.postLikes ? null : x.like_count,
    comentarios: t.hide.comments ? null : x.comment_count,
    fixado: !!x.pinned,
  }));

  const jogos: SiteItem[] = games.slice(0, LIMIT).map((g) => {
    const steam = g.source === "steam" && /^\d+$/.test(g.external_id) ? [STEAM(g.external_id, "library_600x900.jpg"), STEAM(g.external_id, "header.jpg")] : [];
    const own = safeMediaUrl(g.cover);
    return { titulo: g.title, capas: own ? [own, ...steam] : steam, status: g.status, nota: g.rating, favorito: g.favorite, horas: g.playtime_min >= 60 ? Math.round(g.playtime_min / 60) : 0 };
  });
  const livros: SiteItem[] = books.slice(0, LIMIT).map((b) => ({ titulo: b.title, capas: [okCover(b.cover)].filter(Boolean) as string[], status: b.status, nota: b.rating, favorito: b.favorite, autor: b.author }));
  const filmes: SiteItem[] = movies.slice(0, LIMIT).map((m) => ({ titulo: m.title, capas: [okCover(m.cover)].filter(Boolean) as string[], status: m.status, nota: m.rating, favorito: m.favorite, ano: m.year }));

  return {
    perfil: {
      nome: p.display_name || p.username,
      usuario: p.username,
      bio: p.bio ?? "",
      foto: safeAvatar(p.avatar_url) ?? DEFAULT_AVATAR,
      capa: safeMediaUrl(p.banner_url) ?? DEFAULT_BANNER,
      tag: t.tag, frase: t.quote, status: t.status, cor: t.accent,
      seguidores: t.hide.followers ? null : Number(p.follower_count ?? 0),
      seguindo: Number(p.following_count ?? 0),
      curtidas: t.hide.likes ? null : Number(p.like_count ?? 0),
      visitas: t.hide.visits ? null : visitCount,
      membro_desde: new Date(p.created_at).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
      url: `https://dcyou.com.br/@${p.username}`,
      links,
      musica: t.music.title || t.music.spotify || t.music.audio ? { titulo: t.music.title, artista: t.music.artist } : null,
      carteira: hasWallet,
    },
    posts: sitePosts,
    estante: { jogos, livros, filmes },
    totais: {
      jogos: games.length, livros: books.length, filmes: movies.length,
      zerados: games.filter((g) => g.status === "zerado").length,
      horas: Math.round(games.reduce((s, g) => s + (g.playtime_min || 0), 0) / 60),
    },
  };
}
