import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Pix do Mercado Pago pela API de Orders (a de Payments está sendo descontinuada). */
const MP = "https://api.mercadopago.com/v1/orders";

export const mpConfigured = () => !!process.env.MP_ACCESS_TOKEN && !!process.env.PIX_CONFIRM_SECRET;

function token() {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error("MP_ACCESS_TOKEN não configurado");
  return t;
}

export type MpOrder = {
  id: string;
  status: string;
  external_reference?: string;
  total_amount?: string;
  transactions?: { payments?: { payment_method?: { qr_code?: string }; date_of_expiration?: string }[] };
};

export async function createPixOrder(o: { reference: string; cents: number; description: string; email: string }) {
  const amount = (o.cents / 100).toFixed(2);
  const r = await fetch(MP, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", "X-Idempotency-Key": randomUUID() },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      total_amount: amount,
      external_reference: o.reference,
      description: o.description,
      payer: { email: o.email },
      transactions: { payments: [{ amount, payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: "PT30M" }] },
    }),
    cache: "no-store",
  });
  const data = (await r.json()) as MpOrder;
  if (!r.ok) {
    console.error("MP create", r.status, JSON.stringify(data));
    throw new Error("mp");
  }
  const pay = data.transactions?.payments?.[0];
  return {
    id: data.id,
    qr: pay?.payment_method?.qr_code ?? "",
    expiresAt: pay?.date_of_expiration ?? new Date(Date.now() + 30 * 60e3).toISOString(),
  };
}

export async function getOrder(id: string): Promise<MpOrder | null> {
  if (!/^[A-Za-z0-9]{4,40}$/.test(id)) return null;
  const r = await fetch(`${MP}/${id}`, { headers: { Authorization: `Bearer ${token()}` }, cache: "no-store" });
  return r.ok ? ((await r.json()) as MpOrder) : null;
}

/**
 * Confere no Mercado Pago (nunca confia no navegador nem no corpo do webhook) e,
 * se pago, confirma no banco — que libera os 30 dias.
 */
export async function confirmIfPaid(supabase: SupabaseClient, mpOrderId: string, expectedRef?: string) {
  const mp = await getOrder(mpOrderId);
  // só pedidos do dcyou (external_reference = id do pedido, um uuid)
  if (!mp || !/^[0-9a-f-]{36}$/.test(mp.external_reference ?? "")) return "unknown";
  if (expectedRef && mp.external_reference !== expectedRef) return "mismatch";
  if (mp.status !== "processed") return mp.status;
  const cents = Math.round(Number(mp.total_amount ?? 0) * 100);
  const { data, error } = await supabase.rpc("confirm_mp_order", {
    p_order: mp.external_reference,
    p_mp_id: mp.id,
    p_amount_cents: cents,
    p_secret: process.env.PIX_CONFIRM_SECRET,
  });
  if (error) {
    console.error("confirm_mp_order", error.message);
    return "error";
  }
  return data as string;
}
