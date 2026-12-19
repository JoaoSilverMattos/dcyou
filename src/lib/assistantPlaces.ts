/**
 * Lugares para onde o assistente pode levar a pessoa (o "link" do chat).
 * secao = uma seção do Personalizar (abre o painel nela e destaca);
 * campo = um controle dentro de uma seção (abre, rola até ele e destaca);
 * aba = uma aba do próprio perfil; pagina = outra página do site; acao = botão da tela.
 */
type Base = { id: string; title: string; what: string; kw: string[] };
export type Place =
  | (Base & { kind: "secao"; row: number })
  | (Base & { kind: "campo"; row: number; section: string; sectionTitle: string })
  | (Base & { kind: "aba"; tab: "mural" | "estante" })
  | (Base & { kind: "pagina"; href: string })
  | (Base & { kind: "acao"; action: "historico" | "visitante" });

/** Ordem igual à do painel Personalizar (row = posição na lista, usada na ilustração). */
const SECOES: [string, string, string, string[]][] = [
  ["temas", "Temas prontos", "trocar o visual inteiro com um clique", ["temas prontos", "tema pronto", "visual pronto"]],
  ["identidade", "Identidade", "nome, @, bio, foto, capa, fundo, status, tag, frase e insígnias", ["identidade"]],
  ["carteira", "Carteira (Pix)", "receber apoio por Pix no perfil", ["carteira", "pix", "receber apoio", "doacao", "doações"]],
  ["privacidade", "Privacidade dos números", "esconder seguidores, curtidas e visitas", ["privacidade", "esconder seguidores", "esconder curtidas", "esconder visitas", "esconder numeros"]],
  ["cores", "Cores", "paleta, cor de destaque e cores próprias", ["cores", "paleta"]],
  ["tipografia", "Tipografia", "letra do nome e dos textos, efeitos no nome, tamanho", ["tipografia", "letra", "fonte", "fontes"]],
  ["layout", "Layout", "posição do cartão, cantos, transparência, desfoque e formato da foto", ["layout", "disposicao"]],
  ["blocos", "Blocos do cartão", "mostrar, esconder e reordenar as partes do cartão", ["blocos", "ordem do cartao", "partes do cartao"]],
  ["cursor", "Cursor", "rastro do mouse e estilo do ponteiro", ["cursor", "mouse"]],
  ["entrada", "Entrada e abas", "tela de entrada e aba que abre primeiro", ["entrada e abas"]],
  ["efeitos", "Efeitos", "partículas (neve, estrelas, chuva, pétalas, cinzas), tempestade, granulado", ["efeitos", "efeito"]],
  ["redes", "Redes", "links das suas redes sociais", ["redes", "redes sociais", "instagram", "tiktok", "twitter", "youtube", "twitch"]],
  ["site", "Site próprio", "transformar o perfil num site com modelo pronto", ["site proprio", "modelo de site", "modelos de site"]],
  ["html", "Página livre (HTML)", "montar a página com HTML clássico", ["pagina livre", "html"]],
  ["css", "Código (CSS)", "CSS próprio para ajustes finos", ["css", "codigo css"]],
  ["recomecar", "Recomeçar", "voltar o visual ao padrão", ["recomecar", "voltar ao padrao", "resetar"]],
  ["musica", "Música do perfil", "Spotify ou mp3 tocando no perfil", ["musica", "música do perfil"]],
];

