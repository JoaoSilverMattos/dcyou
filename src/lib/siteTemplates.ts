import type { SiteFiles } from "@/lib/site";

/**
 * Modelos de Site próprio. Cada um é um site completo que se liga sozinho aos dados
 * do perfil (atributos data-dcyou) e expõe as cores/fontes num bloco de variáveis
 * no topo do CSS (/* dcyou:vars *\/), que site_estilo troca com segurança.
 */

type Template = { html: string; css: string; js: string; fonts: string[] };

const REVEAL_JS = `// Os blocos aparecem suavemente quando entram na tela
const observador = new IntersectionObserver((itens) => {
  itens.forEach((item) => {
    if (item.isIntersecting) {
      item.target.classList.add("visivel");
      observador.unobserve(item.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll("[data-revelar], .dc-post, .dc-capa, .dc-foto").forEach((el) => {
  el.classList.add("revelar");
  observador.observe(el);
});
`;

const REVEAL_CSS = `.revelar{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s ease}
.revelar.visivel{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.revelar{opacity:1;transform:none;transition:none}}`;

/* =============================== LANDING =============================== */
const landing: Template = {
  fonts: ["Space Grotesk", "Inter"],
  html: `<header class="nav">
  <a class="nav-marca" href="#topo"><img data-dcyou-img="foto" alt=""><span data-dcyou-texto="nome"></span></a>
  <nav class="nav-links">
    <a href="#sobre">Sobre</a>
    <a href="#estante" data-dcyou-se="estante">Estante</a>
    <a href="#posts" data-dcyou-se="posts">Posts</a>
    <a href="#contato">Contato</a>
  </nav>
  <button class="btn btn-sm" data-dcyou-acao="seguir">Seguir</button>
</header>

<main>
  <section class="hero" id="topo">
    <div class="hero-fundo" data-dcyou-fundo="capa"></div>
    <div class="hero-brilho"></div>
    <div class="hero-conteudo">
      <img class="hero-foto" data-dcyou-img="foto" alt="">
      <span class="hero-tag" data-dcyou-texto="tag"></span>
      <h1 class="hero-titulo" data-slot="titulo">{{nome}}</h1>
      <p class="hero-sub" data-slot="subtitulo">{{bio}}</p>
      <div class="hero-botoes">
        <button class="btn" data-dcyou-acao="seguir">Seguir</button>
        <button class="btn btn-vazado" data-dcyou-acao="mural">Ver mural</button>
      </div>
      <ul class="numeros">
        <li data-dcyou-se="seguidores"><b data-dcyou-texto="seguidores"></b><span>seguidores</span></li>
        <li data-dcyou-se="curtidas"><b data-dcyou-texto="curtidas"></b><span>curtidas</span></li>
        <li data-dcyou-se="visitas"><b data-dcyou-texto="visitas"></b><span>visitas</span></li>
      </ul>
    </div>
  </section>

  <section class="secao" id="sobre" data-revelar>
    <p class="secao-rotulo">01 — Sobre</p>
    <h2 class="secao-titulo" data-slot="titulo_sobre">Um pouco sobre mim</h2>
    <p class="sobre-texto" data-slot="sobre">{{bio}}</p>
    <blockquote class="frase" data-dcyou-se="frase"><span data-dcyou-texto="frase"></span></blockquote>
  </section>

  <section class="secao" id="estante" data-dcyou-se="estante" data-revelar>
    <p class="secao-rotulo">02 — Estante</p>
    <h2 class="secao-titulo">O que eu ando curtindo</h2>
    <div class="capas" data-dcyou="estante" data-tipo="tudo" data-limite="12"></div>
    <button class="btn btn-vazado centro" data-dcyou-acao="estante">Ver estante completa</button>
  </section>

  <section class="secao" id="posts" data-dcyou-se="posts" data-revelar>
    <p class="secao-rotulo">03 — Mural</p>
    <h2 class="secao-titulo">Últimos posts</h2>
    <div class="posts" data-dcyou="posts" data-limite="6"></div>
    <button class="btn btn-vazado centro" data-dcyou-acao="mural">Ver tudo e comentar</button>
  </section>

  <section class="secao contato" id="contato" data-revelar>
    <p class="secao-rotulo">04 — Contato</p>
    <h2 class="secao-titulo" data-slot="chamada">Bora conversar?</h2>
    <div class="links" data-dcyou="links"></div>
    <div class="musica" data-dcyou="musica"></div>
    <button class="btn apoiar" data-dcyou-acao="carteira" data-dcyou-se="carteira">💸 Apoiar</button>
  </section>
</main>

<footer class="rodape">
  <span>© <span data-dcyou-texto="ano"></span> <span data-dcyou-texto="nome"></span></span>
  <a href="#topo">voltar ao topo ↑</a>
</footer>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #0b0b10;
  --superficie: #15151d;
  --texto: #f4f3f8;
  --suave: #a3a1b3;
  --destaque: #8b5cf6;
  --destaque-2: #ec4899;
  --raio: 20px;
  --fonte-titulo: "Space Grotesk", system-ui, sans-serif;
  --fonte-texto: "Inter", system-ui, sans-serif;
}
/* /dcyou:vars */

body { background: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); }
h1, h2, h3 { font-family: var(--fonte-titulo); line-height: 1.05; margin: 0; }
a { text-decoration: none; }

/* menu do topo */
.nav { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 20px; padding: 14px clamp(16px, 4vw, 48px); transition: background .3s, border-color .3s; border-bottom: 1px solid transparent; }
.nav.rolou { background: color-mix(in srgb, var(--fundo) 78%, transparent); backdrop-filter: blur(14px); border-color: color-mix(in srgb, var(--texto) 8%, transparent); }
.nav-marca { display: flex; align-items: center; gap: 10px; font-weight: 700; font-family: var(--fonte-titulo); }
.nav-marca img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
.nav-links { display: flex; gap: 24px; margin-left: auto; }
.nav-links a { color: var(--suave); font-size: 14px; transition: color .2s; }
.nav-links a:hover { color: var(--texto); }

/* botões */
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 999px; border: 0; background: linear-gradient(135deg, var(--destaque), var(--destaque-2)); color: #fff; font-weight: 600; box-shadow: 0 10px 30px -10px var(--destaque); transition: transform .2s, box-shadow .2s; }
.btn:hover { transform: translateY(-2px); box-shadow: 0 16px 36px -10px var(--destaque); }
.btn-vazado { background: transparent; color: var(--texto); border: 1px solid color-mix(in srgb, var(--texto) 25%, transparent); box-shadow: none; }
.btn-vazado:hover { border-color: var(--destaque); box-shadow: none; }
.btn-sm { padding: 8px 16px; font-size: 14px; }
.centro { display: flex; margin: 32px auto 0; }

/* topo grande */
.hero { position: relative; min-height: 92vh; display: grid; place-items: center; text-align: center; padding: 90px 20px 70px; overflow: hidden; margin-top: -64px; }
.hero-fundo { position: absolute; inset: 0; background-size: cover; background-position: center; opacity: .32; filter: blur(3px) saturate(1.2); transform: scale(1.06); }
.hero-brilho { position: absolute; inset: 0; background: radial-gradient(55% 55% at 50% 32%, color-mix(in srgb, var(--destaque) 38%, transparent), transparent 70%), linear-gradient(to bottom, transparent 45%, var(--fundo)); }
.hero-conteudo { position: relative; z-index: 1; max-width: 780px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.hero-foto { width: 136px; height: 136px; border-radius: 50%; object-fit: cover; border: 3px solid color-mix(in srgb, var(--texto) 90%, transparent); box-shadow: 0 0 0 8px color-mix(in srgb, var(--destaque) 22%, transparent), 0 24px 60px -12px var(--destaque); animation: flutuar 6s ease-in-out infinite; }
@keyframes flutuar { 50% { transform: translateY(-8px); } }
.hero-tag { padding: 6px 14px; border-radius: 999px; background: color-mix(in srgb, var(--destaque) 20%, transparent); border: 1px solid color-mix(in srgb, var(--destaque) 45%, transparent); font-size: 13px; letter-spacing: .04em; }
.hero-titulo { font-size: clamp(46px, 10vw, 104px); letter-spacing: -.03em; background: linear-gradient(120deg, var(--texto) 35%, var(--destaque-2)); -webkit-background-clip: text; background-clip: text; color: transparent; padding-bottom: .06em; }
.hero-sub { margin: 0; font-size: clamp(16px, 2.2vw, 20px); color: var(--suave); max-width: 580px; white-space: pre-line; }
.hero-botoes { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin-top: 6px; }
.numeros { list-style: none; display: flex; gap: clamp(20px, 5vw, 44px); padding: 0; margin: 22px 0 0; }
.numeros li { display: flex; flex-direction: column; }
.numeros b { font-family: var(--fonte-titulo); font-size: 30px; }
.numeros span { color: var(--suave); font-size: 13px; }

/* seções */
.secao { max-width: 1120px; margin: 0 auto; padding: 100px clamp(16px, 4vw, 48px) 10px; }
.secao-rotulo { margin: 0 0 10px; color: var(--destaque); font-size: 13px; letter-spacing: .14em; text-transform: uppercase; font-weight: 600; }
.secao-titulo { font-size: clamp(30px, 4.4vw, 46px); margin-bottom: 30px; }
.sobre-texto { font-size: clamp(18px, 2.2vw, 22px); color: var(--suave); max-width: 760px; margin: 0; white-space: pre-line; }
.frase { margin: 30px 0 0; padding: 20px 26px; border-left: 3px solid var(--destaque); background: var(--superficie); border-radius: 0 var(--raio) var(--raio) 0; font-style: italic; font-size: 18px; }

/* estante */
.capas { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 20px; }
.dc-capa { transition: transform .25s; }
.dc-capa:hover { transform: translateY(-6px) rotate(-1deg); }
.dc-capa-img { border-radius: calc(var(--raio) * .6); background: var(--superficie); box-shadow: 0 14px 30px -14px #000; }
.dc-capa-meta, .dc-capa-status { color: var(--suave); }

/* posts */
.posts { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; }
.dc-post { background: var(--superficie); border: 1px solid color-mix(in srgb, var(--texto) 7%, transparent); border-radius: var(--raio); padding: 20px; }
.dc-post-topo { color: var(--suave); text-transform: uppercase; letter-spacing: .06em; font-size: 12px; }
.dc-post-img { border-radius: calc(var(--raio) * .6); max-height: 360px; }
.dc-post-acoes { margin-top: auto; }
.dc-post-acoes button { color: var(--suave); border-color: color-mix(in srgb, var(--texto) 15%, transparent); }

/* contato */
.links { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.dc-link { justify-content: flex-start; background: var(--superficie); border: 1px solid color-mix(in srgb, var(--texto) 10%, transparent); border-radius: var(--raio); padding: 16px 18px; font-weight: 600; transition: border-color .2s, transform .2s; }
.dc-link:hover { border-color: var(--destaque); transform: translateY(-2px); }
.dc-link-icone { filter: invert(1); }
.musica { margin-top: 24px; }
.dc-musica { padding: 16px; background: var(--superficie); border-radius: var(--raio); }
.dc-musica-info span { color: var(--suave); font-size: 14px; }
.dc-musica-play { background: var(--destaque); color: #fff; }
.apoiar { margin-top: 24px; }

.rodape { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; max-width: 1120px; margin: 90px auto 0; padding: 28px clamp(16px, 4vw, 48px); color: var(--suave); font-size: 13px; border-top: 1px solid color-mix(in srgb, var(--texto) 8%, transparent); }

${REVEAL_CSS}

@media (max-width: 720px) {
  .nav-links { display: none; }
  .hero { min-height: auto; padding-top: 110px; }
}
`,
  js: `${REVEAL_JS}
// O menu do topo ganha fundo depois que a página rola
const menu = document.querySelector(".nav");
addEventListener("scroll", () => menu.classList.toggle("rolou", scrollY > 30), { passive: true });
`,
};

