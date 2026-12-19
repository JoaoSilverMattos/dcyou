/**
 * SITE PRÓPRIO — o perfil vira um site completo (HTML + CSS + JS) feito pela pessoa
 * ou pelo assistente, rodando ISOLADO num iframe:
 *  - sandbox="allow-scripts" SEM allow-same-origin → origem opaca: não lê cookies/login
 *    do dcyou, não mexe na página de fora, não abre pop-up, não envia formulário;
 *  - CSP no próprio documento: não manda dados para fora (connect-src 'none'),
 *    imagens só de hosts conhecidos, scripts só inline ou de CDNs conhecidas;
 *  - o CSS do dcyou não entra lá dentro (e o do site não sai): escreve-se CSS normal
 *    de site (body, :root, h1…) e funciona do jeito esperado.
 * Um "runtime" (window.dcyou) entrega os dados do perfil e desenha peças prontas
 * (posts, estante, links, música, galeria) a partir de atributos data-dcyou.
 * Ações sociais (seguir, curtir, mural…) abrem os painéis nativos do dcyou.
 *
 * Arquivo compartilhado (servidor monta para visitantes; a tela do dono remonta ao editar).
 */

export type SiteFiles = { on: boolean; html: string; css: string; js: string; fonts: string[]; template: string };
export const SITE_MAX = { html: 60000, css: 40000, js: 40000 } as const;
export const EMPTY_SITE: SiteFiles = { on: false, html: "", css: "", js: "", fonts: [], template: "" };

const fontName = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  return /^[A-Za-z0-9 ]{2,40}$/.test(s) ? s : "";
};

export function readSite(raw: unknown): SiteFiles {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    on: !!s.on,
    html: str(s.html, SITE_MAX.html),
    css: str(s.css, SITE_MAX.css),
    js: str(s.js, SITE_MAX.js),
    fonts: Array.isArray(s.fonts) ? Array.from(new Set(s.fonts.map(fontName).filter(Boolean))).slice(0, 6) : [],
    template: str(s.template, 30),
  };
}

/** Modelos (só nomes; o conteúdo fica em siteTemplates.ts, carregado sob demanda). */
export const TEMPLATE_LIST = [
  { id: "landing", nome: "Landing pessoal", desc: "Página de apresentação moderna: topo grande com foto, números, sobre, favoritos da estante, posts e contato." },
  { id: "portfolio", nome: "Portfólio", desc: "Para mostrar trabalhos: galeria das fotos do mural, projetos em cards, sobre e contato. Visual editorial claro." },
  { id: "links", nome: "Link na bio", desc: "Cartão central estilo Linktree: foto, bio, botões de redes, música e último post, fundo animado." },
  { id: "social", nome: "Rede social", desc: "Estilo Facebook: capa, foto, botões seguir/curtir, abas, coluna de apresentação, feed de posts no meio e fotos ao lado." },
  { id: "gamer", nome: "Gamer", desc: "Visual neon/HUD: título glitch, painel de números, biblioteca de jogos com filtros, log de posts e redes." },
  { id: "diario", nome: "Diário / blog", desc: "Minimalista, tipografia serifada, posts como textos de blog, estante de livros e filmes." },
] as const;
export type TemplateId = (typeof TEMPLATE_LIST)[number]["id"];

/* ---------- dados do perfil que o site recebe ---------- */

export type SiteItem = { titulo: string; capas: string[]; status: string; nota: number | null; favorito: boolean; ano?: number | null; autor?: string; horas?: number };
export type SitePost = { id: string; tipo: string; texto: string; imagem: string | null; musica: { titulo: string; artista: string } | null; data: string; curtidas: number | null; comentarios: number | null; fixado: boolean };
export type SiteData = {
  perfil: {
    nome: string; usuario: string; bio: string; foto: string; capa: string; tag: string; frase: string; status: string; cor: string;
    seguidores: number | null; seguindo: number; curtidas: number | null; visitas: number | null; membro_desde: string; url: string;
    links: { tipo: string; rotulo: string; url: string; icone: string }[];
    musica: { titulo: string; artista: string } | null;
    carteira: boolean;
  };
  posts: SitePost[];
  estante: { jogos: SiteItem[]; livros: SiteItem[]; filmes: SiteItem[] };
  totais: { jogos: number; livros: number; filmes: number; zerados: number; horas: number };
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "" : n.toLocaleString("pt-BR"));

