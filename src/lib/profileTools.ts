import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UndoOp } from "@/lib/shelfTools";
import { PRESETS, fontName, readTheme, safeMediaUrl, sanitizeCss, type Theme } from "@/lib/theme";
import { SITE_MAX, TEMPLATE_LIST, siteCsp } from "@/lib/site";
import { applyTemplate, readVars, setVars, styleVars, type TemplateOptions } from "@/lib/siteTemplates";

/**
 * Ações do assistente que mexem no visual, no código e nos dados do perfil.
 * Rodam com o login da pessoa (RLS + RPC patch_layout): só alteram o perfil DELA.
 * O resultado (tema novo / campos do perfil) volta para a tela aplicar na hora.
 */

export type ProfileCtx = {
  db: SupabaseClient;
  userId: string;
  attachments: string[]; // URLs (Storage do site) das imagens anexadas na conversa, na ordem
  theme?: Theme; // tema depois das mudanças (para a tela)
  profile?: Record<string, unknown>; // campos do perfil alterados (para a tela)
  undo: UndoOp[]; // como desfazer as mudanças na estante (histórico)
};

const PROFILE_TOOLS = new Set([
  "ver_perfil", "mudar_visual", "mudar_perfil", "usar_anexo",
  "ler_arquivo", "escrever_arquivo", "editar_arquivo", "site_modelo", "site_estilo", "site_ligar",
]);
export const isProfileTool = (n: string) => PROFILE_TOOLS.has(n);

/* =========================== guias para a IA =========================== */

export const SITE_GUIDE = `SITE PRÓPRIO — o perfil vira um site completo (como um construtor de sites):
• Arquivos: site.html (o corpo da página, sem <html>/<head>), site.css (CSS normal de site: body, :root, h1, classes — funciona igual a um site comum, totalmente isolado do dcyou), site.js (JavaScript normal; roda depois que as peças abaixo já foram desenhadas).
• Modelos prontos (site_modelo): ${TEMPLATE_LIST.map((t) => `${t.id} (${t.desc})`).join("; ")}.
• Todo modelo tem no topo do site.css o bloco /* dcyou:vars */ com --fundo --superficie --texto --suave --destaque --destaque-2 --raio --fonte-titulo --fonte-texto. Para trocar cores/fontes/cantos use site_estilo (não edite esse bloco à mão). Use essas variáveis no CSS novo que escrever.
• Peças com os dados reais do perfil (sem JS): <div data-dcyou="posts" data-limite="6" data-autor="sim"></div> (posts do mural; data-tipo="foto|diario|pensamento|musica" filtra) · data-dcyou="galeria" (fotos dos posts) · data-dcyou="estante" data-tipo="jogos|livros|filmes|tudo" data-filtro="favorito|zerado|jogando|quero|lido|lendo|assistido" data-limite="12" · data-dcyou="links" (redes; data-estilo="icones" mostra só ícones) · data-dcyou="musica". data-vazio="texto" troca a mensagem de quando não há nada.
• Textos e imagens do perfil: <span data-dcyou-texto="CHAVE"></span> com CHAVE = nome usuario bio tag frase status seguidores seguindo curtidas visitas membro_desde total_posts total_fotos total_jogos jogos_zerados horas_jogadas total_livros total_filmes musica_titulo musica_artista ano (vazio some sozinho; data-manter mantém). <img data-dcyou-img="foto|capa">. data-dcyou-fundo="capa|foto" põe a imagem de fundo numa div. Também dá para escrever {{nome}} {{bio}} {{foto}} {{capa}} {{seguidores}} {{usuario}} direto no HTML.
• Mostrar só se existir: data-dcyou-se="seguidores|curtidas|visitas|posts|fotos|estante|jogos|livros|filmes|links|musica|carteira|tag|frase|bio" ("!x" = só se NÃO existir).
• Botões que abrem o painel social do dcyou: data-dcyou-acao="seguir|curtir|carteira|mural|estante|perfil|musica|topo". Links https:// abrem em nova aba; href="#id" rola até a seção; href="/feed" vai para outra página do dcyou.
• Classes que as peças geram (estilize no CSS): .dc-posts .dc-post .dc-post-topo .dc-post-tipo .dc-post-data .dc-post-autor .dc-post-autor-foto .dc-post-texto .dc-post-img .dc-post-musica .dc-post-acoes | .dc-galeria .dc-foto | .dc-capas .dc-capa .dc-capa-img .dc-capa-ph .dc-capa-fav .dc-capa-info .dc-capa-titulo .dc-capa-meta .dc-capa-status (+ .dc-capa--filme/--jogo/--livro/--favorito) | .dc-links .dc-link .dc-link-icone .dc-icones .dc-icone | .dc-musica .dc-musica-disco .dc-musica-info .dc-musica-play | .dc-vazio. (Os ícones de rede são SVG pretos: em fundo escuro use .dc-link-icone{filter:invert(1)}.)
• JavaScript: objeto dcyou → dcyou.perfil, dcyou.posts, dcyou.estante.jogos/livros/filmes, dcyou.totais, dcyou.render.posts(el)/estante(el)/galeria(el)/links(el), dcyou.abrir("seguir"), dcyou.zoom(urlImagem), dcyou.quando(dataISO), dcyou.numero(n). Bibliotecas: <script src="https://cdn.jsdelivr.net/npm/pacote@versao/arquivo.js"></script> no site.html (também cdnjs e unpkg). Sem import/export.
• Elementos fixos na tela (position:fixed, botão flutuante): use o canto de CIMA ou as laterais — os dois cantos de BAIXO ficam ocupados pelos botões do dcyou. localStorage/sessionStorage funcionam, mas só enquanto a página está aberta (não guardam entre visitas).
• Limites de segurança (não tente contornar): sem fetch/internet, sem formulário de verdade, sem pop-up, sem iframe (YouTube/Spotify não tocam dentro do site: use data-dcyou-acao="musica"). Imagens só de: anexos da conversa (usar_anexo com destino "site" devolve o link), {{foto}}/{{capa}}, images.unsplash.com, i.imgur.com, upload.wikimedia.org, media.giphy.com e as capas da estante.
• Sempre responsivo (@media para celular), contraste bom, espaçamento generoso, hierarquia clara.`;

