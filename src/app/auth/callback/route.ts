import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Tipos de conexão do Discord que guardamos (só as que a pessoa deixou visíveis no Discord). */
const KEEP = new Set(["steam", "xbox", "playstation", "battlenet", "epicgames", "riotgames", "leagueoflegends", "spotify", "twitch", "youtube", "github", "instagram", "tiktok", "twitter", "reddit"]);

/** Retorno do OAuth (login e vinculação): troca o code por sessão em cookie httpOnly. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Login pelo Discord: guarda as contas conectadas visíveis (Steam etc.) e o id do Discord.
      // O token do Discord é usado só aqui, no servidor, e não é armazenado.
      const token = data.session?.provider_token;
      if (token && data.user) await syncDiscord(supabase, data.user.id, token).catch(() => {});
      return NextResponse.redirect(`${origin}${next}`);
    }
  }
  const err = searchParams.get("error_description") ?? "não foi possível entrar";
  return NextResponse.redirect(`${origin}/login?erro=${encodeURIComponent(err)}`);
}

type Conn = { type: string; id: string; name: string; visibility: number; revoked?: boolean };

async function syncDiscord(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, token: string) {
  const r = await fetch("https://discord.com/api/v10/users/@me/connections", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!r.ok) return; // token de outro provedor (Google) ou sem permissão "connections"
  const conns = ((await r.json()) as Conn[]).filter((c) => KEEP.has(c.type) && c.visibility === 1 && !c.revoked);
  await supabase.rpc("sync_discord_id");
  if (conns.length) {
    await supabase.from("profile_connections").upsert(
      conns.map((c) => ({ profile_id: userId, type: c.type, external_id: String(c.id).slice(0, 100), name: String(c.name ?? "").slice(0, 100) })),
      { onConflict: "profile_id,type", ignoreDuplicates: false },
    );
  }
  await syncGuilds(supabase, token).catch(() => {});
}

/** Servidores do Discord da pessoa (escopo "guilds"). Ficam OCULTOS até ela escolher mostrar. */
async function syncGuilds(supabase: Awaited<ReturnType<typeof createClient>>, token: string) {
  const secret = process.env.PIX_CONFIRM_SECRET;
  if (!secret) return;
  const r = await fetch("https://discord.com/api/v10/users/@me/guilds?limit=200", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!r.ok) return; // login antigo sem o escopo "guilds"
  const list = (await r.json()) as { id: string; name: string; icon: string | null }[];
  await supabase.rpc("sync_my_guilds", {
    p_guilds: list.map((g) => ({ id: String(g.id), name: String(g.name).slice(0, 100), icon: g.icon ?? "" })),
    p_secret: secret,
  });
}

// só caminhos internos (evita open redirect)
function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/me";
}