/* =============================== PORTFÓLIO =============================== */
const portfolio: Template = {
  fonts: ["Syne", "DM Sans"],
  html: `<header class="topo">
  <a href="#inicio" class="marca"><span data-dcyou-texto="nome"></span><i>●</i></a>
  <nav class="menu">
    <a href="#trabalhos">Trabalhos</a>
    <a href="#projetos">Projetos</a>
    <a href="#sobre">Sobre</a>
    <a href="#contato" class="menu-cta">Contato</a>
  </nav>
</header>

<section class="intro" id="inicio">
  <div class="intro-texto">
    <p class="rotulo" data-slot="rotulo">Portfólio</p>
    <h1 class="intro-titulo" data-slot="titulo">Oi, eu sou {{nome}}.</h1>
    <p class="intro-sub" data-slot="subtitulo">{{bio}}</p>
    <div class="acoes">
      <a class="botao" href="#trabalhos">Ver trabalhos →</a>
      <button class="botao botao-linha" data-dcyou-acao="seguir">Seguir</button>
    </div>
  </div>
  <figure class="intro-foto"><img data-dcyou-img="foto" alt=""><figcaption data-dcyou-texto="tag"></figcaption></figure>
</section>

<div class="faixa"><div class="faixa-trilho" data-slot="faixa">Design ✦ Criatividade ✦ Projetos ✦ Ideias ✦ Design ✦ Criatividade ✦ Projetos ✦ Ideias ✦</div></div>

<section class="bloco" id="trabalhos" data-revelar>
  <header class="bloco-topo"><h2>Trabalhos</h2><p data-slot="trabalhos">Imagens publicadas no meu mural.</p></header>
  <div class="galeria" data-dcyou="galeria" data-limite="12" data-vazio="Publique fotos no mural do dcyou e elas aparecem aqui."></div>
</section>

<section class="bloco" id="projetos" data-revelar>
  <header class="bloco-topo"><h2>Projetos</h2><p>Alguns destaques.</p></header>
  <div class="projetos">
    <article class="projeto"><span class="projeto-num">01</span><h3>Nome do projeto</h3><p>Uma ou duas frases sobre o que você fez e o resultado.</p><span class="projeto-tags">Design · 2026</span></article>
    <article class="projeto"><span class="projeto-num">02</span><h3>Outro projeto</h3><p>O desafio, as ferramentas e o que você aprendeu.</p><span class="projeto-tags">Branding · 2025</span></article>
    <article class="projeto"><span class="projeto-num">03</span><h3>Mais um projeto</h3><p>Números, prêmios ou links que mostram o valor do trabalho.</p><span class="projeto-tags">Web · 2025</span></article>
  </div>
</section>

<section class="bloco" id="sobre" data-revelar>
  <header class="bloco-topo"><h2>Sobre</h2></header>
  <div class="sobre-grade">
    <p class="sobre-texto" data-slot="sobre">{{bio}}</p>
    <ul class="numeros">
      <li data-dcyou-se="seguidores"><b data-dcyou-texto="seguidores"></b><span>seguidores</span></li>
      <li data-dcyou-se="posts"><b data-dcyou-texto="total_posts"></b><span>posts</span></li>
      <li data-dcyou-se="visitas"><b data-dcyou-texto="visitas"></b><span>visitas</span></li>
    </ul>
  </div>
</section>

<section class="bloco contato" id="contato" data-revelar>
  <h2 class="contato-titulo" data-slot="chamada">Vamos criar algo juntos?</h2>
  <div class="links" data-dcyou="links"></div>
</section>

<footer class="rodape"><span data-dcyou-texto="nome"></span><a href="#inicio">↑ topo</a></footer>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #f3f0e8;
  --superficie: #ffffff;
  --texto: #121212;
  --suave: #6f6b63;
  --destaque: #ff4d00;
  --destaque-2: #121212;
  --raio: 4px;
  --fonte-titulo: "Syne", system-ui, sans-serif;
  --fonte-texto: "DM Sans", system-ui, sans-serif;
}
/* /dcyou:vars */

body { background: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); font-size: 17px; }
h1, h2, h3 { font-family: var(--fonte-titulo); margin: 0; line-height: 1; letter-spacing: -.02em; }
a { text-decoration: none; }

.topo { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; padding: 18px clamp(18px, 5vw, 64px); background: color-mix(in srgb, var(--fundo) 86%, transparent); backdrop-filter: blur(10px); }
.marca { font-family: var(--fonte-titulo); font-weight: 800; font-size: 20px; }
.marca i { color: var(--destaque); font-style: normal; margin-left: 3px; }
.menu { display: flex; gap: 28px; align-items: center; font-size: 15px; }
.menu a { position: relative; }
.menu a::after { content: ""; position: absolute; left: 0; right: 100%; bottom: -4px; height: 2px; background: var(--destaque); transition: right .3s; }
.menu a:hover::after { right: 0; }
.menu-cta { padding: 9px 18px; border: 1.5px solid var(--texto); border-radius: 999px; }
.menu-cta::after { display: none; }

.intro { display: grid; grid-template-columns: 1.25fr .75fr; gap: clamp(24px, 5vw, 72px); align-items: center; padding: clamp(40px, 8vw, 110px) clamp(18px, 5vw, 64px); max-width: 1280px; margin: 0 auto; }
.rotulo { font-size: 13px; letter-spacing: .18em; text-transform: uppercase; color: var(--suave); margin: 0 0 18px; }
.intro-titulo { font-size: clamp(48px, 8vw, 112px); font-weight: 800; }
.intro-sub { font-size: clamp(17px, 2vw, 21px); color: var(--suave); max-width: 560px; margin: 24px 0 0; white-space: pre-line; }
.acoes { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 32px; }
.botao { display: inline-flex; align-items: center; gap: 8px; padding: 14px 26px; border-radius: 999px; background: var(--texto); color: var(--fundo); border: 1.5px solid var(--texto); font-weight: 600; font-size: 15px; transition: transform .2s, background .2s, border-color .2s; }
.botao:hover { transform: translateY(-2px); background: var(--destaque); border-color: var(--destaque); color: #fff; }
.botao-linha { background: transparent; color: var(--texto); }
.intro-foto { margin: 0; position: relative; }
.intro-foto img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: var(--raio); }
.intro-foto figcaption { position: absolute; left: -18px; bottom: 24px; background: var(--destaque); color: #fff; padding: 8px 16px; font-weight: 600; font-size: 14px; transform: rotate(-3deg); }

.faixa { overflow: hidden; padding: 16px 0; background: var(--texto); color: var(--fundo); }
.faixa-trilho { white-space: nowrap; font-family: var(--fonte-titulo); font-size: clamp(22px, 3vw, 34px); font-weight: 700; width: max-content; animation: correr 24s linear infinite; }
@keyframes correr { to { transform: translateX(-50%); } }

.bloco { max-width: 1280px; margin: 0 auto; padding: clamp(56px, 8vw, 110px) clamp(18px, 5vw, 64px) 0; }
.bloco-topo { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; border-bottom: 1.5px solid var(--texto); padding-bottom: 18px; margin-bottom: 32px; }
.bloco-topo h2 { font-size: clamp(36px, 5vw, 64px); }
.bloco-topo p { color: var(--suave); margin: 0; }

.galeria { grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
.dc-foto { border-radius: var(--raio); background: var(--superficie); }
.dc-foto img { aspect-ratio: 4 / 3; transition: transform .5s; }
.dc-foto:hover img { transform: scale(1.04); }
.dc-foto figcaption { padding: 10px 12px; color: var(--suave); }

.projetos { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
.projeto { background: var(--superficie); border: 1.5px solid var(--texto); border-radius: var(--raio); padding: 28px; display: flex; flex-direction: column; gap: 12px; transition: transform .25s, box-shadow .25s; }
.projeto:hover { transform: translate(-4px, -4px); box-shadow: 6px 6px 0 var(--destaque); }
.projeto-num { font-family: var(--fonte-titulo); font-size: 14px; color: var(--destaque); font-weight: 700; }
.projeto h3 { font-size: 26px; }
.projeto p { margin: 0; color: var(--suave); }
.projeto-tags { margin-top: auto; font-size: 13px; text-transform: uppercase; letter-spacing: .12em; }

.sobre-grade { display: grid; grid-template-columns: 1.4fr .6fr; gap: 40px; }
.sobre-texto { font-size: clamp(20px, 2.4vw, 28px); line-height: 1.45; margin: 0; white-space: pre-line; }
.numeros { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 18px; }
.numeros li { display: flex; flex-direction: column; border-top: 1.5px solid var(--texto); padding-top: 10px; }
.numeros b { font-family: var(--fonte-titulo); font-size: 44px; }
.numeros span { color: var(--suave); }

.contato { text-align: center; padding-bottom: 40px; }
.contato-titulo { font-size: clamp(40px, 7vw, 96px); max-width: 900px; margin: 0 auto 36px; }
.links { grid-template-columns: repeat(auto-fit, minmax(170px, 220px)); justify-content: center; }
.dc-link { border: 1.5px solid var(--texto); border-radius: 999px; font-weight: 600; transition: background .2s, color .2s; }
.dc-link:hover { background: var(--texto); color: var(--fundo); }
.dc-link:hover .dc-link-icone { filter: invert(1); }

.rodape { display: flex; justify-content: space-between; max-width: 1280px; margin: 60px auto 0; padding: 28px clamp(18px, 5vw, 64px); border-top: 1.5px solid var(--texto); font-size: 14px; }

${REVEAL_CSS}

@media (max-width: 820px) {
  .intro, .sobre-grade { grid-template-columns: 1fr; }
  .menu a:not(.menu-cta) { display: none; }
  .intro-foto { max-width: 420px; }
}
`,
  js: REVEAL_JS,
};

