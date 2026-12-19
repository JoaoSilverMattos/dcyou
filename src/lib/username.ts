/** Regras do @ (as mesmas do banco: ^[a-z0-9_.]{3,24}$). */
export const USERNAME_RE = /^[a-z0-9_.]{3,24}$/;

/** Rotas do site que não podem virar @. */
export const RESERVED = new Set([
  "admin", "api", "auth", "login", "logout", "entrar", "sair", "registrar", "settings", "config", "configuracoes",
  "explore", "explorar", "me", "u", "bem-vindo", "termos", "privacidade", "suporte", "support", "dcyou", "root", "null", "undefined",
  "feed", "seguindo", "visitantes", "apoiar", "stories", "reels",
]);

/** Mensagem amigável para os erros do banco ao trocar o @. */
export function usernameError(e: { code?: string; message?: string }) {
  if (e.code === "23505") return "Já tem alguém com esse @.";
  if (e.message?.includes("uma vez por dia")) return "Você só pode trocar o @ uma vez por dia.";
  if (e.code === "23514") return "3 a 24 caracteres: letras minúsculas, números, _ ou .";
  return "Não foi possível salvar.";
}

/** @ salvo no login do Discord/Google (tira o "#0" antigo do Discord). */
export function usernameFromIdentity(data: Record<string, unknown> | undefined) {
  const raw = String(data?.preferred_username ?? data?.user_name ?? data?.global_name ?? data?.name ?? "");
  return normalizeUsername(raw.split("#")[0]);
}

export function normalizeUsername(v: string) {
  return v.trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_.]/g, "").slice(0, 24);
}
