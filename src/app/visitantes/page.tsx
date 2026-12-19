import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeAvatar } from "@/lib/avatar";
import { Subscribe, type PixOrder } from "./Subscribe";
import { confirmIfPaid, mpConfigured } from "@/lib/mercadopago";
import { VisitorList, type Visitor } from "./VisitorList";
import s from "../plans.module.css";

export const metadata = { title: "Quem visitou seu perfil" };


export default async function Visitantes() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/visitantes");

  // Pix aberto no Mercado Pago: se já foi pago (e a pessoa saiu da página antes), libera agora
  const { data: open } = await supabase.from("pix_orders")
    .select("id, txid, amount_cents, mp_order_id, mp_qr, mp_expires_at")
    .eq("user_id", user.id).eq("status", "pending").eq("kind", "visitors").eq("provider", "mercadopago")
    .not("mp_order_id", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  let pending: PixOrder | null = null;
  if (open?.mp_order_id) {
    const r = mpConfigured() ? await confirmIfPaid(supabase, open.mp_order_id, open.id) : "off";
    if (r !== "paid" && r !== "already_paid" && open.mp_qr && open.mp_expires_at && new Date(open.mp_expires_at).getTime() > Date.now()) {
      pending = { id: open.id, txid: open.txid, cents: open.amount_cents, qr: open.mp_qr, expiresAt: open.mp_expires_at };
    }
  }

  const [{ data: me }, { data: paidUntil }, { data: hidden }] = await Promise.all([
    supabase.from("profiles").select("username, visit_count").eq("id", user.id).single(),
    supabase.rpc("visitors_paid_until"),
    supabase.rpc("my_hidden_visits_split").maybeSingle(),
  ]);
  const split = (hidden ?? { anon: 0, ghost: 0 }) as { anon: number; ghost: number };
  const anon = Number(split.anon ?? 0);
  const ghost = Number(split.ghost ?? 0);
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
  const hiddenNotice = anon + ghost > 0 && (
    <div className={s.notice}>
      <span aria-hidden>👻</span>
      <p>
        {ghost > 0 && <><b>{plural(ghost, "visita foi de um perfil", "visitas foram de perfis")} em modo fantasma</b>{anon > 0 ? " e " : ". "}</>}
        {anon > 0 && <><b>{plural(anon, "visita foi", "visitas foram")} de quem não entrou com Discord ou Google</b>. </>}
        Por privacidade, {anon + ghost === 1 ? "essa visita entra" : "essas visitas entram"} só na contagem e não {anon + ghost === 1 ? "aparece" : "aparecem"} na lista.
      </p>
    </div>
  );

  const until = paidUntil ? new Date(paidUntil as string) : null;
  const active = !!until && until.getTime() > Date.now();
  let visitors: Visitor[] = [];
  if (active) {
    const { data } = await supabase.rpc("get_my_visitors", { p_limit: 200 });
    visitors = (data ?? []) as Visitor[];
  }

  return (
    <main className={s.page}>
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}><Link href="/explore">Explorar</Link><Link href="/me">Meu perfil</Link></nav>
      </header>
      <section className={s.wrap}>
        <h1 className={s.title}>Quem <em>visitou.</em></h1>
        <p className={s.lede}>O número de visitas do seu perfil é público. Saber <b>quem</b> passou por lá faz parte da assinatura.</p>

        <div className={s.stats}>
          <div><b>{Number(me?.visit_count ?? 0).toLocaleString("pt-BR")}</b><span>visitas no total</span></div>
          <div><b>{ghost.toLocaleString("pt-BR")}</b><span>modo fantasma</span></div>
          <div><b>{anon.toLocaleString("pt-BR")}</b><span>sem login</span></div>
        </div>
        {!active && hiddenNotice}

        {active ? (
          <>
            <p className={s.status} style={{ marginBottom: 18 }}>
              Assinatura ativa até <b>{until!.toLocaleDateString("pt-BR")}</b>.
            </p>
            {hiddenNotice}
            {visitors.length === 0 ? (
              <p className={s.ghost}>
                {anon + ghost > 0 ? "Nenhuma visita identificada ainda." : "Ninguém visitou seu perfil ainda."} Compartilhe dcyou.com.br/@{me?.username}!
              </p>
            ) : (
              <VisitorList visitors={visitors.map((v) => ({ ...v, avatar_url: safeAvatar(v.avatar_url) }))} />
            )}
            <p className={s.fine}>Quem está em modo fantasma ou sem login entra só na contagem, nunca na lista.</p>
            <div style={{ marginTop: 30, width: "100%", display: "grid", justifyItems: "center" }}>
              <Subscribe active pending={pending} />
            </div>
          </>
        ) : (
          <Subscribe active={false} pending={pending} expired={!!until} />
        )}
      </section>
    </main>
  );
}
