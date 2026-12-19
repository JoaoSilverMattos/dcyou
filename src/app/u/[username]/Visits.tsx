"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Contador público de visitas (todo mundo vê, inclusive visitas fantasmas).
 * Registra a visita uma vez a cada 30 min por navegador; o dono não conta.
 */
export function Visits({ profileId, initial, owner, hidden = false }: { profileId: string; initial: number; owner: boolean; hidden?: boolean }) {
  const [count, setCount] = useState(initial);

  useEffect(() => {
    if (owner) return;
    const key = `dc-visit-${profileId}`;
    try {
      const last = Number(localStorage.getItem(key) ?? 0);
      if (Date.now() - last < 30 * 60e3) return;
      localStorage.setItem(key, String(Date.now()));
    } catch {}
    createClient().rpc("record_visit", { p_profile: profileId }).then(({ data }) => {
      if (typeof data === "number") setCount(data);
    });
  }, [profileId, owner]);

  // escondido pelo dono: visitante não vê; o dono vê com o aviso
  if (hidden && !owner) return null;
  return (
    <>
      <span aria-hidden>•</span>
      <span className="nv-visits" title={hidden ? "oculto para quem visita" : "visitas no perfil"}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
        {count.toLocaleString("pt-BR")} {count === 1 ? "visita" : "visitas"}{hidden && <small className="nv-hidden-tag">oculto</small>}
      </span>
      {owner && <Link href="/visitantes" className="nv-visits-who">quem visitou →</Link>}
    </>
  );
}
