"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AppItem } from "@/lib/theme";

/**
 * Mini-app com JavaScript do perfil, rodando ISOLADO:
 * - iframe com sandbox="allow-scripts" e SEM allow-same-origin → origem opaca: não lê
 *   cookies/login do dcyou, não mexe na página, não redireciona, não abre pop-up nem formulário;
 * - CSP dentro do documento: não manda dados para fora (connect-src 'none'), imagens só
 *   do nosso Storage e dos catálogos, scripts só inline ou de CDNs conhecidas.
 * A altura se ajusta sozinha (o app avisa a altura por postMessage).
 */

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
  "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
  "font-src https://fonts.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com data:",
  `img-src data: blob: ${SUPA} https://upload.wikimedia.org https://*.mzstatic.com https://covers.openlibrary.org https://cdn.discordapp.com https://*.steamstatic.com`,
  `media-src data: blob: ${SUPA}`,
  "connect-src 'none'",
  "worker-src blob:",
  "frame-src https://www.youtube-nocookie.com https://open.spotify.com",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

const REPORTER = `<script>(function(){var last=0;function send(){var h=Math.ceil(Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0));if(h!==last){last=h;parent.postMessage({dcApp:1,h:h},"*")}}addEventListener("load",send);new ResizeObserver(send).observe(document.documentElement);setInterval(send,1000)})()<\/script>`;

export function appDocument(html: string, accent: string, ink: string) {
  const full = /<html[\s>]/i.test(html);
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${CSP}"><style>:root{--accent:${accent};--ink:${ink}}html,body{margin:0;background:transparent;color:var(--ink);font-family:system-ui,sans-serif}</style>`;
  if (full) return html.replace(/<head[^>]*>/i, (m) => m + head).replace(/<\/body>/i, REPORTER + "</body>");
  return `<!doctype html><html><head>${head}</head><body>${html}${REPORTER}</body></html>`;
}

export function AppFrame({ app, accent, ink, minHeight }: { app: AppItem; accent: string; ink: string; minHeight?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(minHeight ?? 160);
  const doc = useMemo(() => appDocument(app.html, accent, ink), [app.html, accent, ink]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      const d = e.data as { dcApp?: number; h?: number };
      if (d?.dcApp === 1 && typeof d.h === "number") setH(Math.max(minHeight ?? 40, Math.min(6000, Math.round(d.h))));
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [minHeight]);
  return (
    <iframe
      ref={ref}
      className="nv-app"
      title={app.title || app.id}
      sandbox="allow-scripts"
      srcDoc={doc}
      referrerPolicy="no-referrer"
      loading="lazy"
      style={{ width: "100%", height: h, border: 0, display: "block", background: "transparent", colorScheme: "normal" }}
    />
  );
}
