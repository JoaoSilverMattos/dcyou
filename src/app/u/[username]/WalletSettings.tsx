"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { guessKeyType, normalizePixKey, safeDonationLink, type PixKeyType } from "@/lib/pix";

const TYPES: [PixKeyType, string][] = [["aleatoria", "Chave aleatória"], ["email", "E-mail"], ["celular", "Celular"], ["cpf", "CPF"], ["cnpj", "CNPJ"]];

/** Carteira do perfil: chave Pix própria (ou link de doação). Salva em public.wallets. */
export function WalletSettings({ profileId, notify, onChange }: { profileId: string; notify: (m: string) => void; onChange: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<"pix" | "link">("pix");
  const [type, setType] = useState<PixKeyType>("aleatoria");
  const [key, setKey] = useState("");
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [amounts, setAmounts] = useState<string[]>(["5", "10", "20"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    createClient().from("wallets").select("*").eq("profile_id", profileId).maybeSingle().then(({ data }) => {
      if (data) {
        setEnabled(data.enabled);
        setMode(data.pix_key ? "pix" : "link");
        if (data.pix_key) { setType(guessKeyType(data.pix_key)); setKey(data.pix_key); }
        setLink(data.link ?? "");
        setName(data.holder_name ?? "");
        setMessage(data.message ?? "");
        if (Array.isArray(data.amounts) && data.amounts.length) setAmounts(data.amounts.map((c: number) => String(c / 100)));
      }
      setLoaded(true);
    });
  }, [profileId]);

  const save = async (nextEnabled = enabled) => {
    setError("");
    let pix_key = "";
    let safeLink = "";
    if (mode === "pix") {
      const r = normalizePixKey(type, key);
      if ("error" in r) return setError(r.error);
      pix_key = r.key;
    } else {
      safeLink = safeDonationLink(link) ?? "";
      if (!safeLink) return setError("Cole o link completo, começando com https://");
    }
    const cents = amounts.map((a) => Math.round(parseFloat(a.replace(",", ".")) * 100)).filter((c) => c > 0 && c <= 100000);
    if (!cents.length) return setError("Coloque pelo menos um valor sugerido.");
    setBusy(true);
    const { error } = await createClient().from("wallets").upsert({
      profile_id: profileId, enabled: nextEnabled, pix_key, link: safeLink,
      holder_name: name.trim().slice(0, 25), message: message.trim().slice(0, 140), amounts: cents.slice(0, 4),
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) return setError("Não foi possível salvar a carteira.");
    setEnabled(nextEnabled);
    if (mode === "pix") setKey(pix_key);
    notify(nextEnabled ? "Carteira ativa no seu perfil 💸" : "Carteira salva (desligada)");
    onChange();
  };

  if (!loaded) return <p className="nv-muted">carregando…</p>;

  return (
    <div className="nv-wallet-set">
      <p className="nv-muted" style={{ margin: "6px 0 0" }}>
        Quem visita seu perfil pode te mandar um Pix. O dinheiro vai <b>direto para você</b>, o dcyou não fica com nada.
      </p>
      <div className="nv-seg" role="tablist">
        <button role="tab" aria-selected={mode === "pix"} className={mode === "pix" ? "on" : ""} onClick={() => setMode("pix")}>Minha chave Pix</button>
        <button role="tab" aria-selected={mode === "link"} className={mode === "link" ? "on" : ""} onClick={() => setMode("link")}>Link de doação</button>
      </div>

      {mode === "pix" ? (
        <>
          <div className="nv-2">
            <label>Tipo
              <select className="nv-field" value={type} onChange={(e) => setType(e.target.value as PixKeyType)}>
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Chave<input className="nv-field" value={key} onChange={(e) => setKey(e.target.value)} placeholder={type === "aleatoria" ? "1a2b3c4d-…" : ""} spellCheck={false} autoComplete="off" /></label>
          </div>
          <p className="nv-wallet-tip">
            💡 A chave fica dentro do QR Code. Para não expor e-mail, celular ou CPF, use uma <b>chave aleatória</b> (você cria no app do banco).
            O banco de quem paga sempre mostra o nome do dono da conta.
          </p>
          <label>Nome no QR (opcional)<input className="nv-field" value={name} maxLength={25} onChange={(e) => setName(e.target.value)} placeholder="ex.: seu apelido" /></label>
        </>
      ) : (
        <>
          <label>Link (LivePix, Apoia.se…)<input className="nv-field" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://livepix.gg/seunome" spellCheck={false} /></label>
          <p className="nv-wallet-tip">💡 Nessas plataformas o pagamento cai no CNPJ delas e depois é repassado para você, com uma taxa. Assim o seu nome não aparece para quem paga.</p>
        </>
      )}

      <label>Mensagem (opcional)<input className="nv-field" value={message} maxLength={140} onChange={(e) => setMessage(e.target.value)} placeholder="ex.: me paga um café ☕" /></label>
      {mode === "pix" && (
        <label>Valores sugeridos (R$)
          <span className="nv-amounts">
            {amounts.map((a, i) => (
              <input key={i} className="nv-field" inputMode="decimal" value={a} onChange={(e) => setAmounts((x) => x.map((v, k) => (k === i ? e.target.value.replace(/[^\d.,]/g, "") : v)))} />
            ))}
          </span>
        </label>
      )}
      {error && <p className="nv-wallet-err">{error}</p>}
      <div className="nv-row">
        <button className="nv-btn solid" onClick={() => save(true)} disabled={busy}>{busy ? "Salvando…" : enabled ? "Salvar carteira" : "Ativar carteira"}</button>
        {enabled && <button className="nv-btn" onClick={() => save(false)} disabled={busy}>Desligar</button>}
      </div>
    </div>
  );
}