/* =============================== LINK NA BIO =============================== */
const links: Template = {
  fonts: ["Outfit"],
  html: `<div class="ceu" aria-hidden="true"><span></span><span></span><span></span></div>

<main class="cartao">
  <img class="avatar" data-dcyou-img="foto" alt="">
  <h1 class="nome" data-slot="titulo">{{nome}}</h1>
  <p class="usuario">@<span data-dcyou-texto="usuario"></span> <span data-dcyou-texto="status"></span></p>
  <p class="bio" data-slot="subtitulo">{{bio}}</p>
  <div class="contadores">
    <span data-dcyou-se="seguidores"><b data-dcyou-texto="seguidores"></b> seguidores</span>
    <span data-dcyou-se="curtidas"><b data-dcyou-texto="curtidas"></b> curtidas</span>
  </div>

  <div class="links" data-dcyou="links" data-vazio="Adicione suas redes no Personalizar."></div>

  <div class="bloco" data-dcyou-se="musica"><div data-dcyou="musica"></div></div>
  <div class="bloco" data-dcyou-se="posts"><p class="bloco-rotulo">último post</p><div data-dcyou="posts" data-limite="1"></div></div>

  <div class="acoes">
    <button class="acao" data-dcyou-acao="seguir">Seguir</button>
    <button class="acao" data-dcyou-acao="mural">Mural</button>
    <button class="acao" data-dcyou-acao="carteira" data-dcyou-se="carteira">Apoiar 💸</button>
  </div>
</main>

<footer class="rodape">feito com <a href="/">dcyou</a></footer>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #140f2d;
  --superficie: rgba(255, 255, 255, .09);
  --texto: #ffffff;
  --suave: rgba(255, 255, 255, .72);
  --destaque: #ff6ec4;
  --destaque-2: #7873f5;
  --raio: 18px;
  --fonte-titulo: "Outfit", system-ui, sans-serif;
  --fonte-texto: "Outfit", system-ui, sans-serif;
}
/* /dcyou:vars */

body { background: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); display: flex; flex-direction: column; align-items: center; padding: 56px 16px 24px; overflow-x: hidden; }
a { text-decoration: none; }

/* fundo animado */
.ceu { position: fixed; inset: 0; z-index: -1; overflow: hidden; }
.ceu span { position: absolute; width: 55vmax; height: 55vmax; border-radius: 50%; filter: blur(80px); opacity: .55; animation: nuvem 18s ease-in-out infinite alternate; }
.ceu span:nth-child(1) { background: var(--destaque); top: -20vmax; left: -15vmax; }
.ceu span:nth-child(2) { background: var(--destaque-2); bottom: -25vmax; right: -15vmax; animation-delay: -6s; }
.ceu span:nth-child(3) { background: color-mix(in srgb, var(--destaque) 50%, var(--destaque-2)); top: 30%; left: 40%; width: 35vmax; height: 35vmax; animation-delay: -12s; }
@keyframes nuvem { to { transform: translate(8vmax, 6vmax) scale(1.15); } }

.cartao { width: min(560px, 100%); display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; }
.avatar { width: 116px; height: 116px; border-radius: 50%; object-fit: cover; border: 3px solid rgba(255, 255, 255, .85); box-shadow: 0 14px 40px -8px rgba(0, 0, 0, .5); }
.nome { font-family: var(--fonte-titulo); font-size: 32px; margin: 6px 0 0; font-weight: 700; }
.usuario { margin: 0; color: var(--suave); }
.bio { margin: 0; color: var(--suave); max-width: 440px; white-space: pre-line; }
.contadores { display: flex; gap: 18px; font-size: 14px; color: var(--suave); }
.contadores b { color: var(--texto); }

.links { width: 100%; display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
.dc-link { width: 100%; padding: 16px 20px; border-radius: var(--raio); background: var(--superficie); border: 1px solid rgba(255, 255, 255, .18); backdrop-filter: blur(12px); font-weight: 600; font-size: 16px; color: var(--texto); transition: transform .2s, background .2s, box-shadow .2s; }
.dc-link:hover { transform: translateY(-3px) scale(1.01); background: rgba(255, 255, 255, .16); box-shadow: 0 10px 30px -10px var(--destaque); }
.dc-link-icone { filter: invert(1); }

.bloco { width: 100%; background: var(--superficie); border: 1px solid rgba(255, 255, 255, .14); border-radius: var(--raio); padding: 16px; text-align: left; backdrop-filter: blur(12px); }
.bloco-rotulo { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: .12em; color: var(--suave); }
.dc-post-topo { color: var(--suave); }
.dc-post-acoes button { border-color: rgba(255, 255, 255, .25); }
.dc-musica-play { background: var(--texto); color: var(--fundo); }
.dc-musica-info span { color: var(--suave); font-size: 14px; }

.acoes { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 6px; }
.acao { border: 0; border-radius: 999px; padding: 11px 20px; font-weight: 600; background: linear-gradient(135deg, var(--destaque), var(--destaque-2)); color: #fff; box-shadow: 0 8px 24px -8px var(--destaque); transition: transform .2s; }
.acao:hover { transform: translateY(-2px); }

.rodape { margin-top: 36px; font-size: 13px; color: var(--suave); }
.rodape a { color: var(--texto); }
`,
  js: `// Os botões de link entram um de cada vez
document.querySelectorAll(".dc-link, .bloco").forEach((el, i) => {
  el.animate(
    [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
    { duration: 500, delay: 90 * i, easing: "ease-out", fill: "backwards" }
  );
});
`,
};

