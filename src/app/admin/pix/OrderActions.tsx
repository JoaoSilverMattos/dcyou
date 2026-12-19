"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import s from "../../plans.module.css";

export function OrderActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: "approve_pix_order" | "cancel_pix_order", ask: string) => {
    if (!confirm(ask)) return;
    setBusy(true);
    const { error } = await createClient().rpc(fn, { p_order: id });
    setBusy(false);
    if (error) alert(error.message);
    router.refresh();
  };
  return (
    <div className={s.rowBtns}>
      <button className="btn solid" disabled={busy} onClick={() => run("approve_pix_order", "Confirmou o Pix no banco? Isso libera 30 dias.")}>Aprovar</button>
      <button className="btn" disabled={busy} onClick={() => run("cancel_pix_order", "Cancelar este pedido?")}>Cancelar</button>
    </div>
  );
}
