import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listHistory, revertTo } from "@/lib/assistantHistory";

/** GET: histórico do assistente da pessoa. POST { id }: volta para antes daquele pedido. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  return NextResponse.json({ items: await listHistory(supabase, user.id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { id } = (await request.json().catch(() => ({}))) as { id?: unknown };
  if (typeof id !== "number" || !Number.isInteger(id)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const res = await revertTo(supabase, user.id, id);
  if (!res) return NextResponse.json({ error: "Esse ponto do histórico não existe mais." }, { status: 404 });
  return NextResponse.json({ ok: true, ...res, items: await listHistory(supabase, user.id) });
}
