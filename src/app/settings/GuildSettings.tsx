"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PROVIDERS } from "@/lib/providers";
import styles from "./settings.module.css";

type Row = { guild_id: string; visible: boolean; guild: { name: string; icon: string | null } | null };

export const guildIcon = (id: string, icon: string | null) =>
  icon ? `https://cdn.discordapp.com/icons/${id}/${icon}.png?size=64` : null;

/** Quais servidores do Discord aparecem no meu perfil e no filtro do Explorar. Tudo começa oculto. */
export function GuildSettings() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setRows([]);
    const { data } = await supabase.from("profile_guilds").select("guild_id, visible, guild:discord_guilds(name, icon)").eq("profile_id", user.id);
    setRows(((data ?? []) as unknown as Row[]).sort((a, b) => (a.guild?.name ?? "").localeCompare(b.guild?.name ?? "")));
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async (r: Row, visible: boolean) => {
    setRows((rs) => rs!.map((x) => (x.guild_id === r.guild_id ? { ...x, visible } : x)));
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await supabase.from("profile_guilds").update({ visible }).eq("profile_id", user.id).eq("guild_id", r.guild_id);
  };
  const all = async (visible: boolean) => {
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await supabase.from("profile_guilds").update({ visible }).eq("profile_id", user.id);
    await load();
    setBusy(false);
  };
  const resync = async () => {
    const discord = PROVIDERS.find((p) => p.id === "discord");
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: `${location.origin}/auth/callback?next=/settings`, scopes: discord?.scopes },
    });
  };

  if (!rows) return <p className="muted">carregando…</p>;
  const shown = rows.filter((r) => r.visible).length;

  return (
    <div className={styles.guilds}>
      {rows.length === 0 ? (
        <p className="muted">Nenhum servidor ainda. Clique abaixo e entre com o Discord para buscar os seus servidores.</p>
      ) : (
        <>
          <p className="muted">{shown} de {rows.length} servidores aparecem no seu perfil e no filtro do Explorar. Os outros ficam só com você.</p>
          <div className={styles.row}>
            <button className="btn" onClick={() => all(true)} disabled={busy}>Mostrar todos</button>
            <button className="btn" onClick={() => all(false)} disabled={busy}>Ocultar todos</button>
          </div>
          <ul className={styles.guildList}>
            {rows.map((r) => {
              const icon = guildIcon(r.guild_id, r.guild?.icon ?? null);
              return (
                <li key={r.guild_id}>
                  {icon ? <img src={icon} alt="" loading="lazy" /> : <span className={styles.gph}>{(r.guild?.name ?? "?")[0]}</span>}
                  <b>{r.guild?.name ?? r.guild_id}</b>
                  <label className={styles.switch}>
                    <input type="checkbox" checked={r.visible} onChange={(e) => toggle(r, e.target.checked)} />
                    <span>{r.visible ? "visível" : "oculto"}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <button className="btn" onClick={resync}>Atualizar meus servidores do Discord</button>
    </div>
  );
}
