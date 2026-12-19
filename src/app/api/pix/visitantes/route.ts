import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createPixOrder, mpConfigured } from "@/lib/mercadopago";

/** POST: gera (ou reaproveita) o Pix do Mercado Pago da assinatura "Quem visitou". */
export async function POST() {
  if (!mpConfigured()) return NextResponse.json({ error: "Pagamento indisponível no momento." }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });

  const { data: order, error } = await supabase.rpc("create_visitors_order");
  if (error || !order) return NextResponse.json({ error: "Não foi possível criar o pedido." }, { status: 500 });

  if (order.mp_order_id && order.mp_qr) {
    return NextResponse.json({ id: order.id, txid: order.txid, cents: order.amount_cents, qr: order.mp_qr, expiresAt: order.mp_expires_at });
  }

  try {
    const mp = await createPixOrder({
      reference: order.id,
      cents: order.amount_cents,
      description: "dcyou - Quem visitou (30 dias)",
      email: user.email || `${user.id}@usuarios.dcyou.com.br`,
    });
    await supabase.rpc("attach_mp_order", { p_order: order.id, p_mp_id: mp.id, p_qr: mp.qr, p_expires: mp.expiresAt });
    return NextResponse.json({ id: order.id, txid: order.txid, cents: order.amount_cents, qr: mp.qr, expiresAt: mp.expiresAt });
  } catch {
    return NextResponse.json({ error: "Não consegui gerar o Pix agora. Tente de novo." }, { status: 502 });
  }
}
