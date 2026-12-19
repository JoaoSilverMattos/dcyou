"use client";
import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Cliente do Supabase para componentes do navegador (só chave pública). */
export function createClient() {
  return createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
}
