import "server-only";

/* Steam — tudo no servidor. A chave (STEAM_API_KEY) nunca vai para o navegador. */

const KEY = process.env.STEAM_API_KEY ?? "";
export const hasSteamKey = () => KEY.length > 0;

export type OwnedGame = { appid: number; name: string; playtime_forever: number; rtime_last_played?: number };

/** Biblioteca da pessoa. Só funciona com perfil Steam público ("Detalhes dos jogos: Público"). */
export async function getOwnedGames(steamId: string): Promise<OwnedGame[] | "private" | "nokey"> {
  if (!KEY) return "nokey";
  const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${KEY}&steamid=${encodeURIComponent(steamId)}&include_appinfo=1&include_played_free_games=1&format=json`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`steam ${r.status}`);
  const j = (await r.json()) as { response?: { games?: OwnedGame[] } };
  return j.response?.games ?? "private";
}

/** Aceita SteamID64, link /profiles/<id> ou /id/<apelido>. */
export async function resolveSteamId(input: string): Promise<string | null> {
  const s = input.trim();
  if (/^\d{17}$/.test(s)) return s;
  const prof = s.match(/steamcommunity\.com\/profiles\/(\d{17})/);
  if (prof) return prof[1];
  const vanity = s.match(/steamcommunity\.com\/id\/([\w-]{2,32})/)?.[1] ?? (/^[\w-]{2,32}$/.test(s) ? s : null);
  if (!vanity || !KEY) return null;
  const r = await fetch(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${KEY}&vanityurl=${vanity}`, { cache: "no-store" });
  const j = (await r.json()) as { response?: { success: number; steamid?: string } };
  return j.response?.success === 1 ? j.response.steamid ?? null : null;
}

/** Busca na loja da Steam (pública, sem chave). */
export async function searchStore(q: string): Promise<{ appid: number; name: string }[]> {
  const r = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=portuguese&cc=BR`, {
    next: { revalidate: 3600 },
  });
  if (!r.ok) return [];
  const j = (await r.json()) as { items?: { id: number; name: string; type: string }[] };
  return (j.items ?? []).filter((i) => i.type === "app").slice(0, 10).map((i) => ({ appid: i.id, name: i.name }));
}