export const LAYOUT_GUIDE = `PERFIL PADRÃO (quando NÃO há site próprio ligado) — arquivo perfil.css: CSS extra do layout padrão do dcyou. Vence o CSS do site sozinho (não precisa de !important); body/:root valem como o perfil inteiro. Classes: .nv (página; variáveis --accent --ink --ink-2 --ink-3 --line --paper(r g b) --radius) .nv-bg (fundo) .nv-shell (grade) .nv-card (cartão) .nv-banner (capa) .nv-avatar (foto) .nv-name (nome) .nv-handle (@) .nv-status .nv-badges .nv-bio .nv-links .nv-link .nv-track .nv-vinyl (música) .nv-quote (frase) .nv-likes-row (seguir/curtir) .nv-visits .nv-stage (coluna direita) .nv-tabs (abas) .nv-feed .nv-post .nv-composer .nv-comment .nv-seg (filtros) .nv-covers .nv-cover (capas da estante) .nv-fav .nv-fab (botões flutuantes) .nv-brand (logo).`;

/* =========================== leitura/escrita do tema =========================== */

async function loadTheme(ctx: ProfileCtx): Promise<Theme> {
  if (ctx.theme) return ctx.theme;
  const { data } = await ctx.db.from("profile_layouts").select("theme").eq("profile_id", ctx.userId).maybeSingle();
  return readTheme(data?.theme);
}

async function saveTheme(ctx: ProfileCtx, next: Theme) {
  // grava só o que mudou (não atropela o resto do tema)
  const prev = await loadTheme(ctx);
  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(next) as (keyof Theme)[]) {
    if (JSON.stringify(next[k]) !== JSON.stringify(prev[k])) patch[k] = next[k];
  }
  if (!Object.keys(patch).length) { ctx.theme = next; return true; }
  const { error } = await ctx.db.rpc("patch_layout", { p_patch: patch });
  if (error) { console.error("patch_layout", error.message); return false; }
  ctx.theme = next;
  return true;
}

/** O que a IA vê do perfil (sem coisas internas). */
function describe(t: Theme) {
  return {
    site_proprio: t.site.html
      ? { ligado: t.site.on, modelo: t.site.template || "próprio", tamanhos: { "site.html": t.site.html.length, "site.css": t.site.css.length, "site.js": t.site.js.length }, fontes: t.site.fonts, variaveis: readVars(t.site.css) }
      : "não tem (o perfil usa o layout padrão)",
    perfil_padrao: {
      tema_base: t.mode, cor_destaque: t.accent,
      cores_personalizadas: t.custom.on ? { fundo: t.custom.bg, cartao: t.custom.card, texto: t.custom.text } : "desligadas",
      fonte_nome: t.fonts.name || t.nameFont, fonte_texto: t.fonts.body || t.bodyFont, efeito_nome: t.nameFx, tamanho_nome: t.nameSize,
      formato_foto: t.avatarShape, layout: t.layout, arredondamento: t.radius, opacidade_cartao: t.glass, desfoque: t.blur,
      raios_tempestade: t.storm, particulas: t.particles, rastro_cursor: t.cursor, ponteiro: t.pointer, cor_rastro: t.cursorColor || "cor de destaque",
      opacidade_fundo: t.bgOpacity, granulado: t.grain, aba_inicial: t.defaultTab, tela_de_entrada: t.gate, mostrar_capa: t.showBanner,
      imagem_de_fundo: t.background ? "imagem própria" : "usa a capa",
      "perfil.css": t.css ? `${t.css.length} caracteres` : "(vazio)",
      pagina_livre_antiga: t.page.on ? "ligada (desligue com site_ligar ou ligue um site próprio)" : undefined,
    },
    status_emoji: t.status, tag: t.tag, frase: t.quote, insignias: t.badges,
    links: t.links, musica: { titulo: t.music.title, artista: t.music.artist, spotify: t.music.spotify, tem_audio: !!t.music.audio },
    esconder: { seguidores: t.hide.followers, curtidas: t.hide.likes, visitas: t.hide.visits, curtidas_posts: t.hide.postLikes, comentarios: t.hide.comments },
  };
}

/* =========================== checagens de código =========================== */

function checkCss(css: string): string[] {
  const errs: string[] = [];
  const opens: number[] = [];
  let line = 1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === "\n") { line++; continue; }
    if (c === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      if (end < 0) { errs.push(`comentário /* aberto e não fechado (linha ${line})`); break; }
      line += (css.slice(i, end).match(/\n/g) ?? []).length;
      i = end + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c && css[j] !== "\n") j += css[j] === "\\" ? 2 : 1;
      if (css[j] !== c) errs.push(`aspas ${c} abertas e não fechadas (linha ${line})`);
      i = j;
      continue;
    }
    if (c === "{") opens.push(line);
    else if (c === "}") {
      if (opens.length) opens.pop();
      else errs.push(`"}" sobrando (linha ${line})`);
    }
  }
  if (opens.length) errs.push(`${opens.length} "{" sem fechar (o último abre na linha ${opens[opens.length - 1]})`);
  if (/<\/?style/i.test(css)) errs.push("o arquivo CSS não pode ter <style>: escreva só o CSS");
  return errs.slice(0, 6);
}

function checkJs(js: string): string[] {
  if (!js.trim()) return [];
  if (/^\s*(import|export)\s/m.test(js)) return ["não use import/export (o script não é módulo). Para bibliotecas use <script src=\"https://cdn.jsdelivr.net/...\"></script> no site.html."];
  if (/<\/?script/i.test(js)) return ["o arquivo JS não pode ter <script>: escreva só o JavaScript"];
  try {
    new Function(js); // só compila para achar erro de sintaxe (não executa nada)
    return [];
  } catch (e) {
    return [`erro de sintaxe no JavaScript: ${(e as Error).message}`];
  }
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "stop", "use"]);
const OPTIONAL_CLOSE = new Set(["p", "li", "td", "th", "tr", "option", "dt", "dd", "html", "head", "body", "thead", "tbody"]);

