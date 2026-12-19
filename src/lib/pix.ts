/**
 * Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central).
 * O nome que aparece no comprovante é o nome legal do dono da chave — o campo
 * "nome" do código é só informativo.
 */
/** Doações e pagamento manual da assinatura: LivePix (recebe no CNPJ deles, o nome do dono não aparece). */
export const LIVEPIX_URL = "https://livepix.gg/nevervail";
const MERCHANT = "dcyou";
const CITY = "BRASIL";

export const VISITORS_PRICE_CENTS = 499;

const f = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

function crc16(s: string) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(s)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Texto ASCII em maiúsculas, sem acento (o BR Code só aceita isso no nome/cidade). */
const ascii = (s: string, max: number) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 .\-]/g, "").trim().slice(0, max).toUpperCase();

/** Código Pix para QUALQUER chave (carteiras dos perfis). */
export function pixCodeFor({ key, name, cents, txid = "***", description }: {
  key: string; name?: string; cents?: number; txid?: string; description?: string;
}) {
  const desc = description ? ascii(description, 40) : "";
  const account = f("00", "br.gov.bcb.pix") + f("01", key) + (desc ? f("02", desc) : "");
  const payload =
    f("00", "01") +
    f("26", account) +
    f("52", "0000") +
    f("53", "986") +
    (cents ? f("54", (cents / 100).toFixed(2)) : "") +
    f("58", "BR") +
    f("59", ascii(name || "", 25) || MERCHANT.toUpperCase()) +
    f("60", CITY) +
    f("62", f("05", txid)) +
    "6304";
  return payload + crc16(payload);
}

export type PixKeyType = "aleatoria" | "email" | "celular" | "cpf" | "cnpj";

function cpfOk(d: string) {
  if (/^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
function cnpjOk(d: string) {
  if (/^(\d)\1{13}$/.test(d)) return false;
  const calc = (n: number) => { const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = w.reduce((a, x, i) => a + x * +d[i], 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +d[12] && calc(13) === +d[13];
}

/** Normaliza e confere a chave. Devolve a chave no formato do Pix ou um erro. */
export function normalizePixKey(type: PixKeyType, raw: string): { key: string } | { error: string } {
  const v = raw.trim();
  switch (type) {
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 77 ? { key: v.toLowerCase() } : { error: "E-mail inválido." };
    case "celular": {
      let d = v.replace(/\D/g, "");
      if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
      return /^\d{10,11}$/.test(d) ? { key: `+55${d}` } : { error: "Celular com DDD, ex.: 11 91234-5678." };
    }
    case "cpf": {
      const d = v.replace(/\D/g, "");
      return d.length === 11 && cpfOk(d) ? { key: d } : { error: "CPF inválido." };
    }
    case "cnpj": {
      const d = v.replace(/\D/g, "");
      return d.length === 14 && cnpjOk(d) ? { key: d } : { error: "CNPJ inválido." };
    }
    default:
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? { key: v.toLowerCase() } : { error: "Chave aleatória tem o formato 1a2b3c4d-…" };
  }
}

/** Adivinha o tipo de uma chave já salva (para mostrar no formulário). */
export function guessKeyType(key: string): PixKeyType {
  if (key.includes("@")) return "email";
  if (key.startsWith("+55")) return "celular";
  if (/^\d{11}$/.test(key)) return "cpf";
  if (/^\d{14}$/.test(key)) return "cnpj";
  return "aleatoria";
}

/** Links de doação aceitos na carteira (plataformas que recebem no CNPJ delas). */
export function safeDonationLink(u: string): string | null {
  try {
    const url = new URL(u.trim());
    return url.protocol === "https:" && url.hostname.includes(".") && u.length <= 300 ? url.toString() : null;
  } catch { return null; }
}

export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
