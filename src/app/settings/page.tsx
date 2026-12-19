import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LinkedAccounts } from "./LinkedAccounts";
import { SignOutButton } from "@/components/SignOutButton";
import { GuildSettings } from "./GuildSettings";
import { ProfileForm } from "./ProfileForm";
import styles from "./settings.module.css";

export const metadata = { title: "Configurações" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/settings");
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, bio, is_public, visits_identifiable")
    .eq("id", user.id)
    .single();

  const { data: isOwner } = await supabase.rpc("is_site_owner");

  return (
    <main className={styles.page}>
      <header className="topbar">
        <Link href="/" className="wordmark">dc<b>you</b></Link>
        <Link href="/me" className="btn">Ver meu perfil</Link>
      </header>
      <div className={styles.cols}>
        <h1 className={styles.h1}>Configurações</h1>
        {aviso && <p className="notice">{aviso}</p>}

        <section className={styles.section}>
          <h2>Perfil</h2>
          {profile && <ProfileForm initial={profile} />}
        </section>

        <section className={styles.section}>
          <h2>Visitas e assinatura</h2>
          <p className="muted">Veja quem visitou seu perfil ou apoie o dcyou com um Pix.</p>
          <div className={styles.row}>
            <Link href="/visitantes" className="btn solid">Quem visitou meu perfil</Link>
            <Link href="/apoiar" className="btn">Apoiar o dcyou</Link>
            {isOwner && <Link href="/admin/pix" className="btn">Pedidos Pix (admin)</Link>}
          </div>
        </section>

        <section className={styles.section} id="servidores">
          <h2>Meus servidores do Discord</h2>
          <p className="muted">Escolha em quais servidores você quer aparecer. Quem visita o Explorar pode filtrar as pessoas e os posts por servidor.</p>
          <GuildSettings />
        </section>

        <section className={styles.section}>
          <h2>Contas vinculadas</h2>
          <p className="muted">Entre com qualquer uma delas. Para vincular, você confirma o login na conta nova.</p>
          <LinkedAccounts />
        </section>

        <section className={styles.section}>
          <h2>Sessões</h2>
          <div className={styles.row}>
            <SignOutButton className="btn" mode="trocar" />
            <SignOutButton className="btn" label="Sair deste dispositivo" />
            <SignOutButton className="btn" scope="global" label="Sair de todos os dispositivos" />
          </div>
        </section>
      </div>
    </main>
  );
}