/** {{nome}} {{bio}} {{foto}}… dentro do HTML do site (valores já escapados). */
export function fillPlaceholders(html: string, d: SiteData): string {
  const p = d.perfil;
  const map: Record<string, string> = {
    nome: p.nome || p.usuario, usuario: p.usuario, bio: p.bio, foto: p.foto, capa: p.capa, tag: p.tag, frase: p.frase, status: p.status,
    seguidores: fmt(p.seguidores), curtidas: fmt(p.curtidas), visitas: fmt(p.visitas), membro_desde: p.membro_desde, ano: String(new Date().getFullYear()),
  };
  return html.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k: string) => (k.toLowerCase() in map ? esc(map[k.toLowerCase()]) : m));
}

/* ---------- segurança do documento ---------- */

const IMG_HOSTS = [
  "https://upload.wikimedia.org", "https://*.mzstatic.com", "https://covers.openlibrary.org", "https://cdn.discordapp.com", "https://media.discordapp.net",
  "https://*.steamstatic.com", "https://lh3.googleusercontent.com", "https://api.dicebear.com", "https://images.unsplash.com", "https://plus.unsplash.com",
  "https://i.imgur.com", "https://cdn.jsdelivr.net", "https://i.scdn.co", "https://i.ytimg.com", "https://media.giphy.com", "https://media.tenor.com",
];

export function siteCsp(supabaseUrl: string) {
  return [
    "default-src 'none'",
    "script-src 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
    "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
    "font-src data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
    `img-src data: blob: ${supabaseUrl} ${IMG_HOSTS.join(" ")}`,
    `media-src data: blob: ${supabaseUrl}`,
    "connect-src 'none'",
    "worker-src blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");
}

/** Se a pessoa mandou um documento inteiro (<html><head>…<body>), separa cabeça e corpo. */
function splitDocument(html: string) {
  if (!/<body[\s>]/i.test(html)) return { head: "", body: html };
  const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "")
    .replace(/<meta[^>]*http-equiv[^>]*>/gi, "")
    .replace(/<meta[^>]*charset[^>]*>/gi, "")
    .replace(/<meta[^>]*viewport[^>]*>/gi, "")
    .replace(/<base[^>]*>/gi, "");
  const body = html.match(/<body[^>]*>([\s\S]*?)(?:<\/body>|$)/i)?.[1] ?? html;
  return { head, body };
}

/* ---------- estilos base (especificidade zero: qualquer CSS do site vence) ---------- */

