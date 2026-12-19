"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import s from "./pix.module.css";

/** QR Code + botão de copiar (código Pix ou link). */
export function PixQr({ code, size = 220, copyLabel = "Copiar código Pix", copiedLabel = "Código copiado ✓", showCopy = true }: {
  code: string; size?: number; copyLabel?: string; copiedLabel?: string; showCopy?: boolean;
}) {
  const [svg, setSvg] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toString(code, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#15130f", light: "#ffffff" } })
      .then(setSvg)
      .catch(() => setSvg(""));
  }, [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const t = document.createElement("textarea");
      t.value = code;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className={s.qrBox}>
      <div className={s.qr} style={{ width: size, height: size }} role="img" aria-label="QR Code" dangerouslySetInnerHTML={{ __html: svg }} />
      {showCopy && <button type="button" className={`btn solid ${s.copy}`} onClick={copy}>{copied ? copiedLabel : copyLabel}</button>}
    </div>
  );
}
