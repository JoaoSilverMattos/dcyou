"use client";
import { useEffect, useState } from "react";
import type { UserIdentity } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { PROVIDERS } from "@/lib/providers";
import styles from "./settings.module.css";

export function LinkedAccounts() {
  const supabase = createClient();
  const [ids, setIds] = useState<UserIdentity[] | null>(null);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data, error } = await supabase.auth.getUserIdentities();
    if (error) setMsg(error.message); else setIds(data.identities);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function link(id: (typeof PROVIDERS)[number]["id"], scopes?: string) {
    // exige login na conta nova (prova de posse); o Supabase recusa se ela já pertence a outro usuário
    const { error } = await supabase.auth.linkIdentity({
      provider: id,
      options: { redirectTo: `${location.origin}/auth/callback?next=/settings`, scopes },
    });
    if (error) setMsg(error.message);
  }

  async function unlink(identity: UserIdentity) {
    if (!ids || ids.length < 2) return setMsg("Mantenha pelo menos uma forma de entrar.");
    if (!confirm("Desvincular esta conta?")) return;
    const { error } = await supabase.auth.unlinkIdentity(identity);
    if (error) setMsg(error.message); else load();
  }

  if (!ids) return <p className="muted">{msg || "carregando…"}</p>;

  return (
    <ul className={styles.accounts}>
      {PROVIDERS.map((p) => {
        const identity = ids.find((i) => i.provider === p.id);
        const label = identity?.identity_data?.email ?? identity?.identity_data?.full_name ?? identity?.identity_data?.name;
        return (
          <li key={p.id}>
            <div>
              <b>{p.label}</b>
              <span className="muted">{identity ? label ?? "vinculada" : "não vinculada"}</span>
            </div>
            {identity
              ? <button className="btn" onClick={() => unlink(identity)}>Desvincular</button>
              : <button className="btn solid" onClick={() => link(p.id, p.scopes)}>Vincular</button>}
          </li>
        );
      })}
      {msg && <li className="notice error">{msg}</li>}
    </ul>
  );
}