const BASE_CSS = `:where(*,*::before,*::after){box-sizing:border-box}
:where(html){-webkit-text-size-adjust:100%;scroll-behavior:smooth}
:where(body){margin:0;min-height:100vh;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
:where(img,video,svg,canvas){max-width:100%}
:where(img){height:auto}
:where(button){font:inherit;cursor:pointer}
:where(a){color:inherit}
:where([data-dcyou-acao]){cursor:pointer}
:where(.dc-posts,.dc-capas,.dc-galeria,.dc-links){display:grid;gap:14px}
:where(.dc-capas){grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}
:where(.dc-galeria){grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
:where(.dc-icones){display:flex;flex-wrap:wrap;gap:10px}
:where(.dc-post){display:flex;flex-direction:column;gap:10px}
:where(.dc-post-topo,.dc-post-acoes){display:flex;gap:10px;align-items:center}
:where(.dc-post-topo){justify-content:space-between;font-size:13px;opacity:.75}
:where(.dc-post-autor){display:flex;gap:10px;align-items:center}
:where(.dc-post-autor-foto){width:40px;height:40px;border-radius:50%;object-fit:cover}
:where(.dc-post-autor-txt){display:flex;flex-direction:column;line-height:1.2}
:where(.dc-post-autor-txt time){font-size:12px;opacity:.7}
:where(.dc-post-texto){margin:0;white-space:pre-line;overflow-wrap:anywhere}
:where(.dc-post-img){width:100%;border-radius:12px;object-fit:cover;cursor:zoom-in}
:where(.dc-post-musica){display:flex;flex-direction:column;padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.12)}
:where(.dc-post-acoes button){background:none;border:1px solid rgba(127,127,127,.35);color:inherit;border-radius:999px;padding:5px 12px;font-size:13px}
:where(.dc-foto){margin:0;position:relative;overflow:hidden;border-radius:12px}
:where(.dc-foto img){width:100%;aspect-ratio:1;object-fit:cover;display:block;cursor:zoom-in}
:where(.dc-foto figcaption){font-size:13px;padding:6px 2px}
:where(.dc-capa){position:relative;min-width:0}
:where(.dc-capa-img){position:relative;aspect-ratio:2/3;overflow:hidden;border-radius:10px;background:rgba(127,127,127,.15)}
:where(.dc-capa-img img){width:100%;height:100%;object-fit:cover;display:block}
:where(.dc-capa-ph){display:grid;place-items:center;height:100%;padding:8px;text-align:center;font-size:12px;opacity:.8}
:where(.dc-capa-fav){position:absolute;top:6px;right:6px;font-size:13px;color:#ff4d6d;text-shadow:0 1px 4px #000}
:where(.dc-capa-info){display:flex;flex-direction:column;gap:1px;margin-top:6px;font-size:13px;line-height:1.3}
:where(.dc-capa-titulo){font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:where(.dc-capa-meta,.dc-capa-status){opacity:.7;font-size:12px}
:where(.dc-link){display:flex;align-items:center;justify-content:center;gap:10px;padding:12px 16px;border-radius:12px;text-decoration:none;border:1px solid rgba(127,127,127,.35)}
:where(.dc-icone){display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid rgba(127,127,127,.35)}
:where(.dc-link-icone){width:20px;height:20px}
:where(.dc-musica){display:flex;align-items:center;gap:12px}
:where(.dc-musica-disco){width:46px;height:46px;flex:none;border-radius:50%;background:repeating-radial-gradient(circle,#111 0 2px,#2a2a2a 3px 4px);animation:dc-girar 4s linear infinite}
:where(.dc-musica-info){display:flex;flex-direction:column;min-width:0}
:where(.dc-musica-play){margin-left:auto;border:0;border-radius:999px;padding:8px 14px}
:where(.dc-vazio){opacity:.6;font-style:italic;margin:0}
:where(.dc-lightbox){position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.9);display:grid;place-items:center;padding:24px;cursor:zoom-out}
:where(.dc-lightbox img){max-width:100%;max-height:100%;border-radius:12px}
@keyframes dc-girar{to{transform:rotate(360deg)}}`;

/* ---------- runtime (roda dentro do site) ---------- */

