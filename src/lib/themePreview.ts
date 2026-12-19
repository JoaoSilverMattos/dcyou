/**
 * "Foto" leve de como o visual do perfil estava (para a miniatura de "como era antes").
 * Compartilhado: o servidor monta a partir do histórico; a tela desenha.
 */

export type ThemePreview = {
  bg: string; card: string; text: string; accent: string;
  font: string; // família da letra do nome
  name: string; avatar: string; cover: string; background: string;
};

const MODES: Record<string, { bg: string; card: string; text: string }> = {
  pergaminho: { bg: "#e9dfd2", card: "#f4ede4", text: "#2a221b" },
  abismo: { bg: "#0f0c0a", card: "#1a1511", text: "#ece2d3" },
  cinza: { bg: "#cfcac3", card: "#ece9e4", text: "#23262a" },
  sangue: { bg: "#0e0808", card: "#1c1112", text: "#f0e1de" },
  neon: { bg: "#07040f", card: "#100a1e", text: "#f4ecff" },
  minimal: { bg: "#fafafa", card: "#ffffff", text: "#111111" },
  editorial: { bg: "#f3efe6", card: "#faf7f0", text: "#1a1714" },
  blurple: { bg: "#1e1f22", card: "#2b2d31", text: "#f2f3f5" },
};
const FONTS: Record<string, string> = {
  gothic: "var(--f-gothic), serif", roman: "var(--f-cormorant), Georgia, serif", serif: "var(--f-cormorant), Georgia, serif",
  modern: "var(--f-sans), system-ui, sans-serif", script: "\"Pinyon Script\", cursive", mono: "\"JetBrains Mono\", monospace", pixel: "\"Silkscreen\", monospace",
};
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const url = (v: unknown) => (typeof v === "string" && /^https:\/\/[^"'()\s]+$/.test(v) ? v : "");

/** A partir do tema salvo (jsonb cru) e dos campos do perfil. */
export function previewFrom(themeRaw: unknown, profile: Record<string, unknown> | null): ThemePreview {
  const t = (themeRaw && typeof themeRaw === "object" ? themeRaw : {}) as Record<string, unknown>;
  const custom = (t.custom && typeof t.custom === "object" ? t.custom : {}) as Record<string, unknown>;
  const fonts = (t.fonts && typeof t.fonts === "object" ? t.fonts : {}) as Record<string, unknown>;
  const mode = MODES[String(t.mode)] ?? MODES.pergaminho;
  const on = custom.on === true;
  const g = typeof fonts.name === "string" && /^[A-Za-z0-9 ]{2,40}$/.test(fonts.name) ? `"${fonts.name}", ` : "";
  return {
    bg: on ? hex(custom.bg, mode.bg) : mode.bg,
    card: on ? hex(custom.card, mode.card) : mode.card,
    text: on ? hex(custom.text, mode.text) : mode.text,
    accent: hex(t.accent, "#b8863b"),
    font: g + (FONTS[String(t.nameFont)] ?? FONTS.gothic),
    name: String(profile?.display_name ?? "") || "perfil",
    avatar: url(profile?.avatar_url),
    cover: url(profile?.banner_url),
    background: url(t.background),
  };
}
