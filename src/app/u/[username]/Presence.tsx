"use client";
import { useEffect, useState } from "react";

/*
  Presença do Discord via Lanyard (https://github.com/Phineas/lanyard).
  Só funciona se a pessoa estiver no servidor do Lanyard — o Discord não libera
  presença para sites sem um bot em servidor em comum.
*/

type Activity = {
  type: number; name: string; details?: string; state?: string; application_id?: string;
  timestamps?: { start?: number };
  assets?: { large_image?: string; large_text?: string };
};
type Lanyard = {
  discord_status: "online" | "idle" | "dnd" | "offline";
  activities: Activity[];
  listening_to_spotify: boolean;
  spotify?: { song: string; artist: string; album_art_url?: string; track_id?: string };
};

const STATUS_LABEL = { online: "online", idle: "ausente", dnd: "não perturbe", offline: "offline" };

function assetUrl(a: Activity) {
  const img = a.assets?.large_image;
  if (!img) return null;
  if (img.startsWith("mp:")) return `https://media.discordapp.net/${img.slice(3)}`;
  if (a.application_id && /^\w+$/.test(img)) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${img}.png`;
  return null;
}

function elapsed(start?: number) {
  if (!start) return "";
  const m = Math.floor((Date.now() - start) / 60000);
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h ${m % 60} min`;
}

export function Presence({ discordId, owner }: { discordId: string; owner: boolean }) {
  const [data, setData] = useState<Lanyard | null>(null);
  const [missing, setMissing] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!/^\d{15,22}$/.test(discordId)) return;
    let stop = false;
    const load = async () => {
      try {
        const r = await fetch(`https://api.lanyard.rest/v1/users/${discordId}`);
        const j = await r.json();
        if (stop) return;
        if (j.success) { setData(j.data); setMissing(false); } else setMissing(true);
      } catch { /* sem rede: tenta de novo depois */ }
    };
    load();
    const a = setInterval(load, 30_000);
    const b = setInterval(() => tick((x) => x + 1), 60_000);
    return () => { stop = true; clearInterval(a); clearInterval(b); };
  }, [discordId]);

  if (missing) {
    return owner ? (
      <p className="nv-presence-hint">
        Para mostrar o que você está jogando, entre no servidor do Lanyard no Discord:{" "}
        <a href="https://discord.gg/lanyard" target="_blank" rel="noopener noreferrer">discord.gg/lanyard</a>. Só aparece para os outros depois disso.
      </p>
    ) : null;
  }
  if (!data) return null;

  const game = data.activities.find((a) => a.type === 0);
  const img = game ? assetUrl(game) : null;

  return (
    <div className="nv-presence">
      <span className={`nv-dot ${data.discord_status}`} title={STATUS_LABEL[data.discord_status]} />
      {game ? (
        <div className="nv-activity">
          {img && <img src={img} alt="" referrerPolicy="no-referrer" />}
          <div>
            <small>jogando agora</small>
            <b>{game.name}</b>
            <span>{[game.details, game.state, elapsed(game.timestamps?.start)].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
      ) : data.listening_to_spotify && data.spotify ? (
        <div className="nv-activity">
          {data.spotify.album_art_url && <img src={data.spotify.album_art_url} alt="" />}
          <div><small>ouvindo no Spotify</small><b>{data.spotify.song}</b><span>{data.spotify.artist}</span></div>
        </div>
      ) : (
        <span className="nv-muted">{STATUS_LABEL[data.discord_status]} no Discord</span>
      )}
    </div>
  );
}