const RUNTIME = String.raw`(function(){
/* o site roda isolado: o navegador proíbe armazenamento e cookies. Em vez de quebrar,
   localStorage/sessionStorage/cookie passam a funcionar em memória (enquanto a página está aberta). */
try{var mem=function(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}};
["localStorage","sessionStorage"].forEach(function(n){var ok=false;try{ok=!!window[n]}catch(e){}if(!ok)try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(e){}});
try{void document.cookie}catch(e){var c="";Object.defineProperty(document,"cookie",{get:function(){return c},set:function(v){c=String(v).split(";")[0]},configurable:true})}}catch(e){}
})();
(function(){
"use strict";
var D=window.DCYOU||{},P=D.perfil||{},E=D.estante||{jogos:[],livros:[],filmes:[]},POSTS=D.posts||[],T=D.totais||{jogos:0,livros:0,filmes:0,zerados:0,horas:0};
function send(m){try{m.dc=1;parent.postMessage(m,"*")}catch(e){}}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function num(n){return n==null?"":Number(n).toLocaleString("pt-BR")}
function quando(iso){var t=new Date(iso).getTime();if(!t)return"";var s=(Date.now()-t)/1e3;if(s<60)return"agora";if(s<3600)return"há "+Math.floor(s/60)+" min";if(s<86400)return"há "+Math.floor(s/3600)+" h";if(s<604800)return"há "+Math.floor(s/86400)+" d";return new Date(t).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"})}
var ROT={pensamento:"Pensamento",foto:"Foto",diario:"Diário",musica:"Música",texto:"Texto"};
var ST={assistido:"Assistido",assistindo:"Assistindo",quero:"Na lista",abandonado:"Abandonado",lido:"Lido",lendo:"Lendo",jogando:"Jogando",zerado:"Zerado",biblioteca:"Na biblioteca"};
function opt(el,k,d){var v=el.getAttribute("data-"+k);return v==null||v===""?d:v}
function vazio(el,msg){el.innerHTML='<p class="dc-vazio">'+esc(opt(el,"vazio",msg))+"</p>"}
function img(srcs,alt,cls){srcs=(srcs||[]).filter(Boolean);if(!srcs.length)return"";return'<img class="'+(cls||"")+'" src="'+esc(srcs[0])+'" data-alt-srcs="'+esc(srcs.slice(1).join(" "))+'" alt="'+esc(alt||"")+'" loading="lazy" decoding="async">'}
function autor(p){return'<header class="dc-post-autor">'+(P.foto?'<img class="dc-post-autor-foto" src="'+esc(P.foto)+'" alt="">':"")+'<div class="dc-post-autor-txt"><b>'+esc(P.nome)+'</b><time datetime="'+esc(p.data)+'">'+esc(quando(p.data))+(p.fixado?" · fixado":"")+"</time></div></header>"}
function postHtml(p,comAutor){var h='<article class="dc-post dc-post--'+esc(p.tipo)+(p.fixado?" dc-post--fixado":"")+'">';
h+=comAutor?autor(p):'<header class="dc-post-topo"><span class="dc-post-tipo">'+esc(ROT[p.tipo]||p.tipo)+'</span><time class="dc-post-data" datetime="'+esc(p.data)+'">'+esc(quando(p.data))+"</time></header>";
if(p.texto)h+='<p class="dc-post-texto">'+esc(p.texto)+"</p>";
if(p.imagem)h+=img([p.imagem],p.texto?p.texto.slice(0,80):"foto","dc-post-img");
if(p.musica)h+='<div class="dc-post-musica"><b class="dc-post-musica-titulo">'+esc(p.musica.titulo||"Música")+'</b><span class="dc-post-musica-artista">'+esc(p.musica.artista||"")+"</span></div>";
h+='<footer class="dc-post-acoes">';
if(p.curtidas!=null)h+='<button type="button" class="dc-post-curtidas" data-dcyou-acao="mural" title="Curtir no mural">♥ <span>'+num(p.curtidas)+"</span></button>";
if(p.comentarios!=null)h+='<button type="button" class="dc-post-comentarios" data-dcyou-acao="mural" title="Comentar no mural">💬 <span>'+num(p.comentarios)+"</span></button>";
if(p.curtidas==null&&p.comentarios==null)h+='<button type="button" class="dc-post-abrir" data-dcyou-acao="mural">Ver no mural</button>';
return h+"</footer></article>"}
function marca(l,t){return(l||[]).map(function(x){var o={};for(var k in x)o[k]=x[k];o.tipo=t;return o})}
function itens(tipo){if(tipo==="tudo"||!E[tipo])return[].concat(marca(E.filmes,"filme"),marca(E.jogos,"jogo"),marca(E.livros,"livro")).sort(function(a,b){return(b.favorito?1:0)-(a.favorito?1:0)});return marca(E[tipo],{jogos:"jogo",livros:"livro",filmes:"filme"}[tipo])}
function capaHtml(x){var m=[];if(x.ano)m.push(x.ano);if(x.autor)m.push(x.autor);if(x.horas)m.push(x.horas+" h");if(x.nota)m.push("★ "+x.nota);var i=img(x.capas,x.titulo,"");
return'<div class="dc-capa dc-capa--'+esc(x.tipo)+(x.favorito?" dc-capa--favorito":"")+'" title="'+esc(x.titulo)+'"><div class="dc-capa-img">'+(i||'<span class="dc-capa-ph">'+esc(x.titulo)+"</span>")+(x.favorito?'<span class="dc-capa-fav" title="favorito">♥</span>':"")+'</div><div class="dc-capa-info"><span class="dc-capa-titulo">'+esc(x.titulo)+'</span><span class="dc-capa-meta">'+esc(m.join(" · "))+'</span><span class="dc-capa-status">'+esc(ST[x.status]||x.status||"")+"</span></div></div>"}
var R={
posts:function(el){var tipo=opt(el,"tipo",""),lim=+opt(el,"limite",10),au=opt(el,"autor","")==="sim";var l=POSTS.filter(function(p){return!tipo||p.tipo===tipo}).slice(0,lim);if(!l.length)return vazio(el,"Nenhum post ainda.");el.classList.add("dc-posts");el.innerHTML=l.map(function(p){return postHtml(p,au)}).join("")},
galeria:function(el){var lim=+opt(el,"limite",12);var l=POSTS.filter(function(p){return p.imagem}).slice(0,lim);if(!l.length)return vazio(el,"Nenhuma foto ainda.");el.classList.add("dc-galeria");el.innerHTML=l.map(function(p){return'<figure class="dc-foto">'+img([p.imagem],p.texto||"foto","")+(p.texto?"<figcaption>"+esc(p.texto.slice(0,140))+"</figcaption>":"")+"</figure>"}).join("")},
estante:function(el){var tipo=opt(el,"tipo","tudo"),lim=+opt(el,"limite",24),f=opt(el,"filtro","");var l=itens(tipo).filter(function(x){return!f||(f==="favorito"?x.favorito:x.status===f)}).slice(0,lim);if(!l.length)return vazio(el,"Nada na estante ainda.");el.classList.add("dc-capas");el.innerHTML=l.map(capaHtml).join("")},
links:function(el){var l=P.links||[];if(!l.length)return vazio(el,"Sem links ainda.");var ic=opt(el,"estilo","")==="icones";el.classList.add(ic?"dc-icones":"dc-links");el.innerHTML=l.map(function(x){return'<a class="'+(ic?"dc-icone":"dc-link")+" dc-link--"+esc(x.tipo)+'" href="'+esc(x.url)+'" title="'+esc(x.rotulo)+'" aria-label="'+esc(x.rotulo)+'">'+(x.icone?'<img class="dc-link-icone" src="'+esc(x.icone)+'" alt="">':"")+(ic?"":"<span>"+esc(x.rotulo)+"</span>")+"</a>"}).join("")},
musica:function(el){var m=P.musica;if(!m){el.style.display="none";return}el.innerHTML='<div class="dc-musica"><div class="dc-musica-disco"></div><div class="dc-musica-info"><b>'+esc(m.titulo||"Minha música")+"</b><span>"+esc(m.artista||"")+'</span></div><button type="button" class="dc-musica-play" data-dcyou-acao="musica">▶ Ouvir</button></div>'}
};
function valor(k){switch(k){
case"seguidores":case"seguindo":case"curtidas":case"visitas":return P[k]==null?null:num(P[k]);
case"total_posts":return num(POSTS.length);case"total_fotos":return num(POSTS.filter(function(p){return p.imagem}).length);
case"total_jogos":return num(T.jogos);case"total_livros":return num(T.livros);case"total_filmes":return num(T.filmes);
case"jogos_zerados":return num(T.zerados);case"horas_jogadas":return num(T.horas);
case"musica_titulo":return P.musica?P.musica.titulo:null;case"musica_artista":return P.musica?P.musica.artista:null;
case"ano":return String(new Date().getFullYear());
default:var v=P[k];return v==null||v===""||typeof v==="object"?null:String(v)}}
function tem(k){switch(k){
case"posts":return POSTS.length>0;case"fotos":return POSTS.some(function(p){return p.imagem});
case"estante":return T.jogos+T.livros+T.filmes>0;case"jogos":return T.jogos>0;case"livros":return T.livros>0;case"filmes":return T.filmes>0;case"horas":return T.horas>0;
case"links":return(P.links||[]).length>0;case"musica":return!!P.musica;case"carteira":return!!P.carteira;
default:var v=P[k];return!(v==null||v===""||v===false)}}
function erro(e){send({t:"erro",m:String(e&&e.message||e)})}
function cada(sel,root,fn){var l=(root||document).querySelectorAll(sel);for(var i=0;i<l.length;i++)try{fn(l[i])}catch(e){erro(e)}}
var pronto=false,fila=[];
function hidratar(root){
cada("[data-dcyou]",root,function(el){var f=R[el.getAttribute("data-dcyou")];if(f)f(el)});
cada("[data-dcyou-texto]",root,function(el){var v=valor(el.getAttribute("data-dcyou-texto"));if(v==null||v===""){if(!el.hasAttribute("data-manter"))el.style.display="none"}else el.textContent=v});
cada("[data-dcyou-img]",root,function(el){var u=el.getAttribute("data-dcyou-img")==="capa"?P.capa:P.foto;if(!u)return;if(el.tagName==="IMG")el.src=u;else el.style.backgroundImage='url("'+u+'")'});
cada("[data-dcyou-fundo]",root,function(el){var u=el.getAttribute("data-dcyou-fundo")==="foto"?P.foto:P.capa;if(u)el.style.backgroundImage='url("'+u+'")'});
cada("[data-dcyou-se]",root,function(el){var k=el.getAttribute("data-dcyou-se"),neg=k.charAt(0)==="!";if(neg)k=k.slice(1);if(tem(k)===neg)el.style.display="none"});
if(!root||root===document){pronto=true;var f;while((f=fila.shift()))try{f()}catch(e){erro(e)}}}
function zoom(src){if(!src)return;var d=document.createElement("div");d.className="dc-lightbox";d.innerHTML='<img alt="" src="'+esc(src)+'">';d.addEventListener("click",function(){d.remove()});document.body.appendChild(d)}
addEventListener("keydown",function(e){if(e.key==="Escape")cada(".dc-lightbox",document,function(x){x.remove()})});
addEventListener("error",function(e){var t=e.target;
if(t&&t.tagName==="IMG"){var alt=(t.getAttribute("data-alt-srcs")||"").split(" ").filter(Boolean);if(alt.length){t.setAttribute("data-alt-srcs",alt.slice(1).join(" "));t.src=alt[0];return}
if(t.closest&&t.closest(".dc-capa-img")){var ph=document.createElement("span");ph.className="dc-capa-ph";ph.textContent=t.alt||"";t.replaceWith(ph);return}
send({t:"erro",m:"Imagem não carregou: "+(t.currentSrc||t.src||"")});return}
if(t&&t!==window&&t.tagName){if(!t.hasAttribute("data-dc-opcional"))send({t:"erro",m:"Não carregou <"+t.tagName.toLowerCase()+">: "+(t.src||t.href||"")});return}
send({t:"erro",m:String(e.message||"Erro de JavaScript"),l:e.lineno||0})},true);
addEventListener("unhandledrejection",function(e){var r=e.reason;send({t:"erro",m:"Promise: "+String(r&&r.message||r)})});
document.addEventListener("securitypolicyviolation",function(e){send({t:"erro",m:"Bloqueado pela segurança do dcyou: "+(e.blockedURI||"código inline")+" ("+e.effectiveDirective+")"})});
document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;
var a=t.closest("[data-dcyou-acao]");if(a){e.preventDefault();var o=a.getAttribute("data-dcyou-acao");if(o==="topo")scrollTo({top:0,behavior:"smooth"});else send({t:"abrir",o:o});return}
var l=t.closest("a[href]");
if(!l){var z=t.closest(".dc-foto img, .dc-post-img, [data-dcyou-zoom]");if(z)zoom(z.getAttribute("data-dcyou-zoom")||z.currentSrc||z.src);return}
var h=l.getAttribute("href")||"";
if(h.charAt(0)==="#"){e.preventDefault();var id=decodeURIComponent(h.slice(1));var alvo=id&&document.getElementById(id);if(alvo)alvo.scrollIntoView({behavior:"smooth",block:"start"});else scrollTo({top:0,behavior:"smooth"});return}
e.preventDefault();
if(h.charAt(0)==="/"&&h.charAt(1)!=="/")send({t:"ir",u:h});else if(/^(https?:|mailto:)/i.test(h))send({t:"link",u:h})});
document.addEventListener("submit",function(e){e.preventDefault()},true);
var st;addEventListener("scroll",function(){clearTimeout(st);st=setTimeout(function(){send({t:"scroll",y:Math.round(scrollY)})},200)},{passive:true});
if(D.__y)addEventListener("load",function(){scrollTo(0,D.__y)});
window.dcyou={dados:D,perfil:P,posts:POSTS,estante:E,totais:T,render:R,hidratar:hidratar,
abrir:function(o){send({t:"abrir",o:String(o||"perfil")})},link:function(u){send({t:"link",u:String(u)})},
pronto:function(f){if(pronto)f();else fila.push(f)},quando:quando,numero:num,esc:esc,zoom:zoom};
})();`;

