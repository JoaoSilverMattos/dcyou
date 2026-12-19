import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { confirmIfPaid, mpConfigured } from "@/lib/mercadopago";
import { env } from "@/lib/env";

/**
 * Notificação do Mercado Pago (tópico "order"). O corpo só serve para saber QUAL
 * pedido olhar: o status é sempre buscado na API do MP com o nosso token.
 */
export async function POST(request: Request) {
  if (!mpConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  const url = new URL(request.url);
  let id = url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "";
  try {
    const body = (await request.json()) as { data?: { id?: string }; id?: string };
    id = body?.data?.id ?? id;
  } catch {}
  id = String(id);
  if (!/^[A-Za-z0-9]{4,40}$/.test(id)) return NextResponse.json({ ok: true });

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });
  const r = await confirmIfPaid(supabase, id);
  return NextResponse.json({ ok: true, result: r });
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
