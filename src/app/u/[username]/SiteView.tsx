"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TRUSTED_LINK_HOSTS, buildSiteDoc, type SiteData, type SiteFiles } from "@/lib/site";

/**
 * Mostra o Site próprio em tela cheia, isolado (iframe sandbox sem allow-same-origin).
 * Recebe do site só pedidos simples por postMessage: abrir painel social, abrir link,
 * ir para outra página do dcyou, avisar erro e posição da rolagem. Nada mais.
 */

export type SitePanel = "perfil" | "mural" | "estante" | "seguir" | "curtir" | "carteira" | "musica";
const PANELS = new Set<string>(["perfil", "mural", "estante", "seguir", "curtir", "carteira", "musica"]);

/** hash curto do documento (para recriar o iframe quando o site muda) */
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i += 7) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}-${h}`;
}

export function SiteView({ site, data, onPanel, onError }: { site: SiteFiles; data: SiteData; onPanel: (p: SitePanel) => void; onError?: (msg: string) => void }) {
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null);
  const scrollY = useRef(0);
  const first = useRef(true);
  const [remount, setRemount] = useState(0);
  const [leaving, setLeaving] = useState<string | null>(null);
  const lastAction = useRef(0);

  // quem edita o código à mão digita rápido: atualiza o site meio segundo depois da última mudança
  const [shown, setShown] = useState(site);
  useEffect(() => {
    if (shown === site) return;
    const t = setTimeout(() => setShown(site), 500);
    return () => clearTimeout(t);
  }, [site, shown]);

  const doc = useMemo(() => {
    // 1ª montagem igual à do servidor; nas próximas (o dono editando) volta para onde estava rolado
    const d = buildSiteDoc(shown, data, first.current ? {} : { scrollY: scrollY.current });
    first.current = false;
    return d;
  }, [shown, data]);
  const key = `${remount}:${hash(doc)}`;

  // se o site tentar navegar o próprio quadro para outro endereço, volta para o site
  const loads = useRef({ key: "", n: 0 });
  const onLoad = () => {
    if (loads.current.key !== key) loads.current = { key, n: 0 };
    loads.current.n += 1;
    if (loads.current.n > 1) setRemount((r) => r + 1);
  };

  useEffect(() => {
    const open = (u: string) => {
      let url: URL;
      try { url = new URL(u); } catch { return; }
      if (url.protocol === "mailto:") { window.location.href = url.toString(); return; }
      if (url.protocol !== "https:" && url.protocol !== "http:") return;
      const host = url.hostname.replace(/^www\./, "");
      if (TRUSTED_LINK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) window.open(url.toString(), "_blank", "noopener,noreferrer");
      else setLeaving(url.toString());
    };
    const on = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data as { dc?: number; t?: string; o?: string; u?: string; m?: string; y?: number; l?: number };
      if (!m || m.dc !== 1 || typeof m.t !== "string") return;
      if (m.t === "scroll" && typeof m.y === "number") { scrollY.current = m.y; return; }
      if (m.t === "erro" && typeof m.m === "string") { onError?.(m.m.slice(0, 300) + (m.l ? ` (linha ${m.l} do documento)` : "")); return; }
      // ações vindas de clique: no máximo uma a cada 700 ms (um site não consegue ficar abrindo coisas sozinho)
      if (Date.now() - lastAction.current < 700) return;
      lastAction.current = Date.now();
      if (m.t === "abrir" && typeof m.o === "string" && PANELS.has(m.o)) onPanel(m.o as SitePanel);
      else if (m.t === "link" && typeof m.u === "string") open(m.u);
      else if (m.t === "ir" && typeof m.u === "string" && /^\/(?!\/)[\w@\-./?=&%#]*$/.test(m.u)) router.push(m.u);
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [onPanel, onError, router]);

  // a página de fora não rola: quem rola é o site
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = prev; };
  }, []);

  let leavingHost = "";
  try { leavingHost = leaving ? new URL(leaving).hostname : ""; } catch {}

  return (
    <>
      <iframe
        key={key}
        ref={frame}
        className="nv-site"
        title={`Site de ${data.perfil.nome}`}
        sandbox="allow-scripts"
        srcDoc={doc}
        onLoad={onLoad}
        referrerPolicy="no-referrer"
        allow="fullscreen"
      />
      {leaving && (
        <div className="nv-site-panel" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setLeaving(null); }}>
          <div className="nv-site-mini">
            <b style={{ fontSize: 17 }}>Abrir link externo?</b>
            <p style={{ margin: 0 }}>Você vai sair do dcyou para <b>{leavingHost}</b></p>
            <small style={{ opacity: 0.7, wordBreak: "break-all" }}>{leaving.slice(0, 160)}</small>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="nv-site-btn solid" onClick={() => { window.open(leaving, "_blank", "noopener,noreferrer"); setLeaving(null); }}>Abrir</button>
              <button className="nv-site-btn" onClick={() => setLeaving(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