/** Campos dentro das seções: [id, seção, título, o que é, palavras-chave]. */
const CAMPOS: [string, string, string, string, string[]][] = [
  ["usuario", "identidade", "Nome de usuário (@)", "trocar o seu @ e o link do perfil", ["nome de usuario", "@", "usuario", "arroba", "link do perfil"]],
  ["nome", "identidade", "Nome", "o nome que aparece grande no perfil", ["nome de exibicao", "mudar o nome", "trocar o nome", "meu nome"]],
  ["bio", "identidade", "Bio", "o textinho sobre você", ["bio", "biografia", "sobre mim"]],
  ["status", "identidade", "Status (emoji)", "o emoji de status", ["status", "emoji"]],
  ["tag", "identidade", "Tag", "a tag ao lado do nome", ["tag"]],
  ["frase", "identidade", "Frase", "a frase/citação do cartão", ["frase", "citacao"]],
  ["curtidas", "identidade", "Aceitar curtidas", "ligar ou desligar curtidas no perfil", ["aceitar curtidas", "desligar curtidas"]],
  ["insignias", "identidade", "Insígnias", "selos tipo cargos do Discord", ["insignia", "insignias", "selos", "cargos"]],
  ["foto", "identidade", "Avatar (foto)", "enviar a foto do perfil", ["foto de perfil", "avatar", "minha foto", "trocar a foto", "foto"]],
  ["capa", "identidade", "Banner (capa)", "enviar a imagem de capa", ["banner", "capa"]],
  ["fundo", "identidade", "Fundo", "enviar a imagem de fundo da página", ["imagem de fundo", "fundo", "wallpaper", "papel de parede"]],
  ["paleta", "cores", "Paleta base", "claro, escuro, neon, Discord…", ["paleta base", "modo escuro", "escuro", "dark", "modo claro"]],
  ["destaque", "cores", "Cor de destaque", "a cor principal dos detalhes", ["cor de destaque", "cor principal", "destaque"]],
  ["cores_proprias", "cores", "Minhas próprias cores", "escolher fundo, cartão e texto", ["proprias cores", "cores personalizadas", "cor do texto", "cor do cartao", "cor do fundo"]],
  ["fonte_nome", "tipografia", "Fonte do nome", "o estilo de letra do nome", ["fonte do nome", "letra do nome"]],
  ["fonte_textos", "tipografia", "Fonte dos textos", "a letra dos textos", ["fonte dos textos", "letra dos textos"]],
  ["efeito_nome", "tipografia", "Efeito do nome", "neon, fogo, glitch, aurora, cromado…", ["efeito do nome", "neon", "fogo", "glitch", "aurora", "cromado", "brilho", "degrade"]],
  ["tamanho_nome", "tipografia", "Tamanho do nome", "deixar o nome maior ou menor", ["tamanho do nome", "nome maior", "nome menor"]],
  ["fonte_google", "tipografia", "Fonte do Google", "usar qualquer fonte do Google Fonts", ["google fonts", "fonte do google"]],
  ["disposicao", "layout", "Disposição", "cartão à esquerda, à direita ou uma coluna", ["disposicao", "posicao do cartao", "uma coluna"]],
  ["formato_avatar", "layout", "Formato do avatar", "redondo, arredondado ou quadrado", ["formato da foto", "formato do avatar", "foto redonda", "foto quadrada"]],
  ["cantos", "layout", "Cantos arredondados", "arredondar os cantos", ["cantos", "arredondado", "bordas"]],
  ["opacidade", "layout", "Opacidade do cartão", "deixar o cartão transparente", ["opacidade", "transparencia", "transparente"]],
  ["desfoque", "layout", "Desfoque do fundo", "borrar o fundo", ["desfoque", "blur", "borrar"]],
  ["forca_fundo", "layout", "Força da imagem de fundo", "deixar o fundo mais forte ou fraco", ["forca da imagem", "fundo mais forte", "fundo mais fraco"]],
  ["banner_altura", "layout", "Mostrar banner / altura", "esconder o banner ou mudar a altura", ["altura do banner", "esconder o banner", "mostrar banner"]],
  ["ponteiro", "cursor", "Ponteiro", "o formato do cursor", ["ponteiro", "mira"]],
  ["rastro", "cursor", "Rastro do mouse", "faíscas, cometa, corações…", ["rastro", "faiscas", "cometa", "coracoes"]],
  ["cor_cursor", "cursor", "Cor do cursor", "a cor do cursor", ["cor do cursor"]],
  ["texto_entrada", "entrada", "Texto da tela de entrada", "o texto que aparece antes de entrar", ["texto da entrada", "texto da tela de entrada"]],
  ["aba_inicial", "entrada", "Aba que abre primeiro", "mural ou estante primeiro", ["aba inicial", "aba que abre"]],
  ["particulas", "efeitos", "Partículas", "neve, estrelas, chuva, pétalas, cinzas", ["particulas", "neve", "estrelas", "chuva", "petalas", "cinzas"]],
  ["tempestade", "efeitos", "Nuvem de tempestade", "raios e nuvem no fundo", ["tempestade", "raios", "raio"]],
  ["granulado", "efeitos", "Granulado", "textura de filme antigo", ["granulado", "grao", "textura"]],
  ["tela_entrada", "efeitos", "Tela de entrada", "liga a tela de entrada para visitantes", ["tela de entrada", "clique para entrar"]],
  ["adicionar_rede", "redes", "Adicionar rede", "colocar um link novo", ["adicionar rede", "colocar link", "adicionar link"]],
  ["modelos_site", "site", "Modelos de site", "escolher um modelo pronto", ["modelos", "modelo pronto"]],
  ["spotify", "musica", "Link do Spotify", "tocar uma música do Spotify", ["spotify"]],
  ["mp3", "musica", "Enviar áudio (mp3)", "subir um mp3 que toca ao entrar", ["mp3", "audio", "enviar musica"]],
  ["volume", "musica", "Volume", "o volume da música", ["volume"]],
];

const ROW = new Map(SECOES.map(([id], i) => [id, i]));
const TITLE = new Map(SECOES.map(([id, t]) => [id, t]));

