"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { RESERVED, usernameError } from "@/lib/username";

const schema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.]{3,24}$/, "3 a 24 caracteres: letras minúsculas, números, _ ou ."),
  display_name: z.string().trim().max(40),
  bio: z.string().trim().max(300),
  is_public: z.boolean(),
  visits_identifiable: z.boolean(),
});

export type SaveState = { ok?: boolean; error?: string };

export async function saveProfile(_: SaveState, form: FormData): Promise<SaveState> {
  const parsed = schema.safeParse({
    username: form.get("username"),
    display_name: form.get("display_name"),
    bio: form.get("bio"),
    is_public: form.get("is_public") === "on",
    visits_identifiable: form.get("visits_identifiable") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (RESERVED.has(parsed.data.username)) return { error: "Esse nome é reservado." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada. Entre de novo." };

  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { error: usernameError(error) };
  revalidatePath(`/@${parsed.data.username}`);
  return { ok: true };
}