function checkHtml(html: string): string[] {
  const out: string[] = [];
  const src = html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " ")).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, " "));
  const stack: { tag: string; line: number }[] = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const tag = m[2].toLowerCase();
    const line = src.slice(0, m.index).split("\n").length;
    if (m[1]) {
      const idx = stack.map((s) => s.tag).lastIndexOf(tag);
      if (idx < 0) { out.push(`</${tag}> fechando algo que não foi aberto (linha ${line})`); continue; }
      for (const s of stack.splice(idx).slice(1)) if (!OPTIONAL_CLOSE.has(s.tag)) out.push(`<${s.tag}> da linha ${s.line} não foi fechado antes do </${tag}> da linha ${line}`);
    } else if (!VOID.has(tag) && !m[3]) stack.push({ tag, line });
  }
  for (const s of stack) if (!OPTIONAL_CLOSE.has(s.tag)) out.push(`<${s.tag}> da linha ${s.line} não foi fechado`);
  return out.slice(0, 8);
}

/** Avisos (não impedem salvar) sobre coisas que não vão funcionar no site próprio. */
function siteWarnings(html: string): string[] {
  const w: string[] = [];
  if (/<iframe/i.test(html)) w.push("iframes não funcionam no site próprio (bloqueados por segurança); para música use data-dcyou-acao=\"musica\"");
  if (/<form/i.test(html)) w.push("formulários não enviam nada (sem internet no site); use JS se quiser algo interativo");
  const supa = siteCsp(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const imgHosts = supa.match(/img-src ([^;]+)/)?.[1].split(" ") ?? [];
  const okHost = (u: string) => imgHosts.some((h) => h.includes("*") ? new RegExp(`^${h.replace(/[.]/g, "\\.").replace("*", "[\\w-]+")}/`).test(u) : u.startsWith(`${h}/`) || u.startsWith(h));
  for (const mm of html.matchAll(/<img[^>]*\ssrc=["'](https?:\/\/[^"']+)["']/gi)) {
    if (!okHost(mm[1])) { w.push(`imagem de um site não permitido não vai aparecer: ${mm[1].slice(0, 80)} (use anexos, images.unsplash.com, i.imgur.com…)`); break; }
  }
  for (const mm of html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/gi)) {
    if (!/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\//.test(mm[1])) { w.push(`script de fora das CDNs permitidas vai ser bloqueado: ${mm[1].slice(0, 80)} (use cdn.jsdelivr.net, cdnjs ou unpkg)`); break; }
  }
  return w;
}

/** Classes usadas no CSS que não aparecem em lugar nenhum do HTML/JS (provável erro de digitação). */
function unusedClasses(css: string, html: string, js: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/gi, "").replace(/"[^"]*"|'[^']*'/g, "");
  const used = new Set<string>();
  for (const m of clean.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) used.add(m[1]);
  const text = `${html} ${js}`;
  const words = new Set(text.match(/[_a-zA-Z][\w-]*/g) ?? []);
  const RUNTIME_OK = new Set(["revelar", "visivel", "ativo", "ativa", "rolou", "aberto", "aberta"]);
  return Array.from(used).filter((c) => !c.startsWith("dc-") && !words.has(c) && !RUNTIME_OK.has(c)).slice(0, 10);
}

const KNOWN_LAYOUT = new Set("nv nv-bg nv-vignette nv-grain nv-storm nv-shell nv-card nv-nobanner nv-banner nv-body nv-avatar nv-status nv-name nv-handle nv-visits nv-visits-who nv-likes-row nv-badges nv-since nv-bio nv-links nv-link nv-ico nv-track nv-vinyl nv-track-meta nv-quote nv-stage nv-tabs nv-feed nv-post nv-post-head nv-composer nv-comment nv-plike nv-seg nv-shelf-switch nv-covers nv-cover nv-cover-ph nv-fav nv-fav-cover nv-fab nv-brand nv-account nv-make-own nv-cta nv-gate nv-drawer nv-toast nv-text nv-stats nv-activity nv-diary nv-wallet-btn nv-presence-hint on solid".split(" "));
function unknownLayoutClasses(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/gi, "").replace(/"[^"]*"|'[^']*'/g, "");
  const out = new Set<string>();
  for (const m of clean.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) if (!KNOWN_LAYOUT.has(m[1]) && !m[1].startsWith("nv-")) out.add(m[1]);
  return Array.from(out).slice(0, 8);
}

/** Fontes citadas no CSS (font-family / --fonte) para carregar do Google Fonts automaticamente. */
const SYSTEM_FONTS = /^(system-ui|sans-serif|serif|monospace|cursive|fantasy|inherit|initial|arial|helvetica|helvetica neue|times|times new roman|georgia|verdana|tahoma|segoe ui|roboto mono|courier|courier new|consolas|menlo|monaco|-apple-system|blinkmacsystemfont|ui-monospace|ui-sans-serif|ui-serif|apple color emoji|segoe ui emoji)$/i;
function fontsInCss(css: string): string[] {
  const out = new Set<string>();
  for (const m of css.matchAll(/(?:font-family|--fonte[\w-]*)\s*:\s*([^;}]+)/gi)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().replace(/^["']|["']$/g, "").replace(/\s*!important$/i, "").trim();
      if (name && !SYSTEM_FONTS.test(name) && !name.startsWith("var(") && fontName(name)) out.add(fontName(name));
    }
  }
  return Array.from(out);
}

/* =========================== arquivos =========================== */

type FileName = "site.html" | "site.css" | "site.js" | "perfil.css";
const FILES: FileName[] = ["site.html", "site.css", "site.js", "perfil.css"];
const isFile = (f: unknown): f is FileName => typeof f === "string" && (FILES as string[]).includes(f);
const MAX: Record<FileName, number> = { "site.html": SITE_MAX.html, "site.css": SITE_MAX.css, "site.js": SITE_MAX.js, "perfil.css": 20000 };

