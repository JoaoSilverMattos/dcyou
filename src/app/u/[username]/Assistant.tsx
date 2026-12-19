"use client";
import { useEffect, useRef, useState } from "react";
import { compressImage, uploadMedia } from "@/lib/media";
import type { Theme } from "@/lib/theme";
import type { ThemePreview } from "@/lib/themePreview";
import type { ProfileData } from "./types";
import type { Place, PlaceLink } from "@/lib/assistantPlaces";
import { LinkedText, PlaceCard } from "./PlaceCard";

/** Chat com a IA que arruma a estante e as cores, e ensina a personalizar o resto. Só aparece para o dono. */

type Hist = { id: number; at: string; request: string; summary: string; reverted: boolean; shelf: number; antes?: ThemePreview | null };
type Undo = { id: number; antes: ThemePreview | null; itens: number; state: "idle" | "confirm" | "busy" | "done" };
type Msg = { role: "user" | "model"; text: string; anexos?: string[]; undo?: Undo; links?: PlaceLink[] };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
type Props = {
  profileId: string;
  flush: () => Promise<unknown>;
  takeSiteErrors?: () => string[];
  onChanged: () => void;
  onTheme: (t: Theme) => void;
  onProfile: (p: Partial<ProfileData>) => void;
  /** leva a pessoa ao lugar do cartão (seção do Personalizar ou aba do perfil) */
  onGo: (p: Place) => void;
};

const HELLO: Msg = { role: "model", text: "Oi! Eu cuido da sua estante (filmes, livros e jogos) e das cores do seu perfil — é só falar ou mandar áudio. E se quiser saber o que dá pra personalizar, eu te explico onde fica cada coisa 😉" };
const IDEAS = ["Bota todos os filmes do Harry Potter", "Deixa meu perfil escuro com roxo", "Onde coloco neve caindo no perfil?", "O que eu posso personalizar?"];

/** Miniatura de como o perfil estava (cores, capa, foto, nome). */
function Mini({ p }: { p: ThemePreview }) {
  return (
    <div className="nv-ai-mini" style={{ background: p.bg, color: p.text }} aria-label="Como o perfil estava antes">
      {p.background && <div className="nv-ai-mini-bg" style={{ backgroundImage: `url("${p.background}")` }} />}
      <div className="nv-ai-mini-card" style={{ background: p.card }}>
        <div className="nv-ai-mini-cover" style={p.cover ? { backgroundImage: `url("${p.cover}")` } : { background: p.accent }} />
        {p.avatar ? <img src={p.avatar} alt="" referrerPolicy="no-referrer" /> : <span className="nv-ai-mini-av" style={{ background: p.accent }} />}
        <b style={{ fontFamily: p.font }}>{p.name}</b>
        <i style={{ background: p.accent }} />
        <span className="nv-ai-mini-lines"><u /><u /></span>
      </div>
      <div className="nv-ai-mini-side" style={{ background: p.card }}><u style={{ background: p.accent }} /><u /><u /></div>
    </div>
  );
}

