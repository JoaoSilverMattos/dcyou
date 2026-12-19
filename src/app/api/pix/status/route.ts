import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { confirmIfPaid, mpConfigured } from "@/lib/mercadopago";

/** GET ?order=<uuid>: diz se o pedido (da própria pessoa) já foi pago; confere no MP se preciso. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("order") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });

  const { data: order } = await supabase.from("pix_orders").select("id, status, mp_order_id").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!order) return NextResponse.json({ error: "pedido não encontrado" }, { status: 404 });
  if (order.status === "paid") return NextResponse.json({ paid: true }, { headers: { "Cache-Control": "no-store" } });
  if (!order.mp_order_id || !mpConfigured()) return NextResponse.json({ paid: false, status: order.status });

  const r = await confirmIfPaid(supabase, order.mp_order_id, order.id);
  return NextResponse.json({ paid: r === "paid" || r === "already_paid", status: r }, { headers: { "Cache-Control": "no-store" } });
}