/* =============================== REDE SOCIAL =============================== */
const social: Template = {
  fonts: ["Inter"],
  html: `<header class="barra">
  <div class="barra-in">
    <a class="logo" href="#topo" data-slot="logo">dcyou</a>
    <div class="busca">🔍 Pesquisar no perfil</div>
    <nav class="barra-icones">
      <a href="#feed" title="Início">🏠</a>
      <button data-dcyou-acao="mural" title="Mural">💬</button>
      <button data-dcyou-acao="seguir" title="Seguir">➕</button>
      <img class="barra-foto" data-dcyou-img="foto" alt="">
    </nav>
  </div>
</header>

<section class="perfil" id="topo">
  <div class="capa" data-dcyou-fundo="capa"></div>
  <div class="perfil-in">
    <img class="foto" data-dcyou-img="foto" alt="">
    <div class="perfil-txt">
      <h1 data-dcyou-texto="nome"></h1>
      <p class="perfil-numeros">
        <span data-dcyou-se="seguidores"><b data-dcyou-texto="seguidores"></b> seguidores</span>
        <span data-dcyou-se="curtidas"><b data-dcyou-texto="curtidas"></b> curtidas</span>
        <span data-dcyou-se="visitas"><b data-dcyou-texto="visitas"></b> visitas</span>
      </p>
    </div>
    <div class="perfil-botoes">
      <button class="b b-azul" data-dcyou-acao="seguir">➕ Seguir</button>
      <button class="b" data-dcyou-acao="curtir">👍 Curtir</button>
      <button class="b" data-dcyou-acao="carteira" data-dcyou-se="carteira">💸 Apoiar</button>
    </div>
  </div>
  <nav class="abas">
    <a href="#feed" class="ativa">Publicações</a>
    <a href="#sobre">Sobre</a>
    <a href="#estante" data-dcyou-se="estante">Estante</a>
    <a href="#fotos" data-dcyou-se="fotos">Fotos</a>
  </nav>
</section>

<div class="grade">
  <aside class="lado">
    <section class="caixa" id="sobre">
      <h2>Apresentação</h2>
      <p class="bio" data-dcyou-texto="bio"></p>
      <ul class="info">
        <li data-dcyou-se="tag">🏷️ <span data-dcyou-texto="tag"></span></li>
        <li>📅 Membro desde <span data-dcyou-texto="membro_desde"></span></li>
        <li data-dcyou-se="frase">💭 <span data-dcyou-texto="frase"></span></li>
      </ul>
      <div class="icones" data-dcyou="links" data-estilo="icones"></div>
    </section>
    <section class="caixa" id="estante" data-dcyou-se="estante">
      <div class="caixa-topo"><h2>Estante</h2><button class="link" data-dcyou-acao="estante">Ver tudo</button></div>
      <div class="mini-capas" data-dcyou="estante" data-limite="9"></div>
    </section>
  </aside>

  <main class="meio" id="feed">
    <div class="caixa compor">
      <img data-dcyou-img="foto" alt="">
      <button data-dcyou-acao="mural">Deixe um comentário para <span data-dcyou-texto="nome"></span>…</button>
    </div>
    <div class="feed" data-dcyou="posts" data-limite="15" data-autor="sim" data-vazio="Ainda não há publicações."></div>
  </main>

  <aside class="lado">
    <section class="caixa" data-dcyou-se="musica"><h2>Ouvindo agora</h2><div data-dcyou="musica"></div></section>
    <section class="caixa" id="fotos" data-dcyou-se="fotos">
      <div class="caixa-topo"><h2>Fotos</h2></div>
      <div class="mini-galeria" data-dcyou="galeria" data-limite="9"></div>
    </section>
    <p class="mini-rodape">dcyou © <span data-dcyou-texto="ano"></span> · <a href="/">Crie o seu</a></p>
  </aside>
</div>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #f0f2f5;
  --superficie: #ffffff;
  --texto: #050505;
  --suave: #65676b;
  --destaque: #1877f2;
  --destaque-2: #42b72a;
  --raio: 10px;
  --fonte-titulo: "Inter", system-ui, sans-serif;
  --fonte-texto: "Inter", system-ui, sans-serif;
}
/* /dcyou:vars */

body { background: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); font-size: 15px; }
h1, h2 { font-family: var(--fonte-titulo); margin: 0; }
a { text-decoration: none; }
button { border: 0; background: none; color: inherit; }

.barra { position: sticky; top: 0; z-index: 30; background: var(--superficie); box-shadow: 0 1px 2px rgba(0, 0, 0, .12); }
.barra-in { max-width: 1260px; margin: 0 auto; display: flex; align-items: center; gap: 14px; padding: 8px 16px; }
.logo { font-weight: 800; font-size: 26px; color: var(--destaque); letter-spacing: -.03em; }
.busca { flex: 1; max-width: 280px; background: var(--fundo); color: var(--suave); border-radius: 999px; padding: 9px 14px; font-size: 14px; }
.barra-icones { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.barra-icones a, .barra-icones button { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; background: var(--fundo); font-size: 17px; }
.barra-foto { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }

.perfil { background: var(--superficie); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
.capa { max-width: 1100px; margin: 0 auto; height: clamp(180px, 32vw, 400px); background: linear-gradient(135deg, var(--destaque), var(--destaque-2)); background-size: cover; background-position: center; border-radius: 0 0 var(--raio) var(--raio); }
.perfil-in { max-width: 1040px; margin: 0 auto; display: flex; align-items: flex-end; gap: 20px; padding: 0 24px 16px; flex-wrap: wrap; }
.foto { width: 168px; height: 168px; border-radius: 50%; object-fit: cover; border: 5px solid var(--superficie); margin-top: -84px; background: var(--superficie); }
.perfil-txt { flex: 1; min-width: 220px; padding-bottom: 6px; }
.perfil-txt h1 { font-size: 32px; font-weight: 800; }
.perfil-numeros { margin: 4px 0 0; color: var(--suave); display: flex; gap: 12px; flex-wrap: wrap; font-weight: 600; }
.perfil-numeros b { color: var(--texto); }
.perfil-botoes { display: flex; gap: 8px; padding-bottom: 8px; flex-wrap: wrap; }
.b { padding: 9px 14px; border-radius: 8px; background: var(--fundo); font-weight: 600; transition: filter .15s; }
.b:hover { filter: brightness(.95); }
.b-azul { background: var(--destaque); color: #fff; }
.abas { max-width: 1040px; margin: 0 auto; display: flex; gap: 4px; padding: 4px 24px 0; border-top: 1px solid color-mix(in srgb, var(--texto) 10%, transparent); overflow-x: auto; }
.abas a { padding: 14px 16px; color: var(--suave); font-weight: 600; border-bottom: 3px solid transparent; white-space: nowrap; }
.abas a.ativa { color: var(--destaque); border-color: var(--destaque); }
.abas a:hover { background: var(--fundo); border-radius: 8px 8px 0 0; }

.grade { max-width: 1260px; margin: 16px auto; display: grid; grid-template-columns: 320px minmax(0, 1fr) 300px; gap: 16px; padding: 0 16px; align-items: start; }
.lado { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 72px; }
.caixa { background: var(--superficie); border-radius: var(--raio); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); padding: 16px; }
.caixa h2 { font-size: 20px; font-weight: 800; margin-bottom: 10px; }
.caixa-topo { display: flex; justify-content: space-between; align-items: center; }
.link { color: var(--destaque); font-weight: 600; }
.bio { margin: 0 0 12px; text-align: center; white-space: pre-line; }
.info { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 10px; color: var(--suave); }
.icones .dc-icone { background: var(--fundo); border: 0; }
.mini-capas { grid-template-columns: repeat(3, 1fr); gap: 8px; }
.mini-capas .dc-capa-info { display: none; }
.mini-capas .dc-capa-img { border-radius: 8px; }

.meio { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.compor { display: flex; gap: 10px; align-items: center; }
.compor img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }
.compor button { flex: 1; text-align: left; background: var(--fundo); border-radius: 999px; padding: 11px 16px; color: var(--suave); }
.feed { display: flex; flex-direction: column; gap: 16px; }
.dc-post { background: var(--superficie); border-radius: var(--raio); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); padding: 14px 16px; gap: 12px; }
.dc-post-autor b { font-size: 15px; }
.dc-post-img { border-radius: 8px; max-height: 520px; }
.dc-post-acoes { border-top: 1px solid color-mix(in srgb, var(--texto) 10%, transparent); padding-top: 8px; justify-content: space-around; }
.dc-post-acoes button { border: 0; flex: 1; border-radius: 6px; padding: 8px; color: var(--suave); font-weight: 600; }
.dc-post-acoes button:hover { background: var(--fundo); }

.mini-galeria { grid-template-columns: repeat(3, 1fr); gap: 6px; }
.mini-galeria figcaption { display: none; }
.mini-galeria .dc-foto { border-radius: 8px; }
.dc-musica-play { background: var(--destaque); color: #fff; }
.dc-musica-info span { color: var(--suave); font-size: 13px; }
.mini-rodape { color: var(--suave); font-size: 13px; margin: 0 4px; }
.mini-rodape a { color: var(--suave); text-decoration: underline; }

@media (max-width: 1100px) {
  .grade { grid-template-columns: 300px minmax(0, 1fr); }
  .grade > .lado:last-child { display: none; }
}
@media (max-width: 760px) {
  .grade { grid-template-columns: 1fr; }
  .grade > .lado:last-child { display: flex; }
  .lado { position: static; }
  .busca { display: none; }
  .perfil-in { justify-content: center; text-align: center; }
  .foto { margin-top: -70px; width: 140px; height: 140px; }
  .perfil-numeros { justify-content: center; }
}
`,
  js: `// Abas: marca a aba da parte da página que está na tela
const abas = Array.from(document.querySelectorAll(".abas a"))
  .map((aba) => ({ aba, secao: document.querySelector(aba.getAttribute("href")) }))
  .filter((x) => x.secao && x.aba.style.display !== "none");
addEventListener("scroll", () => {
  let atual = abas[0];
  abas.forEach((x) => { if (x.secao.getBoundingClientRect().top < 160) atual = x; });
  abas.forEach((x) => x.aba.classList.toggle("ativa", x === atual));
}, { passive: true });
`,
};

