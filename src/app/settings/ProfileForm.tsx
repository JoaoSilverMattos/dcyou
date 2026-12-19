"use client";
import { useActionState } from "react";
import { saveProfile, type SaveState } from "./actions";
import styles from "./settings.module.css";

type Props = { initial: { username: string; display_name: string; bio: string; is_public: boolean; visits_identifiable: boolean } };

export function ProfileForm({ initial }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveProfile, {});
  return (
    <form action={action} className={styles.form}>
      <label>Nome de usuário
        <span className={styles.prefix}><i>dcyou.com.br/@</i><input name="username" defaultValue={initial.username} required /></span>
      </label>
      <label>Nome de exibição<input name="display_name" defaultValue={initial.display_name} maxLength={40} /></label>
      <label>Bio<textarea name="bio" defaultValue={initial.bio} maxLength={300} rows={3} /></label>
      <label className={styles.check}><input type="checkbox" name="is_public" defaultChecked={initial.is_public} /> Perfil público</label>
      <label className={styles.check}><input type="checkbox" name="visits_identifiable" defaultChecked={initial.visits_identifiable} /> Aparecer identificado quando eu visitar perfis <small className="muted">(desligado = modo fantasma: sua visita entra só na contagem pública, sem mostrar quem você é)</small></label>
      <div className={styles.row}>
        <button className="btn solid" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        {state.ok && <span className="muted">salvo ✓</span>}
        {state.error && <span className={styles.err}>{state.error}</span>}
      </div>
    </form>
  );
}
