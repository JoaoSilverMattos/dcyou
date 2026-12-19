"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PROVIDERS } from "@/lib/providers";
import { normalizeUsername } from "@/lib/username";
import { cancelAuthTransition, startAuthTransition } from "./AuthTransition";
import s from "./auth.module.css";

type Mode = "criar" | "entrar";
type Check = { state: "idle" | "checking" | "ok" | "bad"; msg?: string };

/** `switching`: veio de "Trocar de conta" — pede ao provedor para escolher a conta de novo. */
export function AuthPanel({ initialMode = "criar", next, disabled, switching }: { initialMode?: Mode; next?: string; disabled?: boolean; switching?: boolean }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "criar") return;
    const u = normalizeUsername(name);
    if (!u) { setCheck({ state: "idle" }); return; }
    setCheck({ state: "checking" });
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/username?u=${encodeURIComponent(u)}`);
        const j = (await r.json()) as { available: boolean; reason: string };
        setCheck(j.available ? { state: "ok", msg: "disponível" } : { state: "bad", msg: j.reason });
      } catch {
        setCheck({ state: "idle" });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [name, mode]);

  const go = async (provider: (typeof PROVIDERS)[number]) => {
    setBusy(provider.id);
    setError("");
    startAuthTransition(mode === "criar" ? "criando" : "entrando");
    const after = mode === "criar" ? `/bem-vindo?u=${encodeURIComponent(normalizeUsername(name))}` : next ?? "/me";
    // ao trocar de conta, força a tela de escolha (Google) / de autorização (Discord)
    const queryParams: Record<string, string> | undefined = switching
      ? provider.id === "google" ? { prompt: "select_account" } : provider.id === "discord" ? { prompt: "consent" } : undefined
      : undefined;
    const { error } = await createClient().auth.signInWithOAuth({
      provider: provider.id,
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(after)}`, scopes: provider.scopes, queryParams },
    });
    if (error) { cancelAuthTransition(); setBusy(null); setError("Não foi possível abrir o login. Tente de novo."); }
  };

  const canCreate = mode === "entrar" || check.state === "ok";

  return (
    <div className={s.panel}>
      <div className={s.switch} role="tablist">
        <button role="tab" aria-selected={mode === "criar"} className={mode === "criar" ? s.on : ""} onClick={() => setMode("criar")}>Criar conta</button>
        <button role="tab" aria-selected={mode === "entrar"} className={mode === "entrar" ? s.on : ""} onClick={() => setMode("entrar")}>Entrar</button>
      </div>

      {mode === "criar" && (
        <>
          <label className={`${s.claim} ${check.state === "ok" ? s.good : check.state === "bad" ? s.badBox : ""}`}>
            <span>dcyou.com.br/@</span>
            <input
              value={name}
              onChange={(e) => setName(normalizeUsername(e.target.value))}
              placeholder="seunome"
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
              aria-label="Escolha seu @"
            />
          </label>
          <p className={`${s.hint} ${check.state === "bad" ? s.err : check.state === "ok" ? s.ok : ""}`} aria-live="polite">
            {check.state === "checking" ? "conferindo…" : check.msg ?? "escolha o endereço do seu perfil"}
          </p>
        </>
      )}

      <div className={s.buttons}>
        {PROVIDERS.map((p) => (
          <button key={p.id} className={s.provider} disabled={disabled || !!busy || !canCreate} onClick={() => go(p)}>
            <span className={s.logo} data-p={p.id} aria-hidden />
            {busy === p.id ? "Abrindo…" : `${mode === "criar" ? "Criar com" : "Entrar com"} ${p.label}`}
          </button>
        ))}
      </div>
      {error && <p className={`${s.hint} ${s.err}`}>{error}</p>}
      <p className={s.legal}>
        {mode === "criar" ? "Ao criar a conta" : "Ao entrar"} você concorda com os <a href="/termos">termos</a> e a <a href="/privacidade">privacidade</a>.
      </p>
    </div>
  );
}