/* =============================== GAMER =============================== */
const gamer: Template = {
  fonts: ["Orbitron", "Rajdhani"],
  html: `<div class="scan" aria-hidden="true"></div>

<header class="hud">
  <a class="hud-marca" href="#topo"><img data-dcyou-img="foto" alt=""><span>@<b data-dcyou-texto="usuario"></b></span></a>
  <nav class="hud-menu">
    <a href="#biblioteca">Biblioteca</a>
    <a href="#log" data-dcyou-se="posts">Log</a>
    <a href="#redes">Redes</a>
  </nav>
  <button class="neon" data-dcyou-acao="seguir">+ Seguir</button>
</header>

<section class="hero" id="topo">
  <div class="hero-fundo" data-dcyou-fundo="capa"></div>
  <div class="hero-in">
    <p class="nivel" data-slot="rotulo">PLAYER ONE · ONLINE</p>
    <h1 class="glitch" data-text="{{nome}}" data-slot="titulo">{{nome}}</h1>
    <p class="hero-bio" data-slot="subtitulo">{{bio}}</p>
    <div class="painel">
      <div class="stat"><b data-dcyou-texto="total_jogos" data-manter>0</b><span>jogos</span></div>
      <div class="stat"><b data-dcyou-texto="jogos_zerados" data-manter>0</b><span>zerados</span></div>
      <div class="stat" data-dcyou-se="horas"><b data-dcyou-texto="horas_jogadas"></b><span>horas</span></div>
      <div class="stat" data-dcyou-se="seguidores"><b data-dcyou-texto="seguidores"></b><span>seguidores</span></div>
    </div>
    <div class="hero-botoes">
      <button class="neon" data-dcyou-acao="seguir">+ Seguir</button>
      <button class="neon neon-2" data-dcyou-acao="mural">Mural</button>
    </div>
  </div>
</section>

<section class="area" id="biblioteca">
  <h2 class="area-titulo"><span>//</span> Biblioteca</h2>
  <div class="filtros">
    <button class="filtro ativo" data-filtro="">Todos</button>
    <button class="filtro" data-filtro="jogando">Jogando</button>
    <button class="filtro" data-filtro="zerado">Zerados</button>
    <button class="filtro" data-filtro="favorito">Favoritos</button>
    <button class="filtro" data-filtro="quero">Quero jogar</button>
  </div>
  <div class="jogos" id="jogos" data-dcyou="estante" data-tipo="jogos" data-limite="60" data-vazio="Biblioteca vazia por enquanto."></div>
</section>

<section class="area" id="log" data-dcyou-se="posts">
  <h2 class="area-titulo"><span>//</span> Log</h2>
  <div class="log" data-dcyou="posts" data-limite="8"></div>
</section>

<section class="area" id="redes">
  <h2 class="area-titulo"><span>//</span> Redes</h2>
  <div class="redes" data-dcyou="links"></div>
  <div class="musica" data-dcyou="musica"></div>
</section>

<footer class="rodape">GG WP · <span data-dcyou-texto="nome"></span> · <span data-dcyou-texto="ano"></span></footer>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #06060c;
  --superficie: #0f0f1c;
  --texto: #e6f0ff;
  --suave: #7d89a6;
  --destaque: #00f0ff;
  --destaque-2: #ff2bd6;
  --raio: 6px;
  --fonte-titulo: "Orbitron", system-ui, sans-serif;
  --fonte-texto: "Rajdhani", system-ui, sans-serif;
}
/* /dcyou:vars */

body {
  background-color: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); font-size: 18px;
  background-image: linear-gradient(color-mix(in srgb, var(--destaque) 6%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--destaque) 6%, transparent) 1px, transparent 1px);
  background-size: 44px 44px;
}
h1, h2 { font-family: var(--fonte-titulo); margin: 0; text-transform: uppercase; }
a { text-decoration: none; }
.scan { pointer-events: none; position: fixed; inset: 0; z-index: 100; background: repeating-linear-gradient(to bottom, rgba(255, 255, 255, .025) 0 1px, transparent 1px 3px); }

.hud { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 20px; padding: 12px clamp(16px, 4vw, 48px); background: color-mix(in srgb, var(--fundo) 82%, transparent); backdrop-filter: blur(10px); border-bottom: 1px solid color-mix(in srgb, var(--destaque) 35%, transparent); }
.hud-marca { display: flex; align-items: center; gap: 10px; color: var(--suave); }
.hud-marca img { width: 36px; height: 36px; object-fit: cover; clip-path: polygon(20% 0, 100% 0, 100% 80%, 80% 100%, 0 100%, 0 20%); }
.hud-marca b { color: var(--destaque); }
.hud-menu { display: flex; gap: 22px; margin-left: auto; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; font-size: 15px; }
.hud-menu a { color: var(--suave); transition: color .2s, text-shadow .2s; }
.hud-menu a:hover { color: var(--destaque); text-shadow: 0 0 12px var(--destaque); }

.neon { font-family: var(--fonte-titulo); font-size: 13px; letter-spacing: .1em; text-transform: uppercase; padding: 11px 20px; border: 1px solid var(--destaque); color: var(--destaque); background: color-mix(in srgb, var(--destaque) 8%, transparent); clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px); transition: background .2s, color .2s, box-shadow .2s; }
.neon:hover { background: var(--destaque); color: var(--fundo); box-shadow: 0 0 24px var(--destaque); }
.neon-2 { border-color: var(--destaque-2); color: var(--destaque-2); background: color-mix(in srgb, var(--destaque-2) 8%, transparent); }
.neon-2:hover { background: var(--destaque-2); color: #fff; box-shadow: 0 0 24px var(--destaque-2); }

.hero { position: relative; min-height: 86vh; display: grid; place-items: center; text-align: center; padding: 90px 18px; overflow: hidden; }
.hero-fundo { position: absolute; inset: 0; background-size: cover; background-position: center; opacity: .22; filter: saturate(1.4); }
.hero::after { content: ""; position: absolute; inset: 0; background: radial-gradient(70% 60% at 50% 40%, transparent, var(--fundo) 85%); }
.hero-in { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 18px; max-width: 920px; }
.nivel { margin: 0; font-family: var(--fonte-titulo); font-size: 13px; letter-spacing: .35em; color: var(--destaque-2); }
.glitch { position: relative; font-size: clamp(44px, 10vw, 120px); line-height: 1; color: var(--texto); text-shadow: 0 0 30px color-mix(in srgb, var(--destaque) 60%, transparent); }
.glitch::before, .glitch::after { content: attr(data-text); position: absolute; inset: 0; overflow: hidden; }
.glitch::before { color: var(--destaque); clip-path: inset(0 0 55% 0); animation: glitch 2.6s infinite steps(2); }
.glitch::after { color: var(--destaque-2); clip-path: inset(55% 0 0 0); animation: glitch 2.1s infinite reverse steps(2); }
@keyframes glitch { 0%, 86%, 100% { transform: translate(0); } 88% { transform: translate(-5px, 2px); } 92% { transform: translate(5px, -2px); } 96% { transform: translate(-2px, 1px); } }
.hero-bio { margin: 0; color: var(--suave); font-size: 20px; max-width: 620px; white-space: pre-line; }
.painel { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; width: min(720px, 100%); margin-top: 10px; }
.stat { border: 1px solid color-mix(in srgb, var(--destaque) 30%, transparent); background: color-mix(in srgb, var(--superficie) 80%, transparent); padding: 14px; display: flex; flex-direction: column; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px)); }
.stat b { font-family: var(--fonte-titulo); font-size: 30px; color: var(--destaque); text-shadow: 0 0 16px var(--destaque); }
.stat span { color: var(--suave); text-transform: uppercase; letter-spacing: .12em; font-size: 13px; }
.hero-botoes { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin-top: 6px; }

.area { max-width: 1240px; margin: 0 auto; padding: 80px clamp(16px, 4vw, 48px) 0; }
.area-titulo { font-size: clamp(26px, 4vw, 40px); margin-bottom: 24px; }
.area-titulo span { color: var(--destaque-2); }
.filtros { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 22px; }
.filtro { background: transparent; border: 1px solid color-mix(in srgb, var(--texto) 20%, transparent); color: var(--suave); padding: 8px 16px; font-family: var(--fonte-texto); font-weight: 600; font-size: 15px; text-transform: uppercase; letter-spacing: .06em; }
.filtro.ativo, .filtro:hover { border-color: var(--destaque); color: var(--destaque); box-shadow: inset 0 0 12px color-mix(in srgb, var(--destaque) 25%, transparent); }

.jogos { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
.dc-capa { transition: transform .25s; }
.dc-capa-img { border-radius: var(--raio); border: 1px solid color-mix(in srgb, var(--destaque) 25%, transparent); transition: box-shadow .25s, border-color .25s; }
.dc-capa:hover { transform: translateY(-6px); }
.dc-capa:hover .dc-capa-img { border-color: var(--destaque); box-shadow: 0 0 26px color-mix(in srgb, var(--destaque) 55%, transparent); }
.dc-capa-titulo { font-weight: 700; }
.dc-capa-status { color: var(--destaque-2); text-transform: uppercase; letter-spacing: .08em; font-size: 11px; opacity: 1; }

.log { display: flex; flex-direction: column; gap: 12px; }
.dc-post { border-left: 3px solid var(--destaque); background: var(--superficie); padding: 16px 18px; font-size: 17px; }
.dc-post-topo { color: var(--destaque); font-family: var(--fonte-titulo); font-size: 11px; letter-spacing: .15em; text-transform: uppercase; opacity: 1; }
.dc-post-img { max-height: 420px; border-radius: var(--raio); }
.dc-post-acoes button { border-color: color-mix(in srgb, var(--destaque) 35%, transparent); color: var(--suave); }

.redes { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
.dc-link { border: 1px solid color-mix(in srgb, var(--destaque) 30%, transparent); border-radius: var(--raio); background: var(--superficie); color: var(--texto); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; transition: box-shadow .2s, border-color .2s; }
.dc-link:hover { border-color: var(--destaque); box-shadow: 0 0 20px color-mix(in srgb, var(--destaque) 40%, transparent); }
.dc-link-icone { filter: invert(1); }
.musica { margin-top: 18px; }
.dc-musica { background: var(--superficie); border: 1px solid color-mix(in srgb, var(--destaque-2) 35%, transparent); padding: 14px; }
.dc-musica-play { background: var(--destaque-2); color: #fff; }
.dc-musica-info span { color: var(--suave); }

.rodape { text-align: center; color: var(--suave); padding: 70px 16px 40px; font-family: var(--fonte-titulo); font-size: 12px; letter-spacing: .25em; text-transform: uppercase; }

@media (max-width: 720px) { .hud-menu { display: none; } }
`,
  js: `// Filtros da biblioteca: redesenha os jogos com o filtro escolhido
const lista = document.getElementById("jogos");
document.querySelectorAll(".filtro").forEach((botao) => {
  botao.addEventListener("click", () => {
    document.querySelectorAll(".filtro").forEach((b) => b.classList.remove("ativo"));
    botao.classList.add("ativo");
    lista.setAttribute("data-filtro", botao.dataset.filtro);
    dcyou.render.estante(lista);
  });
});
`,
};

