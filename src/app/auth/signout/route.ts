import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** POST encerra a sessão. ?scope=global desconecta todos os dispositivos; ?next=/caminho volta para lá. */
export async function POST(request: Request) {
  const { origin, searchParams } = new URL(request.url);
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: searchParams.get("scope") === "global" ? "global" : "local" });
  const next = searchParams.get("next");
  // só caminhos internos (evita open redirect)
  const to = next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";
  return NextResponse.redirect(`${origin}${to}`, { status: 303 });
}
