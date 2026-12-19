"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PixQr } from "@/components/PixQr";
import { LIVEPIX_URL, VISITORS_PRICE_CENTS, brl } from "@/lib/pix";
import { createClient } from "@/lib/supabase/client";
import s from "../plans.module.css";

export type PixOrder = { id: string; txid: string; cents: number; qr: string; expiresAt: string };

export function Subscribe({ active, pending, expired }: { active: boolean; pending: PixOrder | null; expired?: boolean }) {
  const router = useRouter();
  const [order, setOrder] = useState<PixOrder | null>(pending);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(false);
  const [left, setLeft] = useState(0);

  // contagem regressiva do QR
  useEffect(() => {
    if (!order) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(order.expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [order]);

  // confere o pagamento a cada 4 s (o servidor pergunta ao Mercado Pago)
  useEffect(() => {
    if (!order || paid) return;
    let stop = false;
    const check = async () => {
      try {
        const r = await fetch(`/api/pix/status?order=${order.id}`, { cache: "no-store" });
        const j = (await r.json()) as { paid?: boolean };
        if (j.paid && !stop) {
          setPaid(true);
          setTimeout(() => { setOrder(null); router.refresh(); }, 1800);
        }
      } catch {}
    };
    const t = setInterval(check, 4000);
    return () => { stop = true; clearInterval(t); };
  }, [order, paid, router]);

  // pedido pelo LivePix (aprovação manual): confere a cada 15 s se já foi aprovado
  const [lp, setLp] = useState<{ id: string; txid: string } | null>(null);
  useEffect(() => {
    if (!lp) return;
    const supabase = createClient();
    const t = setInterval(async () => {
      const { data } = await supabase.from("pix_orders").select("status").eq("id", lp.id).maybeSingle();
      if (data?.status === "paid") { clearInterval(t); setLp(null); setPaid(true); setTimeout(() => router.refresh(), 1800); }
    }, 15000);
    return () => clearInterval(t);
  }, [lp, router]);

  const startLivePix = async () => {
    setBusy(true);
    setError("");
    const { data, error } = await createClient().rpc("create_livepix_order");
    setBusy(false);
    if (error || !data) return setError("Não foi possível criar o pedido. Tente de novo.");
    setLp({ id: data.id, txid: data.txid });
  };

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/pix/visitantes", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setOrder(j as PixOrder);
    } catch (e) {
      setError((e as Error).message || "Não foi possível gerar o Pix. Tente de novo.");
    }
    setBusy(false);
  };

  const expiredQr = order && left === 0;

  return (
    <div className={s.plan}>
      <span className={s.badge}>Preço de lançamento</span>
      <div className={s.price}>{brl(VISITORS_PRICE_CENTS)} <small>/ mês</small></div>
      <ul className={s.perks}>
        <li>Veja quem visitou seu perfil e quando</li>
        <li>Quantas vezes cada pessoa voltou</li>
        <li>Pagamento por Pix, liberado na hora</li>
      </ul>

      {paid ? (
        <p className={s.status}><b>Pagamento confirmado ✓</b><br />Liberando sua lista…</p>
      ) : !order || expiredQr ? (
        <>
          {expiredQr && <p className={s.status}>O QR Code expirou. Gere um novo.</p>}
          {!expiredQr && expired && !active && <p className={s.status}>Sua assinatura venceu. Renove para ver a lista de novo.</p>}
          {lp ? (
            <div className={s.lp}>
              <b>Pagar pelo LivePix</b>
              <PixQr code={LIVEPIX_URL} size={170} showCopy={false} />
              <a className="btn solid" href={LIVEPIX_URL} target="_blank" rel="noopener noreferrer">Abrir LivePix →</a>
              <ol className={s.steps}>
                <li>Mande <b>{brl(VISITORS_PRICE_CENTS)}</b> pelo LivePix.</li>
                <li>Na mensagem, escreva o código <b className={s.code}>{lp.txid}</b> (é assim que sabemos que foi você).</li>
                <li>A liberação é manual, geralmente em poucas horas. Esta página atualiza sozinha.</li>
              </ol>
              <button className={s.linkBtn} onClick={() => setLp(null)}>voltar para o Pix automático</button>
            </div>
          ) : (
            <>
              <button className="btn solid" onClick={start} disabled={busy}>
                {busy ? "Gerando QR Code…" : active ? "Renovar por mais 30 dias" : "Assinar com Pix"}
              </button>
              <button className={s.linkBtn} onClick={startLivePix} disabled={busy}>ou pagar pelo LivePix (liberação manual)</button>
            </>
          )}
          <p className={s.fine} style={{ margin: 0 }}>Cada pagamento vale 30 dias e soma com o tempo que ainda falta. Para continuar, renove todo mês.</p>
        </>
      ) : (
        <>
          <PixQr code={order.qr} />
          <ol className={s.steps}>
            <li>Pague {brl(order.cents)} no app do seu banco (QR Code ou copia e cola).</li>
            <li>A liberação é automática: esta página atualiza sozinha em alguns segundos.</li>
          </ol>
          <p className={s.key}>
            <span className={s.waiting} aria-hidden /> aguardando pagamento · expira em {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            <br />Pedido <b>{order.txid}</b>
          </p>
        </>
      )}
      {error && <p className="notice error" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}