/* =============================== DIÁRIO =============================== */
const diario: Template = {
  fonts: ["Fraunces", "Source Serif 4"],
  html: `<header class="cabeca" id="topo">
  <img class="retrato" data-dcyou-img="foto" alt="">
  <h1 class="titulo" data-slot="titulo">{{nome}}</h1>
  <p class="lema" data-slot="subtitulo">{{bio}}</p>
  <nav class="indice">
    <a href="#textos">Textos</a>
    <a href="#livros" data-dcyou-se="livros">Livros</a>
    <a href="#filmes" data-dcyou-se="filmes">Filmes</a>
    <a href="#contato">Contato</a>
  </nav>
</header>

<main class="coluna">
  <section id="textos">
    <h2 class="sec"><span>Textos</span></h2>
    <div class="artigos" data-dcyou="posts" data-limite="12" data-vazio="Nenhum texto ainda."></div>
    <button class="discreto" data-dcyou-acao="mural">Ler tudo e comentar no mural →</button>
  </section>

  <section id="livros" data-dcyou-se="livros">
    <h2 class="sec"><span>Na estante de livros</span></h2>
    <div class="lista" data-dcyou="estante" data-tipo="livros" data-limite="12"></div>
  </section>

  <section id="filmes" data-dcyou-se="filmes">
    <h2 class="sec"><span>Filmes</span></h2>
    <div class="lista" data-dcyou="estante" data-tipo="filmes" data-limite="12"></div>
  </section>

  <section id="contato">
    <h2 class="sec"><span>Onde me achar</span></h2>
    <div class="links" data-dcyou="links"></div>
    <blockquote class="citacao" data-dcyou-se="frase"><span data-dcyou-texto="frase"></span></blockquote>
    <button class="assinar" data-dcyou-acao="seguir">Seguir este diário</button>
  </section>
</main>

<footer class="pe">— <span data-dcyou-texto="nome"></span>, <span data-dcyou-texto="ano"></span></footer>
`,
  css: `/* dcyou:vars */
:root {
  --fundo: #fbf8f1;
  --superficie: #ffffff;
  --texto: #2b2620;
  --suave: #857a6c;
  --destaque: #b4532a;
  --destaque-2: #2b2620;
  --raio: 4px;
  --fonte-titulo: "Fraunces", Georgia, serif;
  --fonte-texto: "Source Serif 4", Georgia, serif;
}
/* /dcyou:vars */

body { background: var(--fundo); color: var(--texto); font-family: var(--fonte-texto); font-size: 19px; line-height: 1.7; }
::selection { background: color-mix(in srgb, var(--destaque) 25%, transparent); }
h1, h2 { font-family: var(--fonte-titulo); font-weight: 600; margin: 0; line-height: 1.15; }
a { color: var(--destaque); text-underline-offset: 3px; }

.cabeca { max-width: 720px; margin: 0 auto; padding: 90px 22px 30px; text-align: center; }
.retrato { width: 92px; height: 92px; border-radius: 50%; object-fit: cover; }
.titulo { font-size: clamp(42px, 7vw, 68px); margin-top: 18px; font-style: italic; }
.lema { color: var(--suave); font-size: 20px; margin: 14px auto 0; max-width: 540px; white-space: pre-line; }
.indice { display: flex; justify-content: center; gap: 22px; flex-wrap: wrap; margin-top: 28px; font-size: 15px; text-transform: lowercase; letter-spacing: .06em; }
.indice a { color: var(--texto); text-decoration: none; border-bottom: 1px solid transparent; }
.indice a:hover { border-color: var(--destaque); color: var(--destaque); }

.coluna { max-width: 720px; margin: 0 auto; padding: 0 22px; }
section { padding-top: 56px; }
.sec { display: flex; align-items: center; gap: 16px; font-size: 14px; font-family: var(--fonte-texto); text-transform: uppercase; letter-spacing: .2em; color: var(--suave); margin-bottom: 26px; }
.sec::before, .sec::after { content: ""; flex: 1; height: 1px; background: color-mix(in srgb, var(--texto) 18%, transparent); }

.artigos { display: flex; flex-direction: column; gap: 0; }
.dc-post { padding: 28px 0; border-bottom: 1px solid color-mix(in srgb, var(--texto) 12%, transparent); gap: 12px; }
.dc-post-topo { justify-content: flex-start; gap: 14px; font-size: 13px; text-transform: uppercase; letter-spacing: .14em; color: var(--suave); opacity: 1; }
.dc-post-tipo { color: var(--destaque); }
.dc-post-texto { font-size: 20px; }
.dc-post--diario .dc-post-texto::first-letter { font-family: var(--fonte-titulo); font-size: 3.2em; float: left; line-height: .9; padding: 6px 8px 0 0; color: var(--destaque); }
.dc-post-img { border-radius: var(--raio); }
.dc-post-acoes button { border-color: color-mix(in srgb, var(--texto) 20%, transparent); color: var(--suave); font-family: var(--fonte-texto); }
.discreto { display: block; margin: 24px auto 0; background: none; border: 0; color: var(--destaque); font-family: var(--fonte-texto); font-size: 16px; font-style: italic; }

.lista { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 20px; }
.dc-capa-img { border-radius: 2px; box-shadow: 4px 6px 0 color-mix(in srgb, var(--texto) 12%, transparent); }
.dc-capa-titulo { font-family: var(--fonte-titulo); font-size: 15px; white-space: normal; }
.dc-capa-meta, .dc-capa-status { color: var(--suave); }

.links { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }
.dc-link { border: 1px solid color-mix(in srgb, var(--texto) 25%, transparent); border-radius: var(--raio); background: var(--superficie); font-size: 16px; }
.dc-link:hover { border-color: var(--destaque); color: var(--destaque); }
.citacao { margin: 34px 0 0; font-family: var(--fonte-titulo); font-size: 26px; font-style: italic; text-align: center; }
.citacao::before { content: "“"; color: var(--destaque); }
.citacao::after { content: "”"; color: var(--destaque); }
.assinar { display: block; margin: 34px auto 0; padding: 13px 28px; background: var(--texto); color: var(--fundo); border: 0; border-radius: 999px; font-family: var(--fonte-texto); font-size: 16px; transition: background .2s; }
.assinar:hover { background: var(--destaque); }
.pe { text-align: center; color: var(--suave); font-style: italic; padding: 70px 20px 50px; }
`,
  js: `// Barrinha de leitura no topo da página
const barra = document.createElement("div");
barra.style.cssText = "position:fixed;top:0;left:0;height:3px;width:0;background:var(--destaque);z-index:50";
document.body.appendChild(barra);
addEventListener("scroll", () => {
  const total = document.documentElement.scrollHeight - innerHeight;
  barra.style.width = (total > 0 ? (scrollY / total) * 100 : 0) + "%";
}, { passive: true });
`,
};

