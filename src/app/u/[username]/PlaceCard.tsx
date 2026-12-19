"use client";
import { PLACE_BY_ID, SECTION_TITLES, norm, type Place, type PlaceLink } from "@/lib/assistantPlaces";

/** Desenhos dos ícones (traço, 24×24). */
const ICON: Record<string, string> = {
  temas: "M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z M18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z",
  identidade: "M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M4 21a8 8 0 0 1 16 0",
  carteira: "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 7l12-3v3 M16 13.5h.01",
  privacidade: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z M3 3l18 18",
  cores: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  tipografia: "M5 7V4h14v3 M12 4v16 M9 20h6",
  layout: "M4 4h16v16H4z M4 10h16 M10 10v10",
  blocos: "M4 5h16v4H4z M4 11h16v4H4z M4 17h10v3H4z",
  cursor: "M5 3l14 7-6 2-2 6z",
  entrada: "M5 21V4h10v17 M15 5l4 1.5V21 M3 21h18 M11.5 13h.01",
  efeitos: "M12 2v20 M3.3 7l17.4 10 M3.3 17l17.4-10 M9 3.5l3 2 3-2 M9 20.5l3-2 3 2",
  redes: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  site: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18",
  html: "M8 7l-5 5 5 5 M16 7l5 5-5 5 M13.5 5l-3 14",
  css: "M8 4c-2 0-2 2-2 4s-2 4-2 4 2 2 2 4 0 4 2 4 M16 4c2 0 2 2 2 4s2 4 2 4-2 2-2 4 0 4-2 4",
  recomecar: "M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4",
  musica: "M9 18V5l11-2v13 M6 15a3 3 0 1 1 0 6a3 3 0 1 1 0-6z M17 13a3 3 0 1 1 0 6a3 3 0 1 1 0-6z",
  aba_estante: "M4 4h4v16H4z M9 6h4v14H9z M14.5 6.5l3.8-1 3.2 13.5-3.8 1z",
  aba_mural: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  pagina_feed: "M4 5h16v4H4z M4 12h16 M4 16h16 M4 20h10",
  pagina_explorar: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z M15.5 8.5l-2 5-5 2 2-5z",
  pagina_visitantes: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z",
  pagina_configuracoes: "M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1L7 17 M17 7l2.1-2.1",
  historico: "M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4 M12 8v4l3 2",
  ver_como_visitante: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z",
  pagina_apoiar: "M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.8C20 15.4 12 20 12 20z",
};

const iconOf = (id: string) => ICON[id] ?? ICON[(PLACE_BY_ID.get(id) as { section?: string } | undefined)?.section ?? ""] ?? ICON.temas;

function Icon({ id, x, y, s }: { id: string; x: number; y: number; s: number }) {
  return (
    <svg x={x} y={y} width={s} height={s} viewBox="0 0 24 24">
      <path className="ic" d={iconOf(id)} />
    </svg>
  );
}

const cut = (t: string, n = 19) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

/** Ilustração: passo 1 (botão Personalizar) → passo 2 (seção destacada no painel). */
function SectionArt({ p }: { p: Extract<Place, { kind: "secao" | "campo" }> }) {
  const field = p.kind === "campo" ? p : null;
  const total = SECTION_TITLES.length;
  const start = Math.max(0, Math.min(p.row - 2, total - 5));
  return (
    <svg className="nv-ai-go-art" viewBox="0 0 260 112" aria-hidden>
      {/* perfil */}
      <rect className="pg" x="4" y="6" width="104" height="100" rx="9" />
      <rect className="cd" x="16" y="18" width="56" height="62" rx="6" />
      <circle className="ac" cx="44" cy="36" r="9" />
      <rect className="ln" x="27" y="52" width="34" height="5" rx="2.5" />
      <rect className="ln2" x="31" y="62" width="26" height="4" rx="2" />
      <g className="pulse"><rect className="ac" x="50" y="86" width="52" height="14" rx="7" /></g>
      <text className="btxt" x="76" y="95.5" textAnchor="middle">Personalizar</text>
      <circle className="step" cx="50" cy="86" r="7" /><text className="stxt" x="50" y="89">1</text>
      {/* seta */}
      <path className="arrow" d="M112 92 C 126 92, 124 56, 138 56" />
      <path className="arrow" d="M133 52 l5 4 -5 4" />
      {/* painel */}
      <rect className="pg" x="142" y="6" width="114" height="100" rx="9" />
      <rect className="ln" x="152" y="14" width="46" height="6" rx="3" />
      {field ? (
        <>
          <g className="row on"><rect x="148" y="26" width="102" height="13" rx="4" /><text x="155" y="35">{cut(field.sectionTitle)}</text></g>
          <rect className="ln2" x="156" y="46" width="60" height="4" rx="2" />
          <g className="pulse"><rect className="fld" x="152" y="55" width="96" height="22" rx="6" /></g>
          <text className="ftxt" x="160" y="69">{cut(field.title, 20)}</text>
          <rect className="ln2" x="156" y="84" width="74" height="4" rx="2" />
          <rect className="ln2" x="156" y="93" width="50" height="4" rx="2" />
          <circle className="step" cx="250" cy="57" r="7" /><text className="stxt" x="250" y="60">2</text>
        </>
      ) : <>{Array.from({ length: 5 }, (_, i) => {
        const r = start + i;
        const on = r === p.row;
        const y = 26 + i * 15.5;
        return (
          <g key={r} className={on ? "row on" : "row"}>
            <rect x="148" y={y} width="102" height="13" rx="4" />
            <text x="155" y={y + 9}>{cut(SECTION_TITLES[r])}</text>
          </g>
        );
      })}
      <circle className="step" cx="250" cy={26 + (p.row - start) * 15.5 + 1} r="7" /><text className="stxt" x="250" y={26 + (p.row - start) * 15.5 + 4}>2</text></>}    </svg>
  );
}

