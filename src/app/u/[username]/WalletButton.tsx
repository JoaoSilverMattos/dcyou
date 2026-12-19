"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PixQr } from "@/components/PixQr";
import { brl, pixCodeFor, safeDonationLink } from "@/lib/pix";

export type WalletData = { pix_key: string; link: string; holder_name: string; message: string; amounts: number[] };

/** Botão "Carteira": abre o QR Code Pix da pessoa (ou o link de doação dela). */
export function WalletButton({ wallet, name }: { wallet: WalletData; name: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [cents, setCents] = useState<number | null>(wallet.amounts[0] ?? null);
  const link = wallet.link ? safeDonationLink(wallet.link) : null;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  if (!wallet.pix_key && link) {
    return (
      <a className="nv-wallet-btn" href={link} target="_blank" rel="noopener noreferrer nofollow">
        <span aria-hidden>💸</span> Carteira
      </a>
    );
  }
  if (!wallet.pix_key) return null;

  return (
    <>
      <button ref={btn} type="button" className="nv-wallet-btn" onClick={() => setOpen(true)}>
        <span aria-hidden>💸</span> Carteira
      </button>
      {open && createPortal(
        <div className="nv-modal" role="dialog" aria-modal="true" aria-label={`Carteira de ${name}`} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="nv-surface nv-wallet-box">
            <button className="nv-modal-x" onClick={() => setOpen(false)} aria-label="Fechar">✕</button>
            <h3>Mandar um Pix para {name}</h3>
            {wallet.message && <p className="nv-wallet-msg">“{wallet.message}”</p>}
            <div className="nv-wallet-amounts" role="radiogroup" aria-label="Valor">
              {wallet.amounts.map((a) => (
                <button key={a} role="radio" aria-checked={cents === a} className={cents === a ? "on" : ""} onClick={() => setCents(a)}>{brl(a)}</button>
              ))}
              <button role="radio" aria-checked={cents === null} className={cents === null ? "on" : ""} onClick={() => setCents(null)}>Outro</button>
            </div>
            <PixQr code={pixCodeFor({ key: wallet.pix_key, name: wallet.holder_name || name, cents: cents ?? undefined, description: "dcyou" })} size={200} />
            <p className="nv-wallet-note">
              {cents === null ? "Você digita o valor no app do banco. " : "Escaneie no app do banco ou copie o código. "}
              O dinheiro vai direto para a conta de {name}; o dcyou não intermedia nem guarda nada.
              Confira o nome que o seu banco mostra antes de confirmar.
            </p>
          </div>
        </div>,
        // raiz do perfil (.nv): fora do cartão, mas com as cores do tema
        btn.current?.closest(".nv") ?? document.body,
      )}
    </>
  );
}
