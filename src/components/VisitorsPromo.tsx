"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const KEY = "dc-promo-visitors";
// onde o pop-up não faz sentido
const SKIP = ["/visitantes", "/login", "/admin", "/auth", "/bem-vindo", "/termos", "/privacidade"];

/**
 * Pop-up "Veja quem viu seu perfil": aparece 1 vez por sessão (cada vez que a
 * pessoa entra no site) para quem está logado e NÃO tem a assinatura ativa.
 * Mostra o número real de visitas identificadas (sem revelar quem).
 */
export function VisitorsPromo() {
  const pathname = usePathname();
  const [data, setData] = useState<{ week: number; total: number } | null>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (SKIP.some((p) => pathname.startsWith(p))) return;
    try { if (sessionStorage.getItem(KEY)) return; } catch { return; }
    let cancel = false;
    const t = setTimeout(async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || cancel) return;
      const { data: until } = await supabase.rpc("visitors_paid_until");
      if (until && new Date(until as string).getTime() > Date.now()) return;
      const { data: teaser } = await supabase.rpc("my_visitor_teaser").maybeSingle();
      if (cancel) return;
      const row = (teaser ?? { week: 0, total: 0 }) as { week: number; total: number };
      try { sessionStorage.setItem(KEY, "1"); } catch {}
      setData({ week: Number(row.week ?? 0), total: Number(row.total ?? 0) });
    }, 1400); // deixa a página aparecer primeiro
    return () => { cancel = true; clearTimeout(t); };
  }, [pathname]);

  useEffect(() => {
    if (!data) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { setClosing(true); setTimeout(() => setData(null), 350); };
  if (!data) return null;

  const who = data.week > 0
    ? <><b>{data.week}</b> {data.week === 1 ? "pessoa viu" : "pessoas viram"} seu perfil nos últimos 7 dias</>
    : data.total > 0
      ? <>Seu perfil já teve <b>{data.total.toLocaleString("pt-BR")}</b> {data.total === 1 ? "visita" : "visitas"}</>
      : <>Descubra quem passa pelo seu perfil</>;

  return (
    <div className={`promo${closing ? " out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="promo-title" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="promo-card">
        <button className="promo-x" onClick={close} aria-label="Fechar">✕</button>
        <div className="promo-eyes" aria-hidden>
          <span /><span /><span />
          <i>👁</i>
        </div>
        <p className="promo-alert"><span className="promo-dot" aria-hidden /> ALERTA DE VISITAS</p>
        <h2 id="promo-title">Veja quem viu seu <em>PERFIL</em> agora</h2>
        <p className="promo-who">{who}.</p>
        <div className="promo-blur" aria-hidden>
          {["a", "b", "c"].map((k) => <span key={k}><i /><b /></span>)}
        </div>
        <div className="promo-price">
          <span className="promo-tag">Preço de lançamento</span>
          <strong>R$ 4,99</strong><small>/mês</small>
        </div>
        <Link href="/visitantes" className="promo-cta" onClick={close}>Ver quem visitou →</Link>
        <button className="promo-later" onClick={close}>agora não</button>
      </div>
    </div>
  );
}
