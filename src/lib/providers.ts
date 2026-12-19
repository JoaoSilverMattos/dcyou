import type { Provider } from "@supabase/supabase-js";

/**
 * Provedores de login. "azure" = contas Microsoft (Outlook/Hotmail/Live).
 * `enabled: false` esconde o botão até o provedor estar configurado no Supabase.
 */
const ALL: { id: Provider; label: string; scopes?: string; enabled: boolean }[] = [
  { id: "discord", label: "Discord", scopes: "identify email connections guilds", enabled: true },
  { id: "google", label: "Google", enabled: true },
  // Microsoft: precisa de uma conta Azure (diretório) para registrar o app — pendente.
  { id: "azure", label: "Microsoft", scopes: "email openid profile", enabled: false },
];

export const PROVIDERS = ALL.filter((p) => p.enabled);
