import { EMPTY_SITE, readSite, type SiteFiles } from "@/lib/site";
/* Tema do perfil — salvo em profile_layouts.theme (jsonb). */

export type ThemeMode = "pergaminho" | "abismo" | "cinza" | "sangue" | "neon" | "minimal" | "editorial" | "blurple";
export type NameFont = "gothic" | "roman" | "serif" | "modern" | "script" | "mono" | "pixel";
export type BodyFont = "sans" | "serif" | "mono";
export type NameFx = "gradient" | "plain" | "glow" | "shimmer" | "neon" | "aurora" | "fire" | "chrome" | "glitch";
export type AvatarShape = "circle" | "rounded" | "square";
export type Particles = "ash" | "snow" | "stars" | "rain" | "petals" | "none";
export type CursorFx = "none" | "sparkle" | "glow" | "comet" | "hearts";
export type PointerStyle = "normal" | "dot" | "ring" | "cross";
export type Tab = "mural" | "estante";
export type Layout = "split" | "split-right" | "center";
export type BlockId = "badges" | "presence" | "bio" | "links" | "music" | "quote" | "since";
export type Block = { id: BlockId; on: boolean };
export type LinkItem = { type: string; url: string };
export type Music = { title: string; artist: string; spotify: string; audio: string };
export type Custom = { on: boolean; bg: string; card: string; text: string };
/** Números que o dono esconde de quem visita (ele continua vendo). */
export type HideCounts = { followers: boolean; likes: boolean; visits: boolean; postLikes: boolean; comments: boolean };
export const NO_HIDE: HideCounts = { followers: false, likes: false, visits: false, postLikes: false, comments: false };

export type Theme = {
  mode: ThemeMode;
  accent: string;
  custom: Custom;
  nameFont: NameFont;
  bodyFont: BodyFont;
  nameFx: NameFx;
  nameSize: number; // 26–72
  avatarShape: AvatarShape;
  layout: Layout;
  radius: number; // 0–36
  glass: number; // 40–100 (% de opacidade do cartão)
  blur: number; // 0–20 px
  storm: boolean;
  particles: Particles;
  cursor: CursorFx;
  pointer: PointerStyle;
  cursorColor: string; // "" = cor de destaque
  bgOpacity: number; // 0–100
  defaultTab: Tab;
  gateText: string;
  badges: string[];
  musicVolume: number; // 0–100
  grain: boolean;
  gate: boolean;
  showBanner: boolean;
  bannerHeight: number; // 90–280
  blocks: Block[];
  status: string;
  tag: string;
  quote: string;
  background: string;
  links: LinkItem[];
  music: Music;
  hide: HideCounts;
  css: string; // CSS próprio do perfil (limpo por sanitizeCss e preso dentro de .nv)
  page: { on: boolean; html: string }; // página livre: HTML próprio (limpo no servidor antes de aparecer)
  fonts: { name: string; body: string; extra: string[] }; // fontes do Google Fonts ("" = usa as do tema)
  apps: AppItem[]; // mini-apps com JavaScript, rodando isolados (iframe sandbox)
  site: SiteFiles; // site próprio (HTML + CSS + JS) no lugar do perfil, isolado num iframe
};
export type AppItem = { id: string; title: string; html: string };

export const DEFAULT_BLOCKS: Block[] = [
  { id: "badges", on: true },
  { id: "presence", on: true },
  { id: "bio", on: true },
  { id: "links", on: true },
  { id: "music", on: true },
  { id: "quote", on: true },
  { id: "since", on: true },
];

export const DEFAULT_THEME: Theme = {
  mode: "pergaminho",
  accent: "#b8863b",
  custom: { on: false, bg: "#e9dfd2", card: "#f4ede4", text: "#2a221b" },
  nameFont: "gothic",
  bodyFont: "sans",
  nameFx: "gradient",
  nameSize: 46,
  avatarShape: "circle",
  layout: "split",
  radius: 22,
  glass: 78,
  blur: 6,
  storm: true,
  particles: "ash",
  cursor: "none",
  pointer: "normal",
  cursorColor: "",
  bgOpacity: 55,
  defaultTab: "mural",
  gateText: "toque para acender a fogueira",
  badges: [],
  musicVolume: 45,
  grain: true,
  gate: true,
  showBanner: true,
  bannerHeight: 180,
  blocks: DEFAULT_BLOCKS,
  status: "🌙",
  tag: "",
  quote: "",
  background: "",
  links: [],
  music: { title: "", artist: "", spotify: "", audio: "" },
  hide: { ...NO_HIDE },
  css: "",
  page: { on: false, html: "" },
  fonts: { name: "", body: "", extra: [] },
  apps: [],
  site: EMPTY_SITE,
};