export const TEMPLATES: Record<string, Template> = { landing, portfolio, links, social, gamer, diario };

/* ---------- personalização ---------- */

export type TemplateOptions = {
  cores?: Partial<Record<"fundo" | "superficie" | "texto" | "suave" | "destaque" | "destaque-2", string>>;
  fontes?: { titulo?: string; texto?: string };
  raio?: number;
  textos?: Record<string, string>;
};

const COLOR = /^(#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^;{}<>"]{1,90}\)|[a-z]{3,20})$/i;
export const okColor = (v: unknown): v is string => typeof v === "string" && COLOR.test(v.trim());
const fontOk = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  return /^[A-Za-z0-9 ]{2,40}$/.test(s) ? s : "";
};
const escText = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Troca valores do bloco /* dcyou:vars *\/ (cria o bloco se não existir). */
export function setVars(css: string, vars: Record<string, string>): string {
  const has = /\/\* dcyou:vars \*\/[\s\S]*?\/\* \/dcyou:vars \*\//.test(css);
  let block = has ? css.match(/\/\* dcyou:vars \*\/[\s\S]*?\/\* \/dcyou:vars \*\//)![0] : "/* dcyou:vars */\n:root {\n}\n/* /dcyou:vars */";
  for (const [k, v] of Object.entries(vars)) {
    const re = new RegExp(`(--${k}\\s*:)([^;}]*)(;?)`);
    block = re.test(block) ? block.replace(re, `$1 ${v}$3`) : block.replace(/\n\}/, `\n  --${k}: ${v};\n}`);
  }
  return has ? css.replace(/\/\* dcyou:vars \*\/[\s\S]*?\/\* \/dcyou:vars \*\//, block) : `${block}\n\n${css}`;
}

/** Lê as variáveis atuais do bloco dcyou:vars. */
export function readVars(css: string): Record<string, string> {
  const block = css.match(/\/\* dcyou:vars \*\/[\s\S]*?\/\* \/dcyou:vars \*\//)?.[0] ?? "";
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([\w-]+)\s*:\s*([^;}]+)/g)) out[m[1]] = m[2].trim();
  return out;
}

