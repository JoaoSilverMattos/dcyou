"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { normalizeUsername, usernameError, usernameFromIdentity } from "@/lib/username";

type Check = { state: "idle" | "checking" | "ok" | "bad"; msg?: string };

/** Troca do @ dentro do Personalizar. O @ antigo continua levando ao perfil. */
export function UsernameField({ profileId, current, notify }: { profileId: string; current: string; notify: (m: string) => void }) {
  const [value, setValue] = useState(current);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const [discord, setDiscord] = useState<string | null>(null);
  const u = normalizeUsername(value);
  const changed = u !== current;

  // @ atual da conta do Discord (ou Google), para sugerir
  useEffect(() => {
    createClient().auth.getUserIdentities().then(({ data }) => {
      const ids = data?.identities ?? [];
      const id = ids.find((i) => i.provider === "discord") ?? ids[0];
      const name = usernameFromIdentity(id?.identity_data);
      if (name && name.length >= 3) setDiscord(name);
    });
  }, []);

  useEffect(() => {
    if (!changed) { setCheck({ state: "idle" }); return; }
    setCheck({ state: "checking" });
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/username?u=${encodeURIComponent(u)}`);
        const j = (await r.json()) as { available: boolean; reason: string };
        setCheck(j.available ? { state: "ok", msg: "disponível" } : { state: "bad", msg: j.reason });
      } catch { setCheck({ state: "idle" }); }
    }, 350);
    return () => clearTimeout(t);
  }, [u, changed]);

  const save = async () => {
    if (!changed || check.state !== "ok") return;
    setBusy(true);
    const { error } = await createClient().from("profiles").update({ username: u }).eq("id", profileId);
    setBusy(false);
    if (error) { setCheck({ state: "bad", msg: usernameError(error) }); return; }
    notify(`Agora você é @${u} ✦`);
    // o link antigo continua funcionando, mas a página passa a usar o novo
    location.replace(`/@${u}`);
  };

  return (
    <div className="nv-username">
      <label>Nome de usuário (@)
        <span className="nv-username-box">
          <i>dcyou.com.br/@</i>
          <input className="nv-field" value={value} maxLength={24} spellCheck={false} autoComplete="off"
            onChange={(e) => setValue(normalizeUsername(e.target.value))} />
        </span>
      </label>
      <p className={`nv-username-hint ${check.state}`} aria-live="polite">
        {check.state === "checking" ? "conferindo…" : check.msg ?? "pode trocar 1 vez por dia; o link antigo continua levando para você"}
      </p>
      <div className="nv-row" style={{ marginTop: 6 }}>
        {discord && discord !== current && discord !== u && (
          <button type="button" className="nv-btn" onClick={() => setValue(discord)}>Usar meu @ do Discord ({discord})</button>
        )}
        {changed && (
          <button type="button" className="nv-btn solid" onClick={save} disabled={busy || check.state !== "ok"}>
            {busy ? "Trocando…" : `Trocar para @${u}`}
          </button>
        )}
      </div>
    </div>
  );
}
