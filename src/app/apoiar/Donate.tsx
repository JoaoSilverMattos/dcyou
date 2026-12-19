"use client";
import { PixQr } from "@/components/PixQr";
import { LIVEPIX_URL } from "@/lib/pix";
import s from "../plans.module.css";

/** Doação pelo LivePix: QR (abre a página no celular) + botão para abrir aqui. */
export function Donate() {
  return (
    <div className={s.card}>
      <PixQr code={LIVEPIX_URL} copyLabel="Copiar link" copiedLabel="Link copiado ✓" showCopy={false} />
      <a className="btn solid" href={LIVEPIX_URL} target="_blank" rel="noopener noreferrer" style={{ width: "min(280px, 100%)" }}>
        Doar pelo LivePix →
      </a>
      <p className={s.key}>
        Aponte a câmera do celular para o QR ou toque no botão. Lá você escolhe o valor e paga com Pix.
      </p>
    </div>
  );
}