/** Ilustração: o próprio perfil com a aba certa acesa. */
function TabArt({ p }: { p: Extract<Place, { kind: "aba" }> }) {
  const left = p.tab === "mural";
  return (
    <svg className="nv-ai-go-art" viewBox="0 0 260 112" aria-hidden>
      <rect className="pg" x="4" y="6" width="252" height="100" rx="9" />
      <rect className="cd" x="16" y="18" width="70" height="78" rx="6" />
      <circle className="ac" cx="51" cy="38" r="10" />
      <rect className="ln" x="30" y="56" width="42" height="5" rx="2.5" />
      <rect className="ln2" x="34" y="66" width="34" height="4" rx="2" />
      <g className={left ? "row on pulse" : "row"}><rect x="98" y="18" width="70" height="16" rx="8" /><text x="133" y="29" textAnchor="middle">Mural</text></g>
      <g className={!left ? "row on pulse" : "row"}><rect x="174" y="18" width="70" height="16" rx="8" /><text x="209" y="29" textAnchor="middle">Estante</text></g>
      {[0, 1, 2].map((i) => <rect key={i} className="cd" x={98 + i * 50} y="42" width="44" height="54" rx="5" />)}
      <Icon id={p.id} x={108} y={55} s={24} /><Icon id={p.id} x={158} y={55} s={24} /><Icon id={p.id} x={208} y={55} s={24} />
    </svg>
  );
}

/** Ilustração: janelinha do navegador com o endereço da página. */
function PageArt({ p }: { p: Extract<Place, { kind: "pagina" }> }) {
  return (
    <svg className="nv-ai-go-art" viewBox="0 0 260 112" aria-hidden>
      <rect className="pg" x="4" y="6" width="252" height="100" rx="9" />
      <circle className="ln" cx="16" cy="17" r="3" /><circle className="ln" cx="26" cy="17" r="3" /><circle className="ln" cx="36" cy="17" r="3" />
      <rect className="cd" x="48" y="10" width="196" height="14" rx="7" />
      <text className="url" x="58" y="20.5">dcyou.com.br<tspan className="urlp">{p.href}</tspan></text>
      <g className="pulse"><circle className="ac" cx="130" cy="64" r="26" /></g>
      <svg x="114" y="48" width="32" height="32" viewBox="0 0 24 24"><path className="ic on" d={ICON[p.id]} /></svg>
      <rect className="ln2" x="22" y="44" width="62" height="5" rx="2.5" /><rect className="ln2" x="22" y="56" width="48" height="5" rx="2.5" /><rect className="ln2" x="22" y="68" width="56" height="5" rx="2.5" />
      <rect className="ln2" x="176" y="44" width="62" height="5" rx="2.5" /><rect className="ln2" x="186" y="56" width="52" height="5" rx="2.5" /><rect className="ln2" x="180" y="68" width="58" height="5" rx="2.5" />
    </svg>
  );
}

