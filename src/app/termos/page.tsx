import Link from "next/link";

export const metadata = { title: "Termos" };

export default function Termos() {
  return (
    <main style={{ maxWidth: 680, margin: "0 auto", padding: "0 16px 80px" }}>
      <header className="topbar" style={{ padding: "22px 0" }}><Link href="/" className="wordmark">dc<b>you</b></Link></header>
      <h1 className="serif" style={{ fontSize: 52, fontWeight: 400, margin: "10px 0 20px" }}>Termos de uso</h1>
      <p className="muted">Versão inicial — 25/11/2026. Será revisada antes de qualquer recurso pago.</p>
      <p>Você é responsável pelo que publica. Não é permitido assédio, conteúdo ilegal, spam ou se passar por outra pessoa. Conteúdos e contas que violem estas regras podem ser removidos ou suspensos.</p>
      <p>Recursos de interesse entre perfis (matches) são exclusivos para maiores de 18 anos.</p>
      <p>Você mantém os direitos sobre o que publica e nos autoriza a exibi-lo conforme a visibilidade que escolher.</p>
    </main>
  );
}
