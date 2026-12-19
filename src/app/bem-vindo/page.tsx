import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RESERVED, USERNAME_RE, normalizeUsername } from "@/lib/username";

/**
 * Depois de criar a conta: aplica o @ escolhido na página inicial.
 * Só troca o @ de contas recém-criadas (até 10 min), para um link antigo não renomear ninguém.
 */
export default async function BemVindo({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const wanted = normalizeUsername((await searchParams).u ?? "");
  const fresh = Date.now() - new Date(user.created_at).getTime() < 10 * 60_000;

  if (fresh && USERNAME_RE.test(wanted) && !RESERVED.has(wanted)) {
    const { error } = await supabase.from("profiles").update({ username: wanted }).eq("id", user.id);
    if (!error) redirect(`/@${wanted}`);
    redirect(`/settings?aviso=${encodeURIComponent(`O @${wanted} foi pego enquanto você entrava. Escolha outro aqui.`)}`);
  }
  redirect("/me");
}