function getFile(t: Theme, f: FileName) {
  return f === "site.html" ? t.site.html : f === "site.css" ? t.site.css : f === "site.js" ? t.site.js : t.css;
}

/** Valida e grava um arquivo. Erros de sintaxe impedem salvar (a IA corrige e tenta de novo). */
async function writeFile(ctx: ProfileCtx, f: FileName, content: string, ligar?: boolean) {
  if (content.length > MAX[f]) return { erro: `${f} ficou grande demais (${content.length} de no máximo ${MAX[f]} caracteres). Enxugue o código.` };
  const t = await loadTheme(ctx);
  const erros = f === "site.html" ? [] : f === "site.js" ? checkJs(content) : checkCss(content);
  if (erros.length) return { erro: "nada foi salvo: corrija estes erros e mande de novo", erros };
  const avisos: string[] = [];
  let next: Theme;
  if (f === "perfil.css") {
    const clean = sanitizeCss(content);
    if (content.trim() && !clean) return { erro: "nada foi salvo: o CSS tem chaves { } que não fecham" };
    const extra = Array.from(new Set([...t.fonts.extra, ...fontsInCss(content).filter((x) => x !== t.fonts.name && x !== t.fonts.body)])).slice(0, 4);
    next = readTheme({ ...t, css: content, fonts: { ...t.fonts, extra } });
    const unk = unknownLayoutClasses(content);
    if (unk.length) avisos.push(`estas classes não existem no perfil padrão (não vão pegar em nada): .${unk.join(", .")}`);
    if (t.site.on) avisos.push("atenção: o site próprio está LIGADO, então o perfil.css (layout padrão) não aparece agora. Para mudar o site, edite site.css.");
  } else {
    const site = { ...t.site, [f === "site.html" ? "html" : f === "site.css" ? "css" : "js"]: content };
    if (f === "site.css") site.fonts = Array.from(new Set([...site.fonts, ...fontsInCss(content)])).slice(0, 6);
    if (f === "site.html" && !t.site.html.trim() && content.trim() && ligar !== false) site.on = true;
    if (typeof ligar === "boolean") site.on = ligar;
    next = readTheme({ ...t, site });
    if (f === "site.html") {
      avisos.push(...checkHtml(content).map((x) => `HTML: ${x}`), ...siteWarnings(content));
    }
    const unused = unusedClasses(next.site.css, next.site.html, next.site.js);
    if (f !== "site.js" && unused.length) avisos.push(`classes do site.css que não aparecem no HTML/JS (nome errado?): .${unused.join(", .")}`);
  }
  if (!(await saveTheme(ctx, next))) return { erro: "não foi possível salvar (talvez o perfil inteiro tenha ficado grande demais)" };
  return { ok: true, arquivo: f, tamanho: content.length, site_ligado: next.site.on, ...(avisos.length ? { avisos } : {}) };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Aplica edições "buscar → trocar" (exatas; tolera diferenças de espaço/quebra de linha). */
function applyEdits(content: string, edits: unknown[]): { ok: true; content: string } | { ok: false; erro: string; dica?: string } {
  let out = content;
  for (let n = 0; n < edits.length; n++) {
    const e = (edits[n] ?? {}) as Record<string, unknown>;
    const find = typeof e.buscar === "string" ? e.buscar : "";
    const repl = typeof e.trocar === "string" ? e.trocar : "";
    if (!find.trim()) { out = `${out.replace(/\s*$/, "")}\n${repl}\n`; continue; } // buscar vazio = acrescentar no fim
    const count = out.split(find).length - 1;
    if (count === 1) { out = out.replace(find, () => repl); continue; }
    if (count > 1) return { ok: false, erro: `edição ${n + 1}: esse trecho aparece ${count} vezes; inclua mais linhas ao redor para ficar único` };
    const pattern = find.trim().split(/\s+/).map(escapeRe).join("\\s+");
    const all = out.match(new RegExp(pattern, "g"));
    if (all?.length === 1) { out = out.replace(new RegExp(pattern), () => repl); continue; }
    const first = find.trim().split("\n")[0].trim().slice(0, 40);
    const near = first ? out.split("\n").map((l, i) => ({ l, i })).filter((x) => x.l.includes(first.slice(0, 18))).slice(0, 2) : [];
    return {
      ok: false,
      erro: `edição ${n + 1}: trecho não encontrado${all ? ` (aparece ${all.length} vezes)` : ""}. Nada foi salvo. Use ler_arquivo e copie o trecho exato.`,
      ...(near.length ? { dica: `linhas parecidas: ${near.map((x) => `${x.i + 1}: ${x.l.trim().slice(0, 160)}`).join(" | ")}` } : {}),
    };
  }
  return { ok: true, content: out };
}

/* =========================== execução =========================== */

const MODES = ["pergaminho", "abismo", "cinza", "sangue", "neon", "minimal", "editorial", "blurple"];
const NAME_FONTS = ["gothic", "roman", "serif", "modern", "script", "mono", "pixel"];
const BODY_FONTS = ["sans", "serif", "mono"];
const NAME_FX = ["gradient", "plain", "glow", "shimmer", "neon", "aurora", "fire", "chrome", "glitch"];
const PARTICLES = ["ash", "snow", "stars", "rain", "petals", "none"];
const CURSORS = ["none", "sparkle", "glow", "comet", "hearts"];
const POINTERS = ["normal", "dot", "ring", "cross"];
const NETWORKS = ["instagram", "youtube", "spotify", "discord", "steam", "tiktok", "x", "twitch", "letterboxd", "pinterest", "github", "email", "site"];
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const oneOf = (v: unknown, list: string[]) => (typeof v === "string" && list.includes(v) ? v : undefined);
const asObj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);

