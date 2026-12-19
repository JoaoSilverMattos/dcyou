"use client";
import { useState } from "react";
import { startAuthTransition } from "./AuthTransition";

/**
 * "Sair" (POST, à prova de links maliciosos) com a tela de carregamento.
 * `mode="trocar"` sai e já abre o login para entrar com outra conta.
 * `scope="global"` encerra a sessão em todos os dispositivos.
 */
export function SignOutButton({ className, label, mode = "sair", scope }: { className?: string; label?: string; mode?: "sair" | "trocar"; scope?: "global" }) {
  const [busy, setBusy] = useState(false);
  const params = new URLSearchParams();
  if (scope) params.set("scope", scope);
  if (mode === "trocar") params.set("next", "/login?trocar=1");
  const qs = params.toString();
  return (
    <form
      action={`/auth/signout${qs ? `?${qs}` : ""}`}
      method="post"
      onSubmit={() => { setBusy(true); startAuthTransition(mode === "trocar" ? "trocando" : "saindo"); }}
      style={{ display: "contents" }}
    >
      <button className={className} disabled={busy}>{label ?? (mode === "trocar" ? "Trocar de conta" : "Sair")}</button>
    </form>
  );
}
