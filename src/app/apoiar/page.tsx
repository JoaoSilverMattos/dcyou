import Link from "next/link";
import { Donate } from "./Donate";
import s from "../plans.module.css";

export const metadata = { title: "Apoiar o dcyou", description: "Ajude a manter o dcyou no ar com um Pix de qualquer valor." };

export default function Apoiar() {
  return (
    <main className={s.page}>
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}><Link href="/explore">Explorar</Link></nav>
      </header>
      <section className={s.wrap}>
        <h1 className={s.title}>Apoiar <em>o dcyou</em></h1>
        <p className={s.lede}>O dcyou é feito por uma pessoa só. Qualquer Pix ajuda a pagar servidor e domínio e a lançar coisa nova.</p>
        <Donate />
        <p className={s.fine}>Doação voluntária, sem contrapartida. O pagamento é processado pelo LivePix.</p>
      </section>
    </main>
  );
}