function templateOptions(a: Record<string, unknown>): TemplateOptions {
  const cores = asObj(a.cores);
  const fontes = asObj(a.fontes);
  const textos = asObj(a.textos);
  // "destaque2" (nome aceito pela IA) → variável --destaque-2
  const coresOk = cores ? Object.fromEntries(Object.entries(cores).map(([k, v]) => [k === "destaque2" ? "destaque-2" : k, v])) : undefined;
  return {
    cores: coresOk as TemplateOptions["cores"],
    fontes: fontes ? { titulo: typeof fontes.titulos === "string" ? fontes.titulos : typeof fontes.titulo === "string" ? fontes.titulo : undefined, texto: typeof fontes.textos === "string" ? fontes.textos : typeof fontes.texto === "string" ? fontes.texto : undefined } : undefined,
    raio: num(a.raio),
    textos: textos ? Object.fromEntries(Object.entries(textos).filter(([, v]) => typeof v === "string")) as Record<string, string> : undefined,
  };
}

export async function runProfileTool(ctx: ProfileCtx, name: string, a: Record<string, unknown>): Promise<unknown> {
  if (name === "ver_perfil") {
    const [{ data: p }, t] = await Promise.all([
      ctx.db.from("profiles").select("username, display_name, bio, avatar_url, banner_url").eq("id", ctx.userId).single(),
      loadTheme(ctx),
    ]);
    return {
      nome: p?.display_name, usuario: p?.username, bio: p?.bio, tem_foto: !!p?.avatar_url, tem_capa: !!p?.banner_url,
      ...describe(t),
      temas_prontos_do_perfil_padrao: PRESETS.map((x) => x.id),
      anexos_na_conversa: ctx.attachments.map((u, i) => ({ numero: i + 1, url: u })),
    };
  }

  /* ---------- arquivos de código ---------- */
  if (name === "ler_arquivo") {
    if (!isFile(a.arquivo)) return { erro: `arquivo deve ser: ${FILES.join(", ")}` };
    const t = await loadTheme(ctx);
    const content = getFile(t, a.arquivo);
    return { arquivo: a.arquivo, tamanho: content.length, conteudo: content || "(vazio)" };
  }

  if (name === "escrever_arquivo") {
    if (!isFile(a.arquivo)) return { erro: `arquivo deve ser: ${FILES.join(", ")}` };
    if (typeof a.conteudo !== "string") return { erro: "mande o conteudo completo do arquivo" };
    return writeFile(ctx, a.arquivo, a.conteudo, typeof a.ligar === "boolean" ? a.ligar : undefined);
  }

  if (name === "editar_arquivo") {
    if (!isFile(a.arquivo)) return { erro: `arquivo deve ser: ${FILES.join(", ")}` };
    const edits = Array.isArray(a.edicoes) ? a.edicoes : [];
    if (!edits.length) return { erro: "mande edicoes: [{ buscar, trocar }]" };
    const t = await loadTheme(ctx);
    const res = applyEdits(getFile(t, a.arquivo), edits);
    if (!res.ok) return res;
    return writeFile(ctx, a.arquivo, res.content);
  }

  /* ---------- site próprio ---------- */
  if (name === "site_modelo") {
    const id = String(a.modelo ?? "");
    const site = applyTemplate(id, templateOptions(a));
    if (!site) return { erro: `modelo deve ser: ${TEMPLATE_LIST.map((x) => x.id).join(", ")}` };
    const t = await loadTheme(ctx);
    site.on = a.ligar === false ? false : true;
    const next = readTheme({ ...t, site });
    if (!(await saveTheme(ctx, next))) return { erro: "não foi possível salvar" };
    return {
      ok: true, modelo: id, site_ligado: site.on, fontes: site.fonts, variaveis: readVars(site.css),
      proximos_passos: "Pronto e no ar. Para ajustar: cores/fontes/cantos → site_estilo; textos e seções → ler_arquivo(\"site.html\") + editar_arquivo; estilo de partes → ler_arquivo(\"site.css\") + editar_arquivo.",
    };
  }

  if (name === "site_estilo") {
    const t = await loadTheme(ctx);
    if (!t.site.css.trim() && !t.site.html.trim()) return { erro: "ainda não há site: use site_modelo primeiro" };
    const { vars, fonts } = styleVars(templateOptions(a));
    if (!Object.keys(vars).length) return { erro: "nenhum valor válido (cores: #hex/rgb()/hsl(); fontes: nome do Google Fonts; raio: número)" };
    const css = setVars(t.site.css, vars);
    const fontList = Array.from(new Set([fonts.titulo, fonts.texto, ...t.site.fonts].filter(Boolean))).slice(0, 6);
    const next = readTheme({ ...t, site: { ...t.site, css, fonts: fontList } });
    if (!(await saveTheme(ctx, next))) return { erro: "não foi possível salvar" };
    return { ok: true, variaveis: readVars(css), fontes: fontList };
  }

  if (name === "site_ligar") {
    const t = await loadTheme(ctx);
    const on = a.ligar !== false;
    if (on && !t.site.html.trim()) return { erro: "o site está vazio: use site_modelo ou escrever_arquivo(\"site.html\") antes" };
    const next = readTheme({ ...t, site: { ...t.site, on }, page: on ? t.page : { ...t.page, on: false } });
    return (await saveTheme(ctx, next)) ? { ok: true, site_ligado: on, agora_aparece: on ? "o site próprio" : "o perfil padrão do dcyou" } : { erro: "não foi possível salvar" };
  }

  /* ---------- perfil ---------- */
  if (name === "mudar_perfil") {
    const patch: Record<string, string> = {};
    if (typeof a.nome === "string") patch.display_name = a.nome.trim().slice(0, 40);
    if (typeof a.bio === "string") patch.bio = a.bio.trim().slice(0, 300);
    if (!Object.keys(patch).length) return { erro: "nada para mudar (use nome e/ou bio)" };
    const { error } = await ctx.db.from("profiles").update(patch).eq("id", ctx.userId);
    if (error) return { erro: "não foi possível salvar" };
    ctx.profile = { ...ctx.profile, ...patch };
    return { ok: true, mudou: Object.keys(patch) };
  }

  if (name === "usar_anexo") {
    const n = Math.round(num(a.numero) ?? 0);
    const url = ctx.attachments[n - 1];
    if (!url || !safeMediaUrl(url)) return { erro: `não existe o anexo ${n} (há ${ctx.attachments.length})` };
    const dest = String(a.destino ?? "");
    if (dest === "site") return { ok: true, url, uso: `<img src="${url}" alt="">  ou no CSS: background-image: url("${url}")` };
    if (dest === "foto" || dest === "capa") {
      const patch = dest === "foto" ? { avatar_url: url } : { banner_url: url };
      const { error } = await ctx.db.from("profiles").update(patch).eq("id", ctx.userId);
      if (error) return { erro: "não foi possível salvar" };
      ctx.profile = { ...ctx.profile, ...patch };
      return { ok: true, usado_como: dest, url };
    }
    if (dest === "fundo") {
      const t = await loadTheme(ctx);
      return (await saveTheme(ctx, { ...t, background: url })) ? { ok: true, usado_como: "fundo do perfil padrão", url } : { erro: "não foi possível salvar" };
    }
    if (dest === "capa_filme" || dest === "capa_livro" || dest === "capa_jogo") {
      const table = dest === "capa_filme" ? "movies" : dest === "capa_livro" ? "books" : "games";
      const titulo = String(a.titulo ?? "").trim();
      if (!titulo) return { erro: "diga o título do item" };
      const { data: rows } = await ctx.db.from(table).select("id, title, cover").eq("profile_id", ctx.userId).ilike("title", `%${titulo.replace(/[%_]/g, "")}%`).limit(2);
      if (!rows?.length) return { erro: `"${titulo}" não está na estante` };
      const { error } = await ctx.db.from(table).update({ cover: url }).eq("id", rows[0].id);
      if (!error) ctx.undo.push({ t: table, op: "update", id: rows[0].id, values: { cover: rows[0].cover ?? null } });
      return error ? { erro: "não foi possível salvar" } : { ok: true, capa_de: rows[0].title };
    }
    return { erro: "destino deve ser foto, capa, fundo, site, capa_filme, capa_livro ou capa_jogo" };
  }

  if (name === "mudar_visual") {
    let t = await loadTheme(ctx);
    const changed: string[] = [];
    const set = <K extends keyof Theme>(k: K, v: Theme[K] | undefined, label: string) => { if (v !== undefined) { t = { ...t, [k]: v }; changed.push(label); } };

    const preset = PRESETS.find((p) => p.id === a.tema_pronto);
    if (preset) { t = { ...t, ...preset.theme }; changed.push(`tema pronto ${preset.id}`); }
    set("mode", oneOf(a.tema_base, MODES) as Theme["mode"], "tema base");
    if (typeof a.cor_destaque === "string" && HEX.test(a.cor_destaque)) set("accent", a.cor_destaque, "cor de destaque");
    if (a.cores_personalizadas === false) set("custom", { ...t.custom, on: false }, "cores personalizadas (desligadas)");
    else if (asObj(a.cores_personalizadas)) {
      const c = asObj(a.cores_personalizadas)!;
      const pickHex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);
      set("custom", { on: true, bg: pickHex(c.fundo, t.custom.bg), card: pickHex(c.cartao, t.custom.card), text: pickHex(c.texto, t.custom.text) }, "cores personalizadas");
    }
    set("nameFont", oneOf(a.fonte_nome, NAME_FONTS) as Theme["nameFont"], "fonte do nome");
    set("bodyFont", oneOf(a.fonte_texto, BODY_FONTS) as Theme["bodyFont"], "fonte do texto");
    set("nameFx", oneOf(a.efeito_nome, NAME_FX) as Theme["nameFx"], "efeito do nome");
    set("nameSize", num(a.tamanho_nome), "tamanho do nome");
    if (a.fonte_nome_google !== undefined || a.fonte_texto_google !== undefined || Array.isArray(a.fontes_extras)) {
      const nf = a.fonte_nome_google === "" ? "" : fontName(a.fonte_nome_google) || t.fonts.name;
      const bf = a.fonte_texto_google === "" ? "" : fontName(a.fonte_texto_google) || t.fonts.body;
      const ex = Array.isArray(a.fontes_extras) ? a.fontes_extras.map(fontName).filter(Boolean) : t.fonts.extra;
      set("fonts", { name: nf, body: bf, extra: ex }, "fontes do Google");
    }
    set("avatarShape", oneOf(a.formato_foto, ["circle", "rounded", "square"]) as Theme["avatarShape"], "formato da foto");
    set("layout", oneOf(a.layout, ["split", "split-right", "center"]) as Theme["layout"], "layout");
    set("radius", num(a.arredondamento), "arredondamento");
    set("glass", num(a.opacidade_cartao), "opacidade do cartão");
    set("blur", num(a.desfoque), "desfoque");
    set("storm", typeof a.raios_tempestade === "boolean" ? a.raios_tempestade : undefined, "raios");
    set("particles", oneOf(a.particulas, PARTICLES) as Theme["particles"], "partículas");
    set("cursor", oneOf(a.rastro_cursor, CURSORS) as Theme["cursor"], "rastro do cursor");
    set("pointer", oneOf(a.ponteiro, POINTERS) as Theme["pointer"], "ponteiro");
    if (a.cor_rastro === "" || (typeof a.cor_rastro === "string" && HEX.test(a.cor_rastro))) set("cursorColor", a.cor_rastro as string, "cor do rastro");
    set("bgOpacity", num(a.opacidade_fundo), "opacidade do fundo");
    set("grain", typeof a.granulado === "boolean" ? a.granulado : undefined, "granulado");
    set("defaultTab", oneOf(a.aba_inicial, ["mural", "estante"]) as Theme["defaultTab"], "aba inicial");
    set("gate", typeof a.tela_de_entrada === "boolean" ? a.tela_de_entrada : undefined, "tela de entrada");
    set("gateText", typeof a.texto_tela_entrada === "string" ? a.texto_tela_entrada : undefined, "texto da tela de entrada");
    set("showBanner", typeof a.mostrar_capa === "boolean" ? a.mostrar_capa : undefined, "mostrar capa");
    set("bannerHeight", num(a.altura_capa), "altura da capa");
    set("status", typeof a.status_emoji === "string" ? a.status_emoji : undefined, "status");
    set("tag", typeof a.tag === "string" ? a.tag : undefined, "tag");
    set("quote", typeof a.frase === "string" ? a.frase : undefined, "frase");
    if (Array.isArray(a.insignias)) set("badges", a.insignias.filter((b): b is string => typeof b === "string"), "insígnias");
    if (Array.isArray(a.links)) {
      const links = (a.links as Record<string, unknown>[])
        .map((l) => ({ type: oneOf(l?.tipo, NETWORKS) ?? "site", url: String(l?.url ?? "").trim() }))
        .filter((l) => /^(https?:\/\/|mailto:)/i.test(l.url) || (l.type === "email" && l.url.includes("@")));
      set("links", links, "links");
    }
    if (asObj(a.musica)) {
      const m = asObj(a.musica)!;
      set("music", {
        ...t.music,
        title: typeof m.titulo === "string" ? m.titulo : t.music.title,
        artist: typeof m.artista === "string" ? m.artista : t.music.artist,
        spotify: typeof m.spotify === "string" && (m.spotify === "" || /^https:\/\/open\.spotify\.com\//.test(m.spotify)) ? m.spotify : t.music.spotify,
        audio: m.remover_audio === true ? "" : t.music.audio,
      }, "música");
    }
    if (a.remover_imagem_de_fundo === true) set("background", "", "imagem de fundo (removida)");
    if (asObj(a.esconder)) {
      const h = asObj(a.esconder)!;
      const b = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
      set("hide", { followers: b(h.seguidores, t.hide.followers), likes: b(h.curtidas, t.hide.likes), visits: b(h.visitas, t.hide.visits), postLikes: b(h.curtidas_posts, t.hide.postLikes), comments: b(h.comentarios, t.hide.comments) }, "contadores escondidos");
    }
    if (!changed.length) return { erro: "nenhuma opção válida; veja os valores permitidos na descrição" };
    const next = readTheme(t);
    const ok = await saveTheme(ctx, next);
    if (!ok) return { erro: "não foi possível salvar" };
    return {
      ok: true, mudou: changed,
      ...(next.site.on ? { aviso: "o site próprio está LIGADO: essas opções mudam o perfil padrão, que não aparece agora. Para mudar o site, use site_estilo/editar_arquivo (ou site_ligar false para voltar ao perfil padrão)." } : {}),
    };
  }

  return { erro: `ação desconhecida: ${name}` };
}

