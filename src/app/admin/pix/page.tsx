import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { brl } from "@/lib/pix";
import { OrderActions } from "./OrderActions";
import s from "../../plans.module.css";

export const metadata = { title: "Pedidos Pix", robots: { index: false } };

type Row = { id: string; username: string; amount_cents: number; txid: string; status: string; provider: string; created_at: string; paid_at: string | null };

export default async function AdminPix({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: st } = await searchParams;
  const status = st === "paid" || st === "cancelled" || st === "all" ? st : "pending";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/pix");
  const { data: owner } = await supabase.rpc("is_site_owner");
  if (owner !== true) notFound();

  const { data } = await supabase.rpc("admin_pix_orders", { p_status: status });
  const rows = (data ?? []) as Row[];
  const fmt = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
  const TABS = [["pending", "Pendentes"], ["paid", "Pagos"], ["cancelled", "Cancelados"], ["all", "Todos"]] as const;

  return (
    <main className={s.page}>
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}><Link href="/settings">Configurações</Link></nav>
      </header>
      <section className={s.wrap} style={{ maxWidth: 900, textAlign: "left", justifyItems: "stretch" }}>
        <h1 className={s.title} style={{ fontSize: 48 }}>Pedidos Pix</h1>
        <p className="muted">Pix pelo Mercado Pago são liberados sozinhos. Pedidos LivePix precisam de aprovação: confira no LivePix uma doação de R$ 4,99 com o código do pedido na mensagem e clique em Aprovar. Aprovar libera 30 dias.</p>
        <nav className={s.tabs}>
          {TABS.map(([k, label]) => <Link key={k} href={`/admin/pix${k === "pending" ? "" : `?status=${k}`}`} className={status === k ? s.on : ""}>{label}</Link>)}
        </nav>
        {rows.length === 0 ? <p className="muted">Nenhum pedido.</p> : (
          <table className={s.table}>
            <thead><tr><th>Quando</th><th>Quem</th><th>Valor</th><th className={s.hideSm}>Código</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmt(r.created_at)}</td>
                  <td><Link href={`/@${r.username}`}>@{r.username}</Link></td>
                  <td>{brl(r.amount_cents)}</td>
                  <td className={s.hideSm}><code>{r.txid}</code></td>
                  <td>{r.status === "pending" ? (r.provider === "livepix" ? "pendente (LivePix)" : "pendente") : r.status === "paid" ? `pago ${r.provider === "mercadopago" ? "(automático) " : r.provider === "livepix" ? "(LivePix) " : ""}${r.paid_at ? fmt(r.paid_at) : ""}` : "cancelado"}</td>
                  <td>{r.status === "pending" && <OrderActions id={r.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