/** Monta o documento completo do site (vai no srcdoc do iframe). */
export function buildSiteDoc(site: SiteFiles, data: SiteData, opts: { scrollY?: number } = {}): string {
  const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const { head, body } = splitDocument(fillPlaceholders(site.html, data));
  const json = JSON.stringify({ ...data, __y: opts.scrollY || 0 }).replace(/</g, "\\u003c");
  // 1º a fonte no peso normal (sempre existe); 2º os pesos extras (se a fonte não tiver, só esse link falha)
  const fonts = site.fonts
    .map((f) => {
      const fam = encodeURIComponent(f).replace(/%20/g, "+");
      return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam}&display=swap"><link rel="stylesheet" data-dc-opcional href="https://fonts.googleapis.com/css2?family=${fam}:wght@300;500;600;700;800&display=swap">`;
    })
    .join("");
  const css = site.css.replace(/<\/style/gi, "<\\/style");
  const js = site.js.replace(/<\/script/gi, "<\\/script");
  return [
    "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
    `<meta http-equiv="Content-Security-Policy" content="${siteCsp(supa)}">`,
    `<title>${esc(data.perfil.nome || data.perfil.usuario)}</title>`,
    fonts,
    `<style id="dcyou-base">${BASE_CSS}</style>`,
    `<script>window.DCYOU=${json};</script><script>${RUNTIME}</script>`,
    head,
    `<style id="site-css">${css}</style>`,
    "</head><body>",
    body,
    "<script>dcyou.hidratar()</script>",
    js.trim() ? `<script>${js}\n</script>` : "",
    "</body></html>",
  ].join("");
}

/** Domínios que abrem direto (sem a tela de "você está saindo do dcyou"). */
export const TRUSTED_LINK_HOSTS = [
  "instagram.com", "youtube.com", "youtu.be", "tiktok.com", "x.com", "twitter.com", "twitch.tv", "open.spotify.com", "spotify.com", "github.com",
  "discord.com", "discord.gg", "steamcommunity.com", "store.steampowered.com", "letterboxd.com", "pinterest.com", "linkedin.com", "behance.net",
  "dribbble.com", "soundcloud.com", "livepix.gg", "kick.com", "threads.net", "bsky.app", "reddit.com", "medium.com", "wikipedia.org",
];