/* =========================== declarações para o Gemini =========================== */

const S = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });
const FILE_PARAM = S("site.html | site.css | site.js (site próprio) ou perfil.css (CSS extra do perfil padrão)", { enum: FILES });
const CORES = {
  type: "object",
  description: "cores (#hex, rgb() ou hsl())",
  properties: { fundo: S("fundo da página"), superficie: S("fundo de cartões/blocos"), texto: S("texto principal"), suave: S("texto secundário"), destaque: S("cor principal de destaque"), destaque2: S("segunda cor de destaque (degradês)") },
};
const FONTES = { type: "object", description: "fontes do Google Fonts (nome exato)", properties: { titulos: S("fonte dos títulos, ex.: Bebas Neue"), textos: S("fonte dos textos, ex.: Inter") } };

export const PROFILE_TOOL_DECLARATIONS = [
  {
    name: "ver_perfil",
    description: "Mostra como o perfil está agora: site próprio (ligado? modelo, tamanhos dos arquivos, cores), perfil padrão, links, música, anexos da conversa.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "site_modelo",
    description: "Cria (ou troca) o SITE PRÓPRIO a partir de um modelo profissional já ligado aos dados do perfil, personalizando cores, fontes, cantos e textos de uma vez. É o jeito mais rápido e bonito de fazer landing page, portfólio, link na bio, estilo rede social, página gamer ou blog. Já deixa o site no ar.",
    parameters: {
      type: "object",
      properties: {
        modelo: S("qual modelo", { enum: TEMPLATE_LIST.map((x) => x.id) }),
        cores: CORES,
        fontes: FONTES,
        raio: { type: "integer", description: "arredondamento dos cantos em px (0 a 40)" },
        textos: { type: "object", description: "textos dos espaços do modelo (todos opcionais): titulo, subtitulo, sobre, chamada, rotulo, titulo_sobre, trabalhos, faixa, logo", properties: { titulo: S(""), subtitulo: S(""), sobre: S(""), chamada: S(""), rotulo: S(""), titulo_sobre: S(""), trabalhos: S(""), faixa: S(""), logo: S("") } },
        ligar: { type: "boolean", description: "false = salva sem mostrar ainda" },
      },
      required: ["modelo"],
    },
  },
  {
    name: "site_estilo",
    description: "Troca cores, fontes (qualquer uma do Google Fonts) e cantos do site próprio mexendo nas variáveis do bloco dcyou:vars. Use para qualquer pedido de cor/fonte no site.",
    parameters: { type: "object", properties: { cores: CORES, fontes: FONTES, raio: { type: "integer", description: "px" } } },
  },
  {
    name: "site_ligar",
    description: "Liga (mostra) ou desliga o site próprio. Desligado, o perfil volta para o layout padrão do dcyou (o site continua salvo).",
    parameters: { type: "object", properties: { ligar: { type: "boolean" } }, required: ["ligar"] },
  },
  {
    name: "ler_arquivo",
    description: "Lê um arquivo de código do perfil inteiro. Use SEMPRE antes de editar_arquivo para copiar os trechos exatos.",
    parameters: { type: "object", properties: { arquivo: FILE_PARAM }, required: ["arquivo"] },
  },
  {
    name: "editar_arquivo",
    description: "Edita um arquivo trocando trechos exatos (como um editor de código): cada edição tem buscar (texto exato que já existe, único no arquivo) e trocar (o novo texto). buscar vazio = acrescenta no fim. Prefira várias edições pequenas a reescrever tudo. Erros de sintaxe impedem salvar e voltam explicados.",
    parameters: {
      type: "object",
      properties: {
        arquivo: FILE_PARAM,
        edicoes: { type: "array", items: { type: "object", properties: { buscar: S("trecho exato atual"), trocar: S("novo trecho") }, required: ["buscar", "trocar"] } },
      },
      required: ["arquivo", "edicoes"],
    },
  },
  {
    name: "escrever_arquivo",
    description: "Escreve um arquivo inteiro (substitui tudo). Use para criar um site do zero (site.html + site.css + site.js) ou reescrever por completo. Erros de sintaxe impedem salvar e voltam explicados.",
    parameters: {
      type: "object",
      properties: { arquivo: FILE_PARAM, conteudo: S("conteúdo completo do arquivo"), ligar: { type: "boolean", description: "só para site.html: mostrar o site próprio" } },
      required: ["arquivo", "conteudo"],
    },
  },
  {
    name: "mudar_perfil",
    description: "Muda o nome de exibição (até 40 letras) e/ou a bio (até 300). Vale para o site próprio e para o perfil padrão.",
    parameters: { type: "object", properties: { nome: S("nome de exibição"), bio: S("texto da bio") } },
  },
  {
    name: "usar_anexo",
    description: "Usa uma imagem que a pessoa anexou na conversa. destino: foto (foto de perfil), capa (banner), fundo (fundo do perfil padrão), site (só devolve o link para usar dentro do site próprio), capa_filme/capa_livro/capa_jogo (capa de um item da estante; precisa do titulo).",
    parameters: {
      type: "object",
      properties: {
        numero: { type: "integer", description: "1 = primeiro anexo da conversa, 2 = segundo…" },
        destino: S("onde usar", { enum: ["foto", "capa", "fundo", "site", "capa_filme", "capa_livro", "capa_jogo"] }),
        titulo: S("título do item da estante (só para capa_*)"),
      },
      required: ["numero", "destino"],
    },
  },
  {
    name: "mudar_visual",
    description: "Muda o visual do PERFIL PADRÃO do dcyou (quando não há site próprio ligado) e dados que valem para os dois (tag, frase, links, música, esconder números). Mande só os campos que quer mudar. Cores em #rrggbb.",
    parameters: {
      type: "object",
      properties: {
        tema_pronto: S("visual pronto do perfil padrão", { enum: PRESETS.map((p) => p.id) }),
        tema_base: S("paleta: pergaminho (claro bege), abismo (escuro quente), cinza, sangue (escuro vermelho), neon (escuro rosa), minimal (branco), editorial (creme), blurple (escuro tipo Discord)", { enum: MODES }),
        cor_destaque: S("#rrggbb"),
        cores_personalizadas: { type: "object", description: "cores próprias da página", properties: { fundo: S("#rrggbb"), cartao: S("#rrggbb"), texto: S("#rrggbb") } },
        fonte_nome: S("letra pronta do nome", { enum: NAME_FONTS }),
        fonte_texto: S("letra pronta dos textos", { enum: BODY_FONTS }),
        fonte_nome_google: S("QUALQUER fonte do Google Fonts para o nome, nome exato (ex.: Poppins, Bebas Neue). Vazio tira."),
        fonte_texto_google: S("QUALQUER fonte do Google Fonts para os textos. Vazio tira."),
        fontes_extras: { type: "array", items: { type: "string" }, description: "até 4 fontes do Google para usar no perfil.css" },
        efeito_nome: S("efeito do nome", { enum: NAME_FX }),
        tamanho_nome: { type: "integer", description: "26 a 72" },
        formato_foto: S("circle, rounded ou square", { enum: ["circle", "rounded", "square"] }),
        layout: S("split, split-right, center", { enum: ["split", "split-right", "center"] }),
        arredondamento: { type: "integer", description: "0 a 36" },
        opacidade_cartao: { type: "integer", description: "40 a 100" },
        desfoque: { type: "integer", description: "0 a 20" },
        raios_tempestade: { type: "boolean" },
        particulas: S("ash, snow, stars, rain, petals, none", { enum: PARTICLES }),
        rastro_cursor: S("none, sparkle, glow, comet, hearts", { enum: CURSORS }),
        ponteiro: S("normal, dot, ring, cross", { enum: POINTERS }),
        cor_rastro: S("#rrggbb ou vazio"),
        opacidade_fundo: { type: "integer", description: "0 a 100" },
        granulado: { type: "boolean" },
        aba_inicial: S("mural ou estante", { enum: ["mural", "estante"] }),
        tela_de_entrada: { type: "boolean" },
        texto_tela_entrada: S("até 60 letras"),
        mostrar_capa: { type: "boolean" },
        altura_capa: { type: "integer", description: "90 a 280" },
        status_emoji: S("1 emoji"),
        tag: S("até 30 letras"),
        frase: S("até 160 letras"),
        insignias: { type: "array", items: { type: "string" }, description: "até 8 (substitui)" },
        links: { type: "array", description: "substitui a lista de redes", items: { type: "object", properties: { tipo: S("rede", { enum: NETWORKS }), url: S("link completo https://…") }, required: ["url"] } },
        musica: { type: "object", properties: { titulo: S(""), artista: S(""), spotify: S("link https://open.spotify.com/… ou vazio"), remover_audio: { type: "boolean" } } },
        remover_imagem_de_fundo: { type: "boolean" },
        esconder: { type: "object", properties: { seguidores: { type: "boolean" }, curtidas: { type: "boolean" }, visitas: { type: "boolean" }, curtidas_posts: { type: "boolean" }, comentarios: { type: "boolean" } } },
      },
    },
  },
];
