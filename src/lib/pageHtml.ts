import "server-only";
import sanitizeHtml from "sanitize-html";
import { DEFAULT_AVATAR, DEFAULT_BANNER, safeMediaUrl, sanitizeCss, type Theme } from "@/lib/theme";
import { safeAvatar } from "@/lib/avatar";

/**
 * "Página livre": HTML próprio do perfil. Sempre passa por aqui NO SERVIDOR antes de
 * aparecer para alguém. Sem JavaScript, sem formulários, sem iframes estranhos;
 * imagens só do nosso Storage / catálogos; links só http(s), mailto e âncoras.
 *
 * Peças vivas: <div data-dc="mural"></div> etc. (a tela encaixa o componente ali).
 * Dados: {{nome}} {{usuario}} {{bio}} {{foto}} {{capa}} {{seguidores}} {{curtidas}} {{tag}} {{frase}} {{status}}
 */

export const WIDGETS = ["perfil", "cartao", "mural", "estante", "jogos", "livros", "filmes", "seguir", "curtir", "visitas", "carteira", "links", "musica", "presenca", "foto", "nome", "app"] as const;
export type Widget = (typeof WIDGETS)[number];

export type PageData = {
  display_name: string; username: string; bio: string;
  avatar: string; banner: string;
  followers: number | null; likes: number | null; // null = escondido
  tag: string; quote: string; status: string;
};

const IMG_HOSTS = /^https:\/\/(is\d-ssl\.mzstatic\.com|upload\.wikimedia\.org|covers\.openlibrary\.org|cdn\.cloudflare\.steamstatic\.com|shared\.(akamai|cloudflare)\.steamstatic\.com|cdn\.discordapp\.com|lh3\.googleusercontent\.com|api\.dicebear\.com)\//;
// (SVG dentro de <img> não roda script; por isso data:image/svg+xml é aceito só em <img>)
const okImg = (u: string) => !!safeMediaUrl(u) || IMG_HOSTS.test(u) || /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i.test(u);
const okFrame = (u: string) => /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|www\.youtube\.com\/embed\/|open\.spotify\.com\/embed\/)[\w\-/?=&.%]+$/.test(u);
const okLink = (u: string) => /^(https?:\/\/|mailto:|#)/i.test(u) || /^\/@?[\w.-]+$/.test(u);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Limpa uma propriedade style="" (mesmas regras do CSS próprio, sem chaves). */
function cleanStyle(style: string) {
  const css = sanitizeCss(style.replace(/[{}]/g, ""));
  return css.replace(/position\s*:\s*fixed/gi, "position:absolute");
}

export function buildPageHtml(raw: string, d: PageData): string {
  const fill: Record<string, string> = {
    nome: d.display_name || d.username, usuario: d.username, bio: d.bio,
    foto: d.avatar, capa: d.banner,
    seguidores: d.followers === null ? "" : String(d.followers),
    curtidas: d.likes === null ? "" : String(d.likes),
    tag: d.tag, frase: d.quote, status: d.status,
  };
  const withData = raw.slice(0, 60000).replace(/\{\{\s*([a-z]+)\s*\}\}/gi, (m, k: string) => (k.toLowerCase() in fill ? esc(fill[k.toLowerCase()]) : m));

  return sanitizeHtml(withData, {
    allowedTags: [
      "div", "section", "header", "footer", "nav", "main", "article", "aside", "figure", "figcaption",
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "a", "img", "picture", "ul", "ol", "li", "dl", "dt", "dd",
      "blockquote", "q", "cite", "hr", "br", "strong", "em", "b", "i", "u", "s", "small", "mark", "sub", "sup", "code", "pre", "kbd",
      "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
      "details", "summary", "time", "abbr", "address", "video", "audio", "source", "iframe", "svg", "path", "circle", "rect", "line", "polyline", "polygon", "g", "ellipse", "button", "label",
    ],
    allowedAttributes: {
      "*": ["class", "id", "style", "title", "aria-label", "aria-hidden", "role", "data-dc", "data-app", "data-altura", "data-text", "lang", "dir", "hidden"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      video: ["src", "poster", "controls", "autoplay", "muted", "loop", "playsinline", "width", "height"],
      audio: ["src", "controls", "loop"],
      source: ["src", "type"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "loading"],
      td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"], col: ["span"],
      time: ["datetime"], details: ["open"],
      svg: ["viewbox", "width", "height", "fill", "stroke", "stroke-width", "xmlns"],
      path: ["d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin"],
      circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width"],
      ellipse: ["cx", "cy", "rx", "ry", "fill", "stroke"],
      rect: ["x", "y", "width", "height", "rx", "ry", "fill", "stroke"],
      line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width"],
      polyline: ["points", "fill", "stroke", "stroke-width"], polygon: ["points", "fill", "stroke", "stroke-width"],
      g: ["fill", "stroke", "transform"],
      button: ["type"], label: [],
    },
    allowedSchemes: ["http", "https", "mailto", "data"],
    allowedSchemesByTag: { img: ["https", "data"], a: ["http", "https", "mailto"] },
    allowProtocolRelative: false,
    allowedIframeHostnames: ["www.youtube-nocookie.com", "www.youtube.com", "open.spotify.com"],
    disallowedTagsMode: "discard",
    exclusiveFilter: (frame) =>
      (frame.tag === "img" && !okImg(frame.attribs.src ?? "")) ||
      ((frame.tag === "video" || frame.tag === "audio" || frame.tag === "source") && !!frame.attribs.src && !safeMediaUrl(frame.attribs.src)) ||
      (frame.tag === "iframe" && !okFrame(frame.attribs.src ?? "")),
    transformTags: {
      "*": (tagName, attribs) => {
        const a = { ...attribs };
        if (a.style) { const s = cleanStyle(a.style); if (s) a.style = s; else delete a.style; }
        if (a["data-dc"] && !(WIDGETS as readonly string[]).includes(a["data-dc"])) delete a["data-dc"];
        if (a.id) a.id = a.id.replace(/[^\w-]/g, "").slice(0, 60);
        if (tagName === "a") {
          if (!a.href || !okLink(a.href)) delete a.href;
          if (a.href && /^https?:/i.test(a.href)) { a.target = "_blank"; a.rel = "noopener noreferrer nofollow ugc"; } else { delete a.target; delete a.rel; }
        }
        if (tagName === "button") a.type = "button";
        if (tagName === "video" && a.autoplay !== undefined) a.muted = "";
        return { tagName, attribs: a };
      },
    },
  });
}

type ProfileLike = { display_name: string | null; username: string; bio: string | null; avatar_url: string | null; banner_url: string | null; follower_count?: number | null; like_count?: number | null };

/** Dados do perfil para os {{marcadores}} (respeita os números escondidos). */
export function pageDataFrom(p: ProfileLike, t: Theme): PageData {
  return {
    display_name: p.display_name ?? "", username: p.username, bio: p.bio ?? "",
    avatar: safeAvatar(p.avatar_url) ?? DEFAULT_AVATAR,
    banner: safeMediaUrl(p.banner_url) ?? DEFAULT_BANNER,
    followers: t.hide.followers ? null : Number(p.follower_count ?? 0),
    likes: t.hide.likes ? null : Number(p.like_count ?? 0),
    tag: t.tag, quote: t.quote, status: t.status,
  };
}
