"use client";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Curtida no perfil (anônima: o dono vê só o total).
 * Visitante sem login é levado ao login; o dono vê o número, sem botão.
 */
export function ProfileLike({ profileId, username, initialCount, initialLiked, viewerId, owner, notify, hidden = false }: {
  profileId: string; username: string; initialCount: number; initialLiked: boolean; viewerId: string | null; owner: boolean; notify: (m: string) => void; hidden?: boolean;
}) {
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);

  // número escondido pelo dono: visitante vê só "Curtir"/"Curtido"
  const label = hidden && !owner
    ? (liked ? "Curtido" : "Curtir")
    : `${count.toLocaleString("pt-BR")} ${count === 1 ? "curtida" : "curtidas"}`;
  const heart = (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" />
    </svg>
  );

  if (owner) return <span className="nv-plike is-owner" title="curtidas no seu perfil (anônimas)">{heart}{label}{hidden && <small className="nv-hidden-tag">oculto</small>}</span>;
  if (!viewerId) {
    return (
      <Link className="nv-plike" href={`/login?next=${encodeURIComponent(`/@${username}`)}`} title="Entre para curtir">
        {heart}{label}
      </Link>
    );
  }

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const prevCount = count;
    // otimista
    setLiked(!liked);
    setCount((c) => Math.max(0, c + (liked ? -1 : 1)));
    if (!liked) setPop((p) => p + 1);
    const { data, error } = await createClient().rpc("toggle_profile_like", { p_profile: profileId });
    setBusy(false);
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) {
      setLiked(liked);
      setCount(prevCount);
      notify("Não foi possível curtir agora.");
      return;
    }
    setLiked(row.liked);
    setCount(Number(row.total));
  };

  return (
    <button type="button" className={`nv-plike${liked ? " on" : ""}`} onClick={toggle} aria-pressed={liked} title={liked ? "Descurtir perfil" : "Curtir perfil"}>
      <span key={pop} className={pop ? "nv-plike-pop" : undefined}>{heart}</span>
      {label}
    </button>
  );
}