export function Assistant({ profileId, flush, takeSiteErrors, onChanged, onTheme, onProfile, onGo }: Props) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"chat" | "hist">("chat");
  const [hist, setHist] = useState<Hist[] | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [reverting, setReverting] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<{ url: string; preview: string }[]>([]);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [canVoice, setCanVoice] = useState(false);
  const recRef = useRef<{ stop(): void } | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  // o reconhecimento de voz do navegador não funciona aqui → usa gravação + Gemini
  const nativeBroken = useRef(false);
  const baseRef = useRef("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const canRecord = !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
    setCanVoice(!!(w.SpeechRecognition || w.webkitSpeechRecognition) || canRecord);
    // Brave tem o objeto de voz, mas sem o serviço do Google por trás: vai direto para a gravação
    if ((navigator as Navigator & { brave?: unknown }).brave) nativeBroken.current = true;
  }, []);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy, open]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 250); else recRef.current?.stop(); }, [open]);

  async function loadHist() {
    try {
      const r = await fetch("/api/assistant/history", { cache: "no-store" });
      const j = (await r.json()) as { items?: Hist[] };
      setHist(j.items ?? []);
    } catch { setHist([]); }
  }
  useEffect(() => { if (open && view === "hist") loadHist(); }, [open, view]);

  async function revert(id: number) {
    setReverting(true);
    try {
      await flush();
      const r = await fetch("/api/assistant/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = (await r.json()) as { ok?: boolean; error?: string; theme?: Theme; profile?: Partial<ProfileData>; shelf?: boolean; items?: Hist[] };
      if (!j.ok) { say(j.error || "Não consegui voltar."); setView("chat"); return; }
      if (j.theme) onTheme(j.theme);
      if (j.profile) onProfile(j.profile);
      if (j.shelf) onChanged();
      setHist(j.items ?? null);
      setConfirmId(null);
      say("Voltei o perfil para como estava antes daquele pedido ↩️");
    } finally {
      setReverting(false);
    }
  }

  /** botão "me leva lá": o histórico fica aqui mesmo; o resto fecha o chat e vai */
  const go = (p: Place) => {
    if (p.kind === "acao" && p.action === "historico") { setView("hist"); return; }
    setOpen(false);
    onGo(p);
  };

  const say = (t: string) => setMsgs((m) => [...m, { role: "model", text: t }]);
  const setUndo = (id: number, state: Undo["state"]) =>
    setMsgs((ms) => ms.map((m) => (m.undo?.id === id ? { ...m, undo: { ...m.undo, state } } : m)));

  /** "Desfazer" direto na mensagem: volta o perfil para como estava antes daquele pedido. */
  async function undoFromChat(id: number) {
    setUndo(id, "busy");
    try {
      await flush();
      const r = await fetch("/api/assistant/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = (await r.json()) as { ok?: boolean; error?: string; theme?: Theme; profile?: Partial<ProfileData>; shelf?: boolean; items?: Hist[] };
      if (!j.ok) { setUndo(id, "idle"); say(j.error || "Não consegui voltar."); return; }
      if (j.theme) onTheme(j.theme);
      if (j.profile) onProfile(j.profile);
      if (j.shelf) onChanged();
      setHist(j.items ?? null);
      // esse e os pedidos depois dele ficam desfeitos
      setMsgs((ms) => ms.map((m) => (m.undo && m.undo.id >= id ? { ...m, undo: { ...m.undo, state: "done" } } : m)));
      say("Prontinho, voltei como estava ↩️");
    } catch {
      setUndo(id, "idle");
      say("Sem conexão agora. Tenta de novo.");
    }
  }

  async function attach(list: FileList | File[] | null) {
    const imgs = Array.from(list ?? []).filter((f) => f.type.startsWith("image/")).slice(0, 3 - files.length);
    if (!imgs.length) return;
    setUploading((n) => n + imgs.length);
    await Promise.all(imgs.map(async (f) => {
      try {
        if (f.size > 15 * 1024 * 1024) throw new Error("Imagem grande demais (máx. 15 MB).");
        // GIF continua GIF (animado); o resto é comprimido
        const blob = f.type === "image/gif" ? f : await compressImage(f, 1800, 0.85);
        if (blob.size > 8 * 1024 * 1024) throw new Error("Imagem grande demais (máx. 8 MB).");
        const url = await uploadMedia(profileId, "chat", blob);
        setFiles((fs) => [...fs, { url, preview: URL.createObjectURL(blob) }]);
      } catch (e) {
        say((e as Error).message || "Não consegui enviar a imagem.");
      } finally {
        setUploading((n) => n - 1);
      }
    }));
  }

  async function send(raw?: string) {
    const t = (raw ?? text).trim() || (files.length ? "(imagem)" : "");
    if (!t || busy || uploading) return;
    recRef.current?.stop();
    const mine: Msg = { role: "user", text: t, ...(files.length ? { anexos: files.map((f) => f.url) } : {}) };
    const next = [...msgs, mine];
    setMsgs(next);
    setText("");
    setFiles([]);
    setBusy(true);
    try {
      await flush(); // grava o que estiver pendente antes da IA ler o perfil
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m !== HELLO).slice(-12), site_erros: takeSiteErrors?.() ?? [] }),
      });
      const j = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; changed?: boolean; theme?: Theme; profile?: Partial<ProfileData>; history?: boolean; desfazer?: { id: number; antes: ThemePreview | null; itens: number }; links?: PlaceLink[] };
      const reply = j.reply || j.error || "Algo deu errado, tenta de novo.";
      setMsgs((m) => [...m, { role: "model", text: reply, ...(j.links?.length ? { links: j.links } : {}), ...(j.desfazer ? { undo: { ...j.desfazer, state: "idle" as const } } : {}) }]);
      if (j.theme) onTheme(j.theme);
      if (j.profile) onProfile(j.profile);
      if (j.changed) onChanged();
      if (j.history) setHist(null);
    } catch {
      say("Sem conexão agora. Tenta de novo.");
    } finally {
      setBusy(false);
    }
  }

  /** Mensagem clara para cada problema de microfone. */
  function micProblem(e: unknown) {
    const n = (e as { name?: string })?.name;
    if (n === "NotAllowedError" || n === "SecurityError")
      say("O navegador bloqueou o microfone 🎙️ Clica no cadeado (ao lado do endereço) → Microfone → Permitir, e recarrega a página.");
    else if (n === "NotFoundError" || n === "OverconstrainedError") say("Não achei nenhum microfone ligado no aparelho 🎙️");
    else if (n === "NotReadableError") say("Outro programa está usando o microfone. Fecha ele e tenta de novo 🎙️");
    else say("Não consegui usar o microfone agora. Tenta de novo?");
  }

  /**
   * Plano B (Brave, Firefox, ou quando o reconhecimento do navegador falha):
   * grava o áudio e o Gemini transcreve. Toque de novo para parar (máx. 1 min).
   */
  async function startRecorder() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { say("Este navegador não deixa gravar áudio 😕 Tenta pelo Chrome ou Edge."); return; }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      micProblem(e);
      return;
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    mr.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
    const timer = setTimeout(() => { if (mr.state !== "inactive") mr.stop(); }, 60_000);
    mr.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      setListening(false);
      recRef.current = null;
      const blob = new Blob(chunks, { type: (mr.mimeType || mime || "audio/webm").split(";")[0] });
      if (blob.size < 800) { say("Não ouvi nada… segura um pouquinho mais e fala perto do microfone 🎙️"); return; }
      setTranscribing(true);
      try {
        const r = await fetch("/api/assistant/transcribe", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const j = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
        if (j.text) setText((t) => (t.trim() ? t.trim() + " " : "") + j.text);
        else say(j.error || "Não ouvi nada… tenta falar mais perto do microfone 🎙️");
      } catch {
        say("Sem conexão agora. Tenta de novo.");
      } finally {
        setTranscribing(false);
        inputRef.current?.focus();
      }
    };
    mr.start();
    recRef.current = { stop: () => { if (mr.state !== "inactive") mr.stop(); } };
    setListening(true);
  }

  function toggleVoice() {
    if (listening) { recRef.current?.stop(); return; }
    if (transcribing) return;
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor || nativeBroken.current) { startRecorder(); return; }
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = true;
    rec.continuous = true;
    baseRef.current = text ? text.trim() + " " : "";
    let fallback = false;
    rec.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(baseRef.current + s.trim());
    };
    // o reconhecimento do navegador falhou (sem serviço de voz, bloqueado…): passa para a gravação
    rec.onerror = (e) => {
      if (["not-allowed", "service-not-allowed", "network", "audio-capture", "language-not-supported"].includes(e.error)) {
        nativeBroken.current = true;
        fallback = true;
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (fallback) startRecorder();
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      nativeBroken.current = true;
      startRecorder();
    }
  }

  return (
    <>
      <button className="nv-ai-fab" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Assistente do perfil">
        <span aria-hidden>✨</span> Assistente
      </button>
      <div className={`nv-ai${open ? " open" : ""}`} role="dialog" aria-label="Assistente do perfil" aria-hidden={!open}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files); }}>
        <header>
          <div><b>Assistente do perfil</b><small>estante · cores · dicas</small></div>
          <nav className="nv-ai-views" role="tablist">
            <button role="tab" aria-selected={view === "chat"} className={view === "chat" ? "on" : ""} onClick={() => setView("chat")}>Chat</button>
            <button role="tab" aria-selected={view === "hist"} className={view === "hist" ? "on" : ""} onClick={() => setView("hist")}>Histórico</button>
          </nav>
          <button onClick={() => setOpen(false)} aria-label="Fechar">✕</button>
        </header>
        {view === "hist" && (
          <div className="nv-ai-hist">
            {hist === null && <p className="muted">Carregando…</p>}
            {hist?.length === 0 && <p className="muted">Nada ainda. Tudo que o assistente mudar aparece aqui, e você pode voltar quando quiser.</p>}
            {hist?.map((h) => (
              <article key={h.id} className={h.reverted ? "off" : ""}>
                <header>
                  <time suppressHydrationWarning>{new Date(h.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time>
                  {h.reverted && <em>desfeito</em>}
                </header>
                <b>{h.request === "(imagem)" ? "📎 imagem" : h.request}</b>
                {h.summary && <p>{h.summary}</p>}
                {h.antes && <div className="nv-ai-antes"><small>como estava antes:</small><Mini p={h.antes} /></div>}
                {!h.reverted && (confirmId === h.id ? (
                  <div className="nv-ai-confirm">
                    <span>Desfazer este e os pedidos depois dele?</span>
                    <button className="go" disabled={reverting} onClick={() => revert(h.id)}>{reverting ? "Voltando…" : "Sim, voltar"}</button>
                    <button disabled={reverting} onClick={() => setConfirmId(null)}>Cancelar</button>
                  </div>
                ) : (
                  <button className="back" onClick={() => setConfirmId(h.id)}>↩ Voltar para antes disto</button>
                ))}
              </article>
            ))}
          </div>
        )}
        <div className="nv-ai-list" ref={listRef} hidden={view !== "chat"}>
          {msgs.map((m, i) => (
            <div key={i} className={`nv-ai-msg ${m.role === "user" ? "me" : "ai"}`}>
              {m.anexos?.length ? <div className="nv-ai-thumbs">{m.anexos.map((u) => <img key={u} src={u} alt="anexo" />)}</div> : null}
              {m.text !== "(imagem)" && <p>{m.role === "model" ? <LinkedText text={m.text} links={m.links} onGo={go} /> : m.text}</p>}
              {m.links?.map((l) => <PlaceCard key={l.lugar} link={l} onGo={go} />)}
              {m.undo && (
                <div className={`nv-ai-undo${m.undo.state === "done" ? " done" : ""}`}>
                  {m.undo.state === "done" ? (
                    <span>↩️ Desfeito — voltou como estava.</span>
                  ) : (
                    <>
                      <span className="nv-ai-undo-q">{m.undo.antes ? "Não curtiu? Era assim antes:" : `Não curtiu? Dá pra voltar${m.undo.itens ? ` (desfaz ${m.undo.itens} ${m.undo.itens === 1 ? "mudança" : "mudanças"} na estante)` : ""}.`}</span>
                      {m.undo.antes && <Mini p={m.undo.antes} />}
                      {m.undo.state === "confirm" ? (
                        <div className="nv-ai-undo-btns">
                          <button className="go" onClick={() => undoFromChat(m.undo!.id)}>Sim, voltar como estava</button>
                          <button onClick={() => setUndo(m.undo!.id, "idle")}>Não, deixa assim</button>
                        </div>
                      ) : (
                        <div className="nv-ai-undo-btns">
                          <button className="go" disabled={m.undo.state === "busy"} onClick={() => setUndo(m.undo!.id, "confirm")}>{m.undo.state === "busy" ? "Voltando…" : "↩ Desfazer"}</button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="nv-ai-msg ai"><p className="typing"><i /><i /><i /></p></div>}
          {msgs.length === 1 && !busy && (
            <div className="nv-ai-ideas">{IDEAS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
          )}
        </div>
        {view === "chat" && (files.length > 0 || uploading > 0) && (
          <div className="nv-ai-pending">
            {files.map((f) => (
              <span key={f.url}><img src={f.preview} alt="" /><button type="button" aria-label="Tirar anexo" onClick={() => setFiles((fs) => fs.filter((x) => x.url !== f.url))}>✕</button></span>
            ))}
            {uploading > 0 && <span className="up">enviando…</span>}
          </div>
        )}
        <form className="nv-ai-input" hidden={view !== "chat"} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ""; }} />
          <button type="button" className="clip" onClick={() => fileRef.current?.click()} aria-label="Anexar imagem" title="Anexar imagem" disabled={files.length >= 3}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M20.5 11.5 12 20a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" /></svg>
          </button>
          <textarea ref={inputRef} rows={1} value={text} maxLength={1500} placeholder={transcribing ? "Escrevendo o que você falou…" : listening ? "Ouvindo… toque no 🎙️ de novo quando terminar" : "Peça qualquer coisa…"}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); attach(e.clipboardData.files); } }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          {canVoice && (
            <button type="button" className={`mic${listening ? " on" : ""}${transcribing ? " wait" : ""}`} onClick={toggleVoice} disabled={transcribing} aria-label={transcribing ? "Transcrevendo" : listening ? "Parar de ouvir" : "Falar"} title={transcribing ? "Transcrevendo…" : listening ? "Parar" : "Falar"}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
            </button>
          )}
          <button type="submit" className="go" disabled={busy || uploading > 0 || (!text.trim() && !files.length)} aria-label="Enviar">➤</button>
        </form>
        <small className="nv-ai-note">IA do Google (Gemini). Tudo dá pra desfazer — aqui ou no Histórico.</small>
      </div>
    </>
  );
}
