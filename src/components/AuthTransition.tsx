"use client";
import { useEffect, useState } from "react";

/**
 * Tela de carregamento ao entrar, sair, criar ou trocar de conta.
 * Aparece na hora do clique e continua na página de chegada (o OAuth e o
 * POST de saída navegam para fora), por isso o tipo fica no sessionStorage.
 */
export type AuthKind = "entrando" | "criando" | "saindo" | "trocando";

const KEY = "dc-auth-transition";
const EVENT = "dc-auth-transition";

const TEXT: Record<AuthKind, { going: string; sub: string; arrived: string }> = {
  entrando: { going: "Entrando na sua conta", sub: "abrindo o login com segurança", arrived: "Bem-vindo de volta" },
  criando: { going: "Criando sua conta", sub: "reservando o seu @", arrived: "Tudo pronto" },
  saindo: { going: "Saindo da conta", sub: "encerrando a sessão neste dispositivo", arrived: "Você saiu. Até logo ☾" },
  trocando: { going: "Trocando de conta", sub: "saindo da conta atual", arrived: "Agora entre com a outra conta" },
};

export function startAuthTransition(kind: AuthKind) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ kind, t: Date.now() })); } catch {}
  window.dispatchEvent(new CustomEvent<AuthKind>(EVENT, { detail: kind }));
}

export function cancelAuthTransition() {
  try { sessionStorage.removeItem(KEY); } catch {}
  window.dispatchEvent(new CustomEvent<null>(EVENT, { detail: null }));
}

type State = { kind: AuthKind; phase: "going" | "arrived" | "leaving" } | null;

export function AuthTransition() {
  const [state, setState] = useState<State>(null);

  useEffect(() => {
    // chegada: terminou o login / a saída / a troca
    let pending: { kind: AuthKind; t: number } | null = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      sessionStorage.removeItem(KEY);
    } catch {}
    const timers: ReturnType<typeof setTimeout>[] = [];
    const failed = new URLSearchParams(location.search).has("erro");
    if (pending && pending.kind in TEXT && Date.now() - pending.t < 5 * 60e3 && !failed) {
      setState({ kind: pending.kind, phase: "arrived" });
      timers.push(setTimeout(() => setState((s) => (s ? { ...s, phase: "leaving" } : s)), 900));
      timers.push(setTimeout(() => setState(null), 1350));
    }

    const onStart = (e: Event) => {
      timers.forEach(clearTimeout);
      const kind = (e as CustomEvent<AuthKind | null>).detail;
      setState(kind ? { kind, phase: "going" } : null);
    };
    // voltar pelo histórico (bfcache) não pode deixar a tela presa
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setState(null); };
    window.addEventListener(EVENT, onStart);
    window.addEventListener("pageshow", onShow);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener(EVENT, onStart);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  if (!state) return null;
  const t = TEXT[state.kind];
  const going = state.phase === "going";
  return (
    <div className={`auth-tx${state.phase === "leaving" ? " out" : ""}${going ? "" : " done"}`} role="status" aria-live="assertive">
      <div className="auth-tx-bar" aria-hidden />
      <div className="auth-tx-box">
        <div className="auth-tx-mark" aria-hidden>
          <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" /></svg>
          {going ? <span className="wordmark">dc<b>y</b></span> : <span className="auth-tx-check">✓</span>}
        </div>
        <p className="auth-tx-title serif">{going ? t.going : t.arrived}{going && <i className="auth-tx-dots" aria-hidden><b>.</b><b>.</b><b>.</b></i>}</p>
        {going && <p className="auth-tx-sub">{t.sub}</p>}
      </div>
    </div>
  );
}
