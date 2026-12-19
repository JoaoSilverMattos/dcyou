"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import s from "../plans.module.css";

export type Visitor = { username: string; display_name: string; avatar_url: string | null; discord_id: string | null; visited_at: string; visits: number };

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60e3));
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

// tira acentos e o @ para comparar "joão" com "joao"
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^@/, "").trim();

/** Lista de quem visitou, com busca por @, nome ou ID do Discord. */
export function VisitorList({ visitors }: { visitors: Visitor[] }) {
  const [q, setQ] = useState("");
  const query = norm(q);
  const list = useMemo(() => {
    if (!query) return visitors;
    return visitors.filter((v) =>
      norm(v.username).includes(query) ||
      norm(v.display_name ?? "").includes(query) ||
      (/^\d+$/.test(query) && (v.discord_id ?? "").includes(query)));
  }, [visitors, query]);

  return (
    <>
      <div className={s.vsearch}>
        <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="buscar por @, nome ou ID do Discord" aria-label="Buscar visitantes" spellCheck={false} autoComplete="off" />
        {q && <button onClick={() => setQ("")} aria-label="Limpar busca">×</button>}
      </div>
      {q && <p className={s.vcount}>{list.length} de {visitors.length} {visitors.length === 1 ? "visitante" : "visitantes"}</p>}
      {list.length === 0 ? (
        <p className={s.ghost}>Ninguém com “{q}” visitou seu perfil.</p>
      ) : (
        <ul className={s.list}>
          {list.map((v) => {
            const idHit = /^\d+$/.test(query) && v.discord_id?.includes(query);
            return (
              <li key={v.username}>
                <Link href={`/@${v.username}`}>
                  {v.avatar_url ? <img src={v.avatar_url} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <span className={s.ph}>{(v.display_name || v.username)[0]}</span>}
                  <div>
                    <b>{v.display_name || v.username}</b>
                    <small>@{v.username}{v.visits > 1 ? ` · ${v.visits} visitas` : ""}{idHit ? ` · Discord ${v.discord_id}` : ""}</small>
                  </div>
                  <i>{ago(v.visited_at)}</i>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
