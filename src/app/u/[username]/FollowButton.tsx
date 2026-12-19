"use client";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const fmt = (n: number) => n.toLocaleString("pt-BR");

/** Seguir/seguindo + contadores. O dono vê só os números (e o link do feed). */
export function FollowButton({ profileId, username, followers: f0, following, initialFollowing, viewerId, owner, notify, hidden = false }: {
  profileId: string; username: string; followers: number; following: number; initialFollowing: boolean;
  viewerId: string | null; owner: boolean; notify: (m: string) => void; hidden?: boolean;
}) {
  const [followers, setFollowers] = useState(f0);
  const [isFollowing, setIsFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  // o dono escondeu os números: visitante não vê; o dono vê com o aviso
  const counts = hidden && !owner ? null : (
    <span className="nv-follow-counts">
      <b>{fmt(followers)}</b> {followers === 1 ? "seguidor" : "seguidores"} · <b>{fmt(following)}</b> seguindo
      {hidden && <small className="nv-hidden-tag">oculto</small>}
    </span>
  );

  if (owner) return <div className="nv-follow">{counts}<Link href="/feed" className="nv-follow-feed">ver meu feed →</Link></div>;

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const prev = { followers, isFollowing };
    setIsFollowing(!isFollowing);
    setFollowers((n) => Math.max(0, n + (isFollowing ? -1 : 1)));
    const { data, error } = await createClient().rpc("toggle_follow", { p_profile: profileId });
    setBusy(false);
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) {
      setIsFollowing(prev.isFollowing);
      setFollowers(prev.followers);
      return notify("Não foi possível seguir agora.");
    }
    setIsFollowing(row.following);
    setFollowers(Number(row.followers));
    if (row.following) notify(`Seguindo @${username} ✦ os posts aparecem no seu feed`);
  };

  return (
    <div className="nv-follow">
      {viewerId ? (
        <button type="button" className={`nv-btn${isFollowing ? "" : " solid"} nv-follow-btn`} onClick={toggle} disabled={busy} aria-pressed={isFollowing}>
          {isFollowing ? "Seguindo ✓" : "Seguir"}
        </button>
      ) : (
        <Link className="nv-btn solid nv-follow-btn" href={`/login?next=${encodeURIComponent(`/@${username}`)}`}>Seguir</Link>
      )}
      {counts}
    </div>
  );
}
