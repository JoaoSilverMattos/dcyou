import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readTheme } from "@/lib/theme";
import { buildPageHtml, pageDataFrom } from "@/lib/pageHtml";

/** POST { html }: devolve o HTML da página livre já limpo, com os dados da própria pessoa. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { html } = (await request.json().catch(() => ({}))) as { html?: unknown };
  if (typeof html !== "string") return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const [{ data: p }, { data: layout }] = await Promise.all([
    supabase.from("profiles").select("display_name, username, bio, avatar_url, banner_url, follower_count, like_count").eq("id", user.id).single(),
    supabase.from("profile_layouts").select("theme").eq("profile_id", user.id).maybeSingle(),
  ]);
  if (!p) return NextResponse.json({ error: "Perfil não encontrado." }, { status: 404 });
  return NextResponse.json({ html: buildPageHtml(html, pageDataFrom(p, readTheme(layout?.theme))) }, { headers: { "Cache-Control": "no-store" } });
}
