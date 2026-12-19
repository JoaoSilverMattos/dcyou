import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/env";
import { AuthPanel } from "@/components/AuthPanel";
import s from "../home.module.css";

export const metadata = { title: "Entrar" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string; trocar?: string }> }) {
  const { next, erro, trocar } = await searchParams;
  const switching = trocar === "1";
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  if (isConfigured) {
    const supabase = await createClient();
    if ((await supabase.auth.getUser()).data.user) redirect(safeNext ?? "/me");
  }

  return (
    <main className={s.page}>
      <div className={s.glow} aria-hidden />
      <header className={s.top}>
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}><Link href="/explore">Explorar</Link></nav>
      </header>
      <section className={s.center}>
        {switching ? (
          <>
            <h1 className={s.title} style={{ fontSize: "clamp(44px, 8vw, 72px)" }}>Trocar<br /><em>de conta.</em></h1>
            <p className={s.lede}>Você saiu da conta anterior. Escolha com qual conta quer entrar agora.</p>
          </>
        ) : (
          <>
            <h1 className={s.title} style={{ fontSize: "clamp(44px, 8vw, 72px)" }}>Bem-vindo<br /><em>de volta.</em></h1>
            <p className={s.lede}>Entre para curtir, comentar e cuidar do seu espaço.</p>
          </>
        )}
        {erro && <p className="notice error" style={{ marginTop: -16 }}>{erro}</p>}
        <AuthPanel initialMode="entrar" next={safeNext} disabled={!isConfigured} switching={switching} />
      </section>
      <footer className={s.foot}>
        <Link href="/termos">termos</Link><span aria-hidden>·</span><Link href="/privacidade">privacidade</Link>
      </footer>
    </main>
  );
}