/** Ilustração: botões da própria tela (histórico do chat, ver como visitante). */
function ActionArt({ p }: { p: Extract<Place, { kind: "acao" }> }) {
  const hist = p.action === "historico";
  return (
    <svg className="nv-ai-go-art" viewBox="0 0 260 112" aria-hidden>
      <rect className="pg" x="4" y="6" width="252" height="100" rx="9" />
      {hist ? (
        <>
          <rect className="cd" x="70" y="14" width="120" height="88" rx="8" />
          <g className="row"><rect x="80" y="22" width="48" height="14" rx="7" /><text x="104" y="31.5" textAnchor="middle">Chat</text></g>
          <g className="row on pulse"><rect x="132" y="22" width="50" height="14" rx="7" /><text x="157" y="31.5" textAnchor="middle">Histórico</text></g>
          {[0, 1, 2].map((i) => <g key={i}><rect className="ln2" x="80" y={46 + i * 18} width="100" height="13" rx="4" /><rect className="ac" x="150" y={49 + i * 18} width="26" height="7" rx="3.5" /></g>)}
        </>
      ) : (
        <>
          <rect className="cd" x="20" y="16" width="70" height="80" rx="6" />
          <circle className="ac" cx="55" cy="38" r="10" />
          <rect className="ln" x="35" y="56" width="40" height="5" rx="2.5" />
          <Icon id={p.id} x={128} y={30} s={34} />
          <g className="row on pulse"><rect x="110" y="78" width="96" height="16" rx="8" /><text x="158" y="89" textAnchor="middle">Ver como visitante</text></g>
          <g className="row"><rect x="210" y="78" width="40" height="16" rx="8" /><text x="230" y="89" textAnchor="middle">Pers.</text></g>
        </>
      )}
    </svg>
  );
}

export function PlaceCard({ link, onGo }: { link: PlaceLink; onGo: (p: Place) => void }) {
  const p = PLACE_BY_ID.get(link.lugar);
  if (!p) return null;
  const crumb = p.kind === "secao" ? "Personalizar ›" : p.kind === "campo" ? `Personalizar › ${p.sectionTitle} ›` : p.kind === "aba" ? "Seu perfil ›" : p.kind === "acao" ? (p.action === "historico" ? "Assistente ›" : "Seu perfil ›") : "Página ›";
  const inner = (
    <>
      {p.kind === "secao" || p.kind === "campo" ? <SectionArt p={p} /> : p.kind === "aba" ? <TabArt p={p} /> : p.kind === "acao" ? <ActionArt p={p} /> : <PageArt p={p} />}
      <span className="nv-ai-go-txt">
        <span className="nv-ai-go-ic"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path className="ic" d={iconOf(p.id)} /></svg></span>
        <span>
          <small>{crumb}</small>
          <b>{p.title}</b>
          <em>{link.dica || p.what}</em>
        </span>
      </span>
      <span className="nv-ai-go-btn">{p.kind === "pagina" ? "Abrir página" : "Me leva lá"} <span aria-hidden>→</span></span>
    </>
  );
  return p.kind === "pagina"
    ? <a className="nv-ai-go" href={p.href}>{inner}</a>
    : <button type="button" className="nv-ai-go" onClick={() => onGo(p)}>{inner}</button>;
}

/**
 * Texto da resposta com os lugares dos cartões clicáveis
 * (ex.: "…em Partículas escolha Neve" → "Partículas" vira link que leva lá).
 */
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function LinkedText({ text, links, onGo }: { text: string; links?: PlaceLink[]; onGo: (p: Place) => void }) {
  if (!links?.length) return <>{text}</>;
  // versão sem acento e minúscula, com mapa de posição para o texto original
  let low = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = norm(text[i]);
    for (let k = 0; k < c.length; k++) { low += c[k]; at.push(i); }
  }
  at.push(text.length);
  const marks: { a: number; b: number; p: Place }[] = [];
  for (const l of links) {
    const p = PLACE_BY_ID.get(l.lugar);
    if (!p) continue;
    // o nome exato do lugar primeiro; depois as palavras-chave, da mais longa para a mais curta
    const keys = [norm(p.title), ...p.kw.map(norm).sort((x, y) => y.length - x.length)].filter((k) => k.length >= 3);
    for (const k of keys) {
      const m = new RegExp(`(^|[^a-z0-9])(${escRe(k)})(?![a-z0-9])`).exec(low);
      if (!m) continue;
      const a = at[m.index + m[1].length], b = at[m.index + m[1].length + k.length];
      if (marks.some((x) => a < x.b && b > x.a)) continue;
      marks.push({ a, b, p });
      break;
    }
  }
  if (!marks.length) return <>{text}</>;
  marks.sort((x, y) => x.a - y.a);
  const out: React.ReactNode[] = [];
  let pos = 0;
  marks.forEach((m, i) => {
    out.push(text.slice(pos, m.a));
    const label = text.slice(m.a, m.b);
    out.push(m.p.kind === "pagina"
      ? <a key={i} className="nv-ai-inl" href={m.p.href}>{label}</a>
      : <button key={i} type="button" className="nv-ai-inl" onClick={() => onGo(m.p)}>{label}</button>);
    pos = m.b;
  });
  out.push(text.slice(pos));
  return <>{out}</>;
}
