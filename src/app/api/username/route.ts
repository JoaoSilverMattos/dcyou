import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { RESERVED, USERNAME_RE, normalizeUsername } from "@/lib/username";

/** GET /api/username?u=nome — o @ está livre? */
export async function GET(request: Request) {
  const u = normalizeUsername(new URL(request.url).searchParams.get("u") ?? "");
  if (!USERNAME_RE.test(u)) return NextResponse.json({ username: u, available: false, reason: "3 a 24 caracteres: letras, números, _ ou ." });
  if (RESERVED.has(u)) return NextResponse.json({ username: u, available: false, reason: "Esse nome é reservado." });
  const supabase = await createClient();
  const { data } = await supabase.rpc("username_taken", { p_username: u });
  return NextResponse.json({ username: u, available: data === false, reason: data === false ? "" : "Já tem alguém com esse @." });
}
