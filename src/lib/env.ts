// Só variáveis PÚBLICAS aqui (NEXT_PUBLIC_*). Segredos ficam apenas no servidor/Vercel.
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