export const MODE_ACCENT: Record<ThemeMode, string> = {
  pergaminho: "#b8863b",
  abismo: "#d39a45",
  cinza: "#5f6a73",
  sangue: "#a3333b",
  neon: "#ff2fd1",
  minimal: "#111111",
  editorial: "#c2410c",
  blurple: "#5865f2",
};

/** Temas prontos: um clique troca o visual inteiro (o conteúdo fica). */
export const PRESETS: { id: string; label: string; swatch: [string, string]; theme: Partial<Theme> }[] = [
  { id: "never", label: "Never", swatch: ["#efe6da", "#b8863b"], theme: { mode: "pergaminho", bgOpacity: 55, accent: "#b8863b", nameFont: "gothic", bodyFont: "sans", nameFx: "gradient", storm: true, particles: "ash", grain: true, cursor: "none", avatarShape: "circle", radius: 22, layout: "split", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "abismo", label: "Abismo", swatch: ["#16120f", "#d39a45"], theme: { mode: "abismo", bgOpacity: 28, accent: "#d39a45", nameFont: "gothic", bodyFont: "serif", nameFx: "glow", storm: true, particles: "ash", grain: true, cursor: "glow", avatarShape: "circle", radius: 22, layout: "split", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "neon", label: "Neon", swatch: ["#0b0614", "#ff2fd1"], theme: { mode: "neon", bgOpacity: 22, accent: "#ff2fd1", nameFont: "mono", bodyFont: "mono", nameFx: "glow", storm: false, particles: "stars", grain: true, cursor: "sparkle", avatarShape: "rounded", radius: 10, layout: "split", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "minimal", label: "Minimal", swatch: ["#fafafa", "#111111"], theme: { mode: "minimal", bgOpacity: 30, accent: "#111111", nameFont: "modern", bodyFont: "sans", nameFx: "plain", storm: false, particles: "none", grain: false, cursor: "none", avatarShape: "circle", radius: 16, layout: "center", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "editorial", label: "Editorial", swatch: ["#f3efe6", "#c2410c"], theme: { mode: "editorial", bgOpacity: 25, accent: "#c2410c", nameFont: "serif", bodyFont: "serif", nameFx: "plain", storm: false, particles: "none", grain: true, cursor: "none", avatarShape: "square", radius: 2, layout: "split", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "discord", label: "Discord", swatch: ["#1e1f22", "#5865f2"], theme: { mode: "blurple", bgOpacity: 22, accent: "#5865f2", nameFont: "modern", bodyFont: "sans", nameFx: "plain", storm: false, particles: "stars", grain: false, cursor: "none", avatarShape: "circle", radius: 14, layout: "split", custom: { ...DEFAULT_THEME.custom, on: false } } },
  { id: "inverno", label: "Inverno", swatch: ["#dfe8ef", "#4a7aa3"], theme: { mode: "cinza", bgOpacity: 55, accent: "#4a7aa3", nameFont: "script", bodyFont: "serif", nameFx: "shimmer", storm: false, particles: "snow", grain: true, cursor: "sparkle", avatarShape: "circle", radius: 26, layout: "split", custom: { on: true, bg: "#dfe8ef", card: "#f4f8fb", text: "#1d2a36" } } },
  { id: "sakura", label: "Sakura", swatch: ["#fbeef1", "#d6457a"], theme: { mode: "minimal", bgOpacity: 40, accent: "#d6457a", nameFont: "script", bodyFont: "serif", nameFx: "gradient", storm: false, particles: "petals", grain: false, cursor: "sparkle", avatarShape: "circle", radius: 28, layout: "center", custom: { on: true, bg: "#fbeef1", card: "#fff8fa", text: "#3a1f29" } } },
];

const MODES: ThemeMode[] = ["pergaminho", "abismo", "cinza", "sangue", "neon", "minimal", "editorial", "blurple"];
const FONTS: NameFont[] = ["gothic", "roman", "serif", "modern", "script", "mono", "pixel"];
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const clamp = (n: unknown, lo: number, hi: number, d: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
const str = (v: unknown, max: number, d = "") => (typeof v === "string" ? v.slice(0, max) : d);
const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : d);
const bool = (v: unknown, d: boolean) => (v === undefined ? d : !!v);

function readBlocks(v: unknown): Block[] {
  const ids: BlockId[] = ["badges", "presence", "bio", "links", "music", "quote", "since"];
  const seen = new Set<BlockId>();
  const out: Block[] = [];
  if (Array.isArray(v)) for (const b of v) {
    const id = (b as Block)?.id;
    if (ids.includes(id) && !seen.has(id)) { seen.add(id); out.push({ id, on: (b as Block).on !== false }); }
  }
  for (const id of ids) if (!seen.has(id)) out.push({ id, on: true });
  return out;
}

/** Normaliza o que vem do banco (nunca confia no formato). */
export function readTheme(raw: unknown): Theme {
  const t = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const m = (t.music && typeof t.music === "object" ? t.music : {}) as Record<string, unknown>;
  const c = (t.custom && typeof t.custom === "object" ? t.custom : {}) as Record<string, unknown>;
  const D = DEFAULT_THEME;
  // compatibilidade: versões antigas tinham "ash: boolean"
  const particles = t.particles !== undefined ? pick(t.particles, ["ash", "snow", "stars", "rain", "petals", "none"] as const, D.particles)
    : t.ash === false ? "none" : D.particles;
  return {
    mode: pick(t.mode, MODES, D.mode),
    accent: hex(t.accent, D.accent),
    custom: { on: !!c.on, bg: hex(c.bg, D.custom.bg), card: hex(c.card, D.custom.card), text: hex(c.text, D.custom.text) },
    nameFont: pick(t.nameFont, FONTS, D.nameFont),
    bodyFont: pick(t.bodyFont, ["sans", "serif", "mono"] as const, D.bodyFont),
    nameFx: pick(t.nameFx, ["gradient", "plain", "glow", "shimmer", "neon", "aurora", "fire", "chrome", "glitch"] as const, D.nameFx),
    nameSize: clamp(t.nameSize, 26, 72, D.nameSize),
    avatarShape: pick(t.avatarShape, ["circle", "rounded", "square"] as const, D.avatarShape),
    layout: pick(t.layout, ["split", "split-right", "center"] as const, D.layout),
    radius: clamp(t.radius, 0, 36, D.radius),
    glass: clamp(t.glass, 40, 100, D.glass),
    blur: clamp(t.blur, 0, 20, D.blur),
    storm: bool(t.storm, D.storm),
    particles,
    cursor: pick(t.cursor, ["none", "sparkle", "glow", "comet", "hearts"] as const, D.cursor),
    pointer: pick(t.pointer, ["normal", "dot", "ring", "cross"] as const, D.pointer),
    cursorColor: t.cursorColor === "" ? "" : hex(t.cursorColor, ""),
    bgOpacity: clamp(t.bgOpacity, 0, 100, D.bgOpacity),
    defaultTab: pick(t.defaultTab, ["mural", "estante"] as const, D.defaultTab),
    gateText: str(t.gateText, 60, D.gateText),
    badges: Array.isArray(t.badges) ? t.badges.filter((b) => typeof b === "string" && b.trim()).slice(0, 8).map((b) => String(b).trim().slice(0, 24)) : [],
    musicVolume: clamp(t.musicVolume, 0, 100, D.musicVolume),
    grain: bool(t.grain, D.grain),
    gate: bool(t.gate, D.gate),
    showBanner: bool(t.showBanner, D.showBanner),
    bannerHeight: clamp(t.bannerHeight, 90, 280, D.bannerHeight),
    blocks: readBlocks(t.blocks),
    status: str(t.status, 8, D.status),
    tag: str(t.tag, 30),
    quote: str(t.quote, 160),
    background: safeMediaUrl(str(t.background, 500)) ?? "",
    links: Array.isArray(t.links)
      ? t.links.slice(0, 12).map((l) => ({ type: str((l as LinkItem)?.type, 20, "site"), url: str((l as LinkItem)?.url, 300) }))
      : [],
    music: {
      title: str(m.title, 80),
      artist: str(m.artist, 80),
      spotify: str(m.spotify, 300),
      audio: safeMediaUrl(str(m.audio, 500)) ?? "",
    },
    hide: readHide(t.hide),
    css: sanitizeCss(str(t.css, 20000)),
    page: (() => {
      const pg = (t.page && typeof t.page === "object" ? t.page : {}) as Record<string, unknown>;
      return { on: !!pg.on, html: str(pg.html, 60000) };
    })(),
    fonts: (() => {
      const f = (t.fonts && typeof t.fonts === "object" ? t.fonts : {}) as Record<string, unknown>;
      return { name: fontName(f.name), body: fontName(f.body), extra: Array.isArray(f.extra) ? f.extra.map(fontName).filter(Boolean).slice(0, 4) : [] };
    })(),
    apps: (() => {
      let total = 0;
      return (Array.isArray(t.apps) ? t.apps : []).slice(0, 6).flatMap((x) => {
        const a = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        const id = str(a.id, 30).toLowerCase().replace(/[^a-z0-9-]/g, "");
        const html = str(a.html, 60000);
        total += html.length;
        return id && html && total <= 110000 ? [{ id, title: str(a.title, 60), html }] : [];
      });
    })(),
    site: readSite(t.site),
  };
}

/** "#rrggbb" -> "r g b" (para rgb(var(--paper) / alpha)). */
export function hexToRgb(h: string) {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/* ---------- segurança de URLs ---------- */

/** Só imagens/áudios do nosso Storage (evita CSS/URL injetada). */
export function safeMediaUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/`;
  return u.startsWith(base) && !/["'()\\\s]/.test(u) ? u : null;
}

/** Links externos: apenas http(s) e mailto. */
export function safeLink(u: string): string | null {
  try {
    const url = new URL(u.trim());
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

export function spotifyEmbed(url: string): string {
  const m = String(url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : "";
}

/* ---------- redes ---------- */

const SI = (slug: string) => `https://cdn.jsdelivr.net/npm/simple-icons@13.0.0/icons/${slug}.svg`;
const svg = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
export const NETWORKS: Record<string, { label: string; icon: string; base: string }> = {
  instagram: { label: "Instagram", icon: SI("instagram"), base: "https://instagram.com/" },
  youtube: { label: "YouTube", icon: SI("youtube"), base: "https://youtube.com/@" },
  spotify: { label: "Spotify", icon: SI("spotify"), base: "https://open.spotify.com/user/" },
  discord: { label: "Discord", icon: SI("discord"), base: "https://discord.com/users/" },
  steam: { label: "Steam", icon: SI("steam"), base: "https://steamcommunity.com/id/" },
  tiktok: { label: "TikTok", icon: SI("tiktok"), base: "https://tiktok.com/@" },
  x: { label: "X", icon: SI("x"), base: "https://x.com/" },
  twitch: { label: "Twitch", icon: SI("twitch"), base: "https://twitch.tv/" },
  letterboxd: { label: "Letterboxd", icon: SI("letterboxd"), base: "https://letterboxd.com/" },
  pinterest: { label: "Pinterest", icon: SI("pinterest"), base: "https://pinterest.com/" },
  github: { label: "GitHub", icon: SI("github"), base: "https://github.com/" },
  email: {
    label: "E-mail",
    icon: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'),
    base: "mailto:",
  },
  site: {
    label: "Site",
    icon: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>'),
    base: "https://",
  },
};

/* ---------- imagens padrão (desenhadas, sem arquivo) ---------- */

function colonnade(w = 1200, h = 520) {
  const cols = 9, gap = w / (cols + 1);
  let back = "", front = "";
  for (let i = 0; i < 14; i++) {
    const x = 330 + i * 40;
    back += `<rect x="${x}" y="210" width="16" height="190" fill="#b5a185" opacity=".55"/><rect x="${x - 3}" y="204" width="22" height="7" fill="#a8947a" opacity=".55"/>`;
  }
  for (let i = 0; i < cols; i++) {
    const cx = gap * (i + 1), cw = 46, x = cx - cw / 2;
    let flutes = "";
    for (let f = 1; f < 6; f++) flutes += `<line x1="${x + (f * cw) / 6}" y1="140" x2="${x + (f * cw) / 6}" y2="470" stroke="#8e7a60" stroke-opacity=".35" stroke-width="1.2"/>`;
    front += `<rect x="${x}" y="140" width="${cw}" height="330" fill="url(#col)"/>${flutes}<rect x="${x - 8}" y="126" width="${cw + 16}" height="16" rx="2" fill="#c8b597"/><rect x="${x - 4}" y="118" width="${cw + 8}" height="9" fill="#bba88a"/><rect x="${x - 8}" y="468" width="${cw + 16}" height="14" fill="#b8a586"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9cbb5"/><stop offset=".6" stop-color="#e9dfcf"/><stop offset="1" stop-color="#cdbb9f"/></linearGradient><linearGradient id="col" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9957a"/><stop offset=".35" stop-color="#e6d9c3"/><stop offset=".7" stop-color="#cbb99c"/><stop offset="1" stop-color="#8f7b61"/></linearGradient><radialGradient id="glow" cx=".5" cy=".55" r=".45"><stop offset="0" stop-color="#fff8e8" stop-opacity=".9"/><stop offset="1" stop-color="#fff8e8" stop-opacity="0"/></radialGradient><linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bba98c"/><stop offset="1" stop-color="#8d7a60"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#sky)"/><path d="M500 400 L500 250 Q600 150 700 250 L700 400 Z" fill="#f4ecdd"/><ellipse cx="600" cy="300" rx="380" ry="200" fill="url(#glow)"/>${back}<rect x="300" y="190" width="600" height="18" fill="#ad9a7e" opacity=".6"/><rect y="470" width="${w}" height="${h - 470}" fill="url(#floor)"/>${front}<rect x="0" y="78" width="${w}" height="40" fill="#c2ae90"/><rect x="0" y="70" width="${w}" height="10" fill="#b29e80"/><path d="M0 70 L${w / 2} 0 L${w} 70 Z" fill="#cbb89a"/><path d="M60 66 L${w / 2} 10 L${w - 60} 66 Z" fill="#b9a587" opacity=".7"/></svg>`;
}
export const DEFAULT_BANNER = svg(colonnade());
export const DEFAULT_AVATAR = svg(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><radialGradient id="g" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#cdb796"/><stop offset=".6" stop-color="#7a6248"/><stop offset="1" stop-color="#2d2218"/></radialGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="100" cy="78" r="26" fill="#1d1610" opacity=".85"/><path d="M44 200 C52 140 76 118 100 118 C124 118 148 140 156 200 Z" fill="#1d1610" opacity=".85"/></svg>',
);

function readHide(raw: unknown): HideCounts {
  const h = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { followers: h.followers === true, likes: h.likes === true, visits: h.visits === true, postLikes: h.postLikes === true, comments: h.comments === true };
}

/* ---------- CSS próprio do perfil ---------- */

/**
 * Limpa o CSS escrito pela pessoa (ou pelo assistente): sem "<", sem @import, sem
 * expression/javascript, url() só do nosso Storage ou data:image. As chaves precisam
 * fechar certinho (senão o CSS escaparia do perfil); se não fecharem, volta vazio.
 */
export function sanitizeCss(raw: string): string {
  let css = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/</g, "").replace(/[\\]/g, "");
  css = css.replace(/@(import|charset|namespace)[^;{}]*;?/gi, "");
  css = css.replace(/expression\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding/gi, "x");
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/`;
  const okUrl = (u: string) =>
    (u.startsWith(base) && !/["'()\s]/.test(u)) ||
    /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(u) ||
    /^https:\/\/fonts\.gstatic\.com\/[\w\-./]+$/.test(u); // arquivos das fontes do Google (@font-face)
  // troca cada url(...) por url("…") se for permitida, senão por none
  css = css.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (_m, _q: string, u: string) => (okUrl(u.trim()) ? `URL_OK("${u.trim()}")` : "none"));
  css = css.replace(/url\(/gi, "none(").replace(/URL_OK\(/g, "url(");
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    else if (ch === "}" && --depth < 0) return "";
  }
  return depth === 0 ? css.trim() : "";
}

/**
 * Põe o CSS dentro de .nv (CSS aninhado). @keyframes/@font-face/@property sobem para fora
 * (não podem ficar aninhados) e html/body/:root viram o próprio perfil (&).
 */
export function scopeCss(input: string): string {
  const css = (input || "").replace(/\/\*[\s\S]*?\*\//g, "");
  if (!css.trim()) return "";
  const keyframes: string[] = [];
  let rest = "";
  let i = 0;
  while (i < css.length) {
    const at = css.slice(i).search(/@(-webkit-)?keyframes\b|@font-face\b|@property\b/i);
    if (at < 0) { rest += css.slice(i); break; }
    rest += css.slice(i, i + at);
    const open = css.indexOf("{", i + at);
    if (open < 0) break;
    let depth = 0;
    let j = open;
    for (; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}" && --depth === 0) break;
    }
    keyframes.push(css.slice(i + at, j + 1));
    i = j + 1;
  }
  // o CSS da pessoa sempre vence o do site: toda declaração vira !important
  // (menos dentro de @keyframes, onde !important é proibido) e o seletor fica mais forte
  return `${keyframes.join("\n")}\n.nv.nv{${important(rest)}}`;
}

/** Acrescenta !important em cada declaração "prop: valor" (seletores e @regras ficam como estão). */
function important(css: string): string {
  let out = "";
  let buf = "";
  let quote = "";
  for (const ch of css) {
    if (quote) { buf += ch; if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === ";" || ch === "}") {
      const decl = buf.trim();
      out += decl.includes(":") && !/!important\s*$/i.test(decl) && !decl.startsWith("@") ? `${buf.replace(/\s*$/, "")} !important` : buf;
      out += ch;
      buf = "";
    } else if (ch === "{") {
      out += (buf.trim().startsWith("@") ? buf : rootSelectors(buf)) + ch;
      buf = "";
    } else buf += ch;
  }
  return out + buf;
}

/** "html", "body", ":root", "html body" no começo de um seletor = o perfil inteiro (&). */
function rootSelectors(sel: string): string {
  return sel
    .split(",")
    .map((s) => s.replace(/^(\s*)(?:html\s+body|html|body|:root)(?=$|[\s.#:[>+~])/i, "$1&"))
    .join(",");
}

/* ---------- fontes do Google Fonts ---------- */

/** Nome de família do Google Fonts (só letras, números e espaços). */
export function fontName(v: unknown): string {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  return /^[A-Za-z0-9 ]{2,40}$/.test(s) ? s : "";
}

/** Links do Google Fonts para as fontes escolhidas (um por família: se uma não existir, as outras carregam). */
export function fontLinks(f: Theme["fonts"]): string[] {
  const fams = Array.from(new Set([f.name, f.body, ...f.extra].filter(Boolean)));
  return fams.map((x) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(x).replace(/%20/g, "+")}&display=swap`);
}

/** CSS que aplica as fontes escolhidas no nome e nos textos. */
export function fontCss(f: Theme["fonts"]): string {
  let css = "";
  if (f.name) css += `.nv.nv .nv-name,.nv.nv .nv-name::before,.nv.nv .nv-name::after{font-family:"${f.name}",system-ui,sans-serif!important}`;
  if (f.body) css += `.nv.nv,.nv.nv :is(p,span,a,li,button,input,textarea,select,label,small,em,strong,b,blockquote,h2,h3,h4,h5,td,th,time,summary,figcaption):not(.nv-name){font-family:"${f.body}",system-ui,sans-serif!important}`;
  return css;
}
