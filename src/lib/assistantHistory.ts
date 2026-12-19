import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readTheme, type Theme } from "@/lib/theme";
import type { UndoOp } from "@/lib/shelfTools";
import { previewFrom, type ThemePreview } from "@/lib/themePreview";

/**
 * Histórico do assistente: antes de cada pedido guarda como o perfil estava
 * (tema/CSS + nome, bio, foto, capa) e como desfazer o que mudou na estante.
 * "Voltar para antes disto" desfaz esse pedido e todos os que vieram depois.
 */

const PROFILE_COLS = "display_name, bio, avatar_url, banner_url";
type Snapshot = { theme: unknown; profile: Record<string, unknown> | null };

export async function snapshot(db: SupabaseClient, userId: string): Promise<Snapshot> {
  const [{ data: layout }, { data: profile }] = await Promise.all([
    db.from("profile_layouts").select("theme").eq("profile_id", userId).maybeSingle(),
    db.from("profiles").select(PROFILE_COLS).eq("id", userId).single(),
  ]);
  return { theme: layout?.theme ?? {}, profile: profile ?? null };
}

/** Grava o ponto do histórico; devolve o id (para o botão "desfazer" no chat). */
export async function record(db: SupabaseClient, userId: string, request: string, summary: string, before: Snapshot, undo: UndoOp[], appearance: boolean): Promise<number | null> {
  const { data, error } = await db.from("assistant_history").insert({
    profile_id: userId,
    request: request.slice(0, 500),
    summary: summary.slice(0, 1000),
    before: { ...before, _aparencia: appearance },
    undo,
  }).select("id").single();
  if (error) { console.error("assistant history", error.message); return null; }
  return data.id as number;
}

/** Como o perfil estava antes (miniatura) — só quando o pedido mexeu na aparência. */
export function beforePreview(before: unknown): ThemePreview | null {
  const b = (before && typeof before === "object" ? before : {}) as { theme?: unknown; profile?: Record<string, unknown> | null; _aparencia?: boolean };
  return b._aparencia ? previewFrom(b.theme, b.profile ?? null) : null;
}

export async function listHistory(db: SupabaseClient, userId: string) {
  const { data } = await db.from("assistant_history").select("id, created_at, request, summary, reverted, undo, before")
    .eq("profile_id", userId).order("id", { ascending: false }).limit(60);
  return (data ?? []).map((h) => ({
    id: h.id as number, at: h.created_at as string, request: h.request as string, summary: h.summary as string,
    reverted: h.reverted as boolean, shelf: (h.undo as unknown[]).length, antes: beforePreview(h.before),
  }));
}

async function applyUndo(db: SupabaseClient, userId: string, ops: UndoOp[]) {
  for (const op of [...ops].reverse()) {
    if (!["movies", "books", "games"].includes(op.t)) continue;
    if (op.op === "delete") await db.from(op.t).delete().eq("id", op.id).eq("profile_id", userId);
    else if (op.op === "update") await db.from(op.t).update(op.values).eq("id", op.id).eq("profile_id", userId);
    else if (op.op === "insert") await db.from(op.t).upsert({ ...op.row, profile_id: userId });
  }
}

/** Volta o perfil para como estava antes do pedido `id` (desfaz ele e os seguintes). */
export async function revertTo(db: SupabaseClient, userId: string, id: number): Promise<{ theme: Theme; profile: Record<string, unknown> | null; shelf: boolean } | null> {
  const { data: entries } = await db.from("assistant_history").select("id, before, undo")
    .eq("profile_id", userId).eq("reverted", false).gte("id", id).order("id", { ascending: false });
  const target = entries?.find((e) => e.id === id);
  if (!entries?.length || !target) return null;

  let shelf = false;
  for (const e of entries) {
    const ops = (e.undo ?? []) as UndoOp[];
    if (ops.length) { shelf = true; await applyUndo(db, userId, ops); }
  }
  const before = target.before as Snapshot;
  const theme = readTheme(before.theme);
  await db.rpc("save_layout", { p_theme: theme, p_blocks: [] });
  let profile: Record<string, unknown> | null = null;
  if (before.profile) {
    const p = before.profile;
    profile = { display_name: p.display_name ?? "", bio: p.bio ?? "", avatar_url: p.avatar_url ?? null, banner_url: p.banner_url ?? null };
    await db.from("profiles").update(profile).eq("id", userId);
  }
  await db.from("assistant_history").update({ reverted: true }).eq("profile_id", userId).in("id", entries.map((e) => e.id));
  return { theme, profile, shelf };
}