export const PLACES: Place[] = [
  ...SECOES.map(([id, title, what, kw], row) => ({ id, kind: "secao" as const, title, what, kw, row })),
  ...CAMPOS.map(([id, section, title, what, kw]) => ({ id, kind: "campo" as const, section, sectionTitle: TITLE.get(section)!, row: ROW.get(section)!, title, what, kw })),
  { id: "aba_estante", kind: "aba", title: "Sua estante", what: "filmes, livros e jogos do perfil", tab: "estante", kw: ["estante", "filmes", "livros", "jogos"] },
  { id: "aba_mural", kind: "aba", title: "Seu mural", what: "posts do perfil", tab: "mural", kw: ["mural", "post", "posts", "postar"] },
  { id: "historico", kind: "acao", title: "Histórico do assistente", what: "tudo que eu mudei, com botão para voltar", action: "historico", kw: ["historico", "desfazer", "voltar como estava"] },
  { id: "ver_como_visitante", kind: "acao", title: "Ver como visitante", what: "ver o perfil como os outros veem", action: "visitante", kw: ["como visitante", "como os outros veem"] },
  { id: "pagina_feed", kind: "pagina", title: "Feed", what: "posts de quem você segue e dos servidores", href: "/feed", kw: ["feed"] },
  { id: "pagina_explorar", kind: "pagina", title: "Explorar", what: "descobrir perfis e servidores do Discord", href: "/explore", kw: ["explorar", "descobrir perfis", "achar perfis"] },
  { id: "pagina_visitantes", kind: "pagina", title: "Quem visitou", what: "ver quem passou no seu perfil", href: "/visitantes", kw: ["quem visitou", "visitantes", "quem me visitou"] },
  { id: "pagina_configuracoes", kind: "pagina", title: "Configurações", what: "conta, login e servidores do Discord", href: "/settings", kw: ["configuracoes", "conta", "servidores do discord", "servidor do discord", "excluir conta"] },
  { id: "pagina_apoiar", kind: "pagina", title: "Apoiar o dcyou", what: "ajudar o site com um Pix", href: "/apoiar", kw: ["apoiar o dcyou", "apoiar o site"] },
];

export const PLACE_BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const SECTION_TITLES = SECOES.map(([, t]) => t);

/** tira acentos e deixa minúsculo (para achar palavras-chave) */
export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Acha no texto os lugares citados, na ordem em que aparecem (campos ganham da seção deles). */
export function guessPlaces(text: string, max = 2): string[] {
  const t = norm(text);
  const hits: { id: string; at: number; len: number }[] = [];
  for (const p of PLACES) {
    for (const k of [p.title, ...p.kw]) {
      const kk = norm(k);
      if (kk.length < 3 && kk !== "@") continue;
      const m = new RegExp(`(^|[^a-z0-9])${esc(kk)}(?![a-z0-9])`).exec(t);
      if (m) { hits.push({ id: p.id, at: m.index + m[1].length, len: kk.length }); break; }
    }
  }
  hits.sort((a, b) => b.len - a.len || a.at - b.at); // frase mais longa ganha
  const order = (ids: string[]) => ids.sort((a, b) => hits.find((h) => h.id === a)!.at - hits.find((h) => h.id === b)!.at);
  const out: string[] = [];
  const used: { at: number; len: number }[] = [];
  for (const h of hits) {
    const p = PLACE_BY_ID.get(h.id)!;
    if (out.includes(h.id)) continue;
    // a mesma palavra não vale para dois lugares ("efeito do nome" não puxa "Efeitos")
    if (used.some((u) => h.at < u.at + u.len && h.at + h.len > u.at)) continue;
    used.push(h);
    // campo já escolhido cobre a seção dele; seção escolhida é trocada pelo campo
    if (p.kind === "secao" && out.some((o) => (PLACE_BY_ID.get(o) as { section?: string }).section === p.id)) continue;
    if (p.kind === "campo") { const i = out.indexOf(p.section); if (i >= 0) { out[i] = p.id; continue; } }
    out.push(h.id);
  }
  return order(out).slice(0, max);
}

/** Ferramenta do Gemini: mostra o cartão com o botão que leva ao lugar. */
export const PLACE_DECLARATION = {
  name: "mostrar_onde",
  description:
    "Mostra no chat um cartão ilustrado com botão que leva a pessoa DIRETO ao lugar: abre o Personalizar na seção e no campo exato (destacado), troca a aba do perfil, abre o histórico ou outra página. Prefira o CAMPO exato (ex.: particulas em vez de efeitos). Use em TODA resposta que fale de algo que a pessoa pode mudar, ver ou acessar. Até 3 por resposta. Lugares: " +
    PLACES.map((p) => `${p.id}=${p.kind === "campo" ? `${p.sectionTitle}›${p.title}` : p.title}`).join("; "),
  parameters: {
    type: "object",
    properties: {
      lugar: { type: "string", enum: PLACES.map((p) => p.id) },
      dica: { type: "string", description: "o que fazer lá, bem curto (até 80 caracteres), ex.: \"Escolha Neve\"" },
    },
    required: ["lugar"],
  },
};

export type PlaceLink = { lugar: string; dica?: string };
