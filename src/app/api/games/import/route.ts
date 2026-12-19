import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOwnedGames, hasSteamKey, resolveSteamId } from "@/lib/steam";

/**
 * POST /api/games/import  { steam?: string }
 * Importa a biblioteca da Steam: usa a Steam conectada ao Discord ou o link/ID informado.
 * Atualiza horas jogadas dos jogos que já existem; nunca apaga nada.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!hasSteamKey()) return NextResponse.json({ error: "A importação da Steam ainda não foi ativada no servidor." }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { steam?: string };
  const { data: conn } = await supabase.from("profile_connections").select("external_id, synced_at").eq("profile_id", user.id).eq("type", "steam").maybeSingle();

  // limite: uma importação a cada 5 minutos
  if (conn?.synced_at && Date.now() - new Date(conn.synced_at).getTime() < 5 * 60_000) {
    return NextResponse.json({ error: "Você importou há pouco. Tente de novo em alguns minutos." }, { status: 429 });
  }

  const steamId = body.steam ? await resolveSteamId(body.steam) : conn?.external_id ?? null;
  if (!steamId) {
    return NextResponse.json({ error: body.steam ? "Não encontrei esse perfil da Steam." : "Nenhuma Steam conectada. Cole o link do seu perfil da Steam." }, { status: 400 });
  }

  let owned;
  try { owned = await getOwnedGames(steamId); } catch { return NextResponse.json({ error: "A Steam não respondeu. Tente de novo." }, { status: 502 }); }
  if (owned === "nokey") return NextResponse.json({ error: "A importação da Steam ainda não foi ativada no servidor." }, { status: 503 });
  if (owned === "private") {
    return NextResponse.json({ error: "Seu perfil da Steam está privado. Em Steam → Perfil → Privacidade, deixe \"Detalhes dos jogos\" como Público." }, { status: 403 });
  }

  const top = owned.sort((a, b) => b.playtime_forever - a.playtime_forever).slice(0, 300);
  const rows = top.map((g) => ({
    profile_id: user.id,
    source: "steam",
    external_id: String(g.appid),
    title: g.name.slice(0, 120),
    playtime_min: g.playtime_forever,
    last_played: g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null,
  }));

  // upsert sem sobrescrever status/nota/favorito que a pessoa já definiu
  const { error } = await supabase.from("games").upsert(rows, { onConflict: "profile_id,source,external_id", ignoreDuplicates: false });
  if (error) return NextResponse.json({ error: error.message.includes("limite") ? "Limite de 500 jogos atingido." : "Não foi possível salvar os jogos." }, { status: 500 });

  await supabase.from("profile_connections").upsert(
    { profile_id: user.id, type: "steam", external_id: steamId, synced_at: new Date().toISOString() },
    { onConflict: "profile_id,type" },
  );
  return NextResponse.json({ imported: rows.length, total: owned.length });
}
