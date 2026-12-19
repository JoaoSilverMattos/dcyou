import Link from "next/link";

export const metadata = { title: "Privacidade" };

export default function Privacidade() {
  return (
    <main style={{ maxWidth: 680, margin: "0 auto", padding: "0 16px 80px" }}>
      <header className="topbar" style={{ padding: "22px 0" }}><Link href="/" className="wordmark">dc<b>you</b></Link></header>
      <h1 className="serif" style={{ fontSize: 52, fontWeight: 400, margin: "10px 0 20px" }}>Privacidade</h1>
      <p className="muted">Atualizada em 25/11/2026.</p>
      <h2 className="serif" style={{ fontWeight: 400 }}>O que coletamos</h2>
      <p>Do login (Discord, Google ou Microsoft): identificador da conta, nome, e-mail e avatar. Do uso: o que você publica e configura no seu perfil.</p>
      <h2 className="serif" style={{ fontWeight: 400 }}>Anonimato</h2>
      <p>Curtidas e comentários ficam ligados à sua conta só para você poder gerenciá-los e para prevenção de abuso. O dono do post nunca recebe quem curtiu ou comentou. Acesso interno a essa ligação só acontece em investigação de abuso, com justificativa registrada.</p>
      <h2 className="serif" style={{ fontWeight: 400 }}>Visitas</h2>
      <p>Quando você abre um perfil, a visita entra no contador público daquele perfil. Se você estiver logado e com “Aparecer identificado” ligado, o dono do perfil pode ver que você visitou (e quando) se tiver a assinatura “Quem visitou”. No modo fantasma, ou sem login, a visita é gravada sem nenhum identificador seu e só conta no número.</p>
      <h2 className="serif" style={{ fontWeight: 400 }}>Pagamentos</h2>
      <p>Assinaturas e doações são pagas por Pix. Guardamos o pedido (valor, data, código e a sua conta) para liberar o recurso; os dados bancários ficam só no seu banco.</p>
      <h2 className="serif" style={{ fontWeight: 400 }}>Seus direitos (LGPD)</h2>
      <p>Você pode ver, corrigir e apagar seus dados e desvincular contas a qualquer momento em Configurações. Não vendemos dados nem usamos IP ou localização para identificar visitantes.</p>
    </main>
  );
}
