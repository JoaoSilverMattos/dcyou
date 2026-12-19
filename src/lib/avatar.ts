import { safeMediaUrl } from "@/lib/theme";

const HOSTS = ["https://cdn.discordapp.com/", "https://lh3.googleusercontent.com/", "https://api.dicebear.com/"];

/** Avatar exibível: mídia nossa, foto do Discord/Google ou avatar gerado (DiceBear). */
export function safeAvatar(url: string | null | undefined): string | null {
  if (!url) return null;
  return safeMediaUrl(url) ?? (HOSTS.some((h) => url.startsWith(h)) && !/["'()\\\s]/.test(url) ? url : null);
}