/** Troca o texto de elementos marcados com data-slot="nome". */
export function setSlots(html: string, textos: Record<string, string>): string {
  let out = html;
  for (const [k, v] of Object.entries(textos)) {
    if (!/^[\w-]{1,30}$/.test(k) || typeof v !== "string") continue;
    const re = new RegExp(`(<(\\w+)[^>]*\\bdata-slot="${k}"[^>]*>)([\\s\\S]*?)(</\\2>)`);
    out = out.replace(re, (_m, open: string, _tag: string, _inner: string, close: string) => `${open}${escText(v.slice(0, 600))}${close}`);
  }
  return out;
}

/** Variáveis de CSS a partir das opções (só valores válidos). */
export function styleVars(o: TemplateOptions): { vars: Record<string, string>; fonts: { titulo: string; texto: string } } {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(o.cores ?? {})) if (okColor(v)) vars[k] = v.trim();
  const titulo = fontOk(o.fontes?.titulo), texto = fontOk(o.fontes?.texto);
  if (titulo) vars["fonte-titulo"] = `"${titulo}", system-ui, sans-serif`;
  if (texto) vars["fonte-texto"] = `"${texto}", system-ui, sans-serif`;
  if (typeof o.raio === "number" && Number.isFinite(o.raio)) vars.raio = `${Math.max(0, Math.min(40, Math.round(o.raio)))}px`;
  return { vars, fonts: { titulo, texto } };
}

/** Monta um site a partir de um modelo, já com cores/fontes/textos escolhidos. */
export function applyTemplate(id: string, o: TemplateOptions = {}): SiteFiles | null {
  const t = TEMPLATES[id];
  if (!t) return null;
  const { vars, fonts } = styleVars(o);
  const fontList = Array.from(new Set([fonts.titulo || t.fonts[0], fonts.texto || t.fonts[1] || t.fonts[0]].filter(Boolean)));
  return {
    on: true,
    html: setSlots(t.html, o.textos ?? {}),
    css: setVars(t.css, vars),
    js: t.js,
    fonts: fontList,
    template: id,
  };
}
