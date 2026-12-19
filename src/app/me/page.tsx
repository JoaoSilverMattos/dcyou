import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Atalho: leva ao próprio perfil público. */
export default async function Me() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me");
  const { data } = await supabase.from("profiles").select("username").eq("id", user.id).single();
  redirect(data ? `/@${data.username}` : "/settings");
}
