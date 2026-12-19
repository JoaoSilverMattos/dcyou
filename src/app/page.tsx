import Link from "next/link";
import s from "./home.module.css";
import { createClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/env";
import { AuthPanel } from "@/components/AuthPanel";
import { SignOutButton } from "@/components/SignOutButton";

export default async function Home() {
  let me: { username: string; display_name: string; avatar_url: string | null } | null = null;
  if (isConfigured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from("profiles").select("username, display_name, avatar_url").eq("id", user.id).maybeSingle();
      me = data;
    }
  }

  return (
    <main className={s.page}>
      <div className={s.glow} aria-hidden />
      <header className={s.top}>
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <nav className={s.nav}>
          {me && <Link href="/feed">Feed</Link>}
          <Link href="/explore">Explorar</Link>
          {me && <SignOutButton className={s.navBtn} />}
        </nav>
      </header>

      <section className={s.center}>
        <h1 className={s.title}>Um lugar<br /><em>só seu.</em></h1>
        <p className={s.lede}>Seus jogos, livros, músicas e pensamentos em uma página que você monta do seu jeito.</p>

        {me ? (
          <div className={s.signed}>
            <Link href={`/@${me.username}`} className={s.me}>
              {me.avatar_url ? <img src={me.avatar_url} alt="" referrerPolicy="no-referrer" /> : <span>{(me.display_name || me.username)[0]}</span>}
              <div><b>{me.display_name || me.username}</b><small>dcyou.com.br/@{me.username}</small></div>
              <i aria-hidden>→</i>
            </Link>
            <div className={s.row}>
              <Link href="/settings" className={s.ghost}>Configurações</Link>
              <SignOutButton className={s.ghost} mode="trocar" label="Trocar conta" />
              <SignOutButton className={s.ghost} />
            </div>
          </div>
        ) : (
          <AuthPanel disabled={!isConfigured} />
        )}
      </section>

      <footer className={s.foot}>
        <Link href="/explore">explorar perfis</Link>
        <span aria-hidden>·</span>
        <Link href="/apoiar">apoiar ♡</Link>
        <span aria-hidden>·</span>
        <Link href="/termos">termos</Link>
        <span aria-hidden>·</span>
        <Link href="/privacidade">privacidade</Link>
      </footer>
    </main>
  );
}
