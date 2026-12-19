"use client";
import { useEffect, useRef, useState } from "react";
import { compressImage, uploadMedia } from "@/lib/media";
import {
  MODE_ACCENT, NETWORKS, PRESETS,
  type AvatarShape, type BlockId, type BodyFont, type CursorFx, type Layout, type NameFont, type NameFx,
  type Particles, type PointerStyle, type Tab, type Theme, type ThemeMode,
} from "@/lib/theme";
import type { ProfileData } from "./types";
import type { SaveState } from "./NeverProfile";
import { UsernameField } from "./UsernameField";
import { WalletSettings } from "./WalletSettings";
import { useRouter } from "next/navigation";
import { TEMPLATE_LIST } from "@/lib/site";

type Props = {
  open: boolean;
  onClose: () => void;
  theme: Theme;
  updateTheme: (p: Partial<Theme>) => void;
  profile: ProfileData;
  saveProfile: (p: Partial<ProfileData>) => Promise<void>;
  saveNow: () => Promise<void>;
  save: SaveState;
  undo: () => void;
  reset: () => void;
  notify: (m: string) => void;
  /** seção para abrir e destacar (vem do cartão do assistente); n muda a cada clique */
  focus?: { id: string; field?: string; n: number } | null;
};

const MODES: { id: ThemeMode; label: string; a: string; b: string }[] = [
  { id: "pergaminho", label: "Pergaminho", a: "#efe6da", b: "#b8863b" },
  { id: "abismo", label: "Abismo", a: "#16120f", b: "#d39a45" },
  { id: "cinza", label: "Cinza", a: "#d7d3cc", b: "#5f6a73" },
  { id: "sangue", label: "Sangue", a: "#1a0f10", b: "#a3333b" },
  { id: "neon", label: "Neon", a: "#0b0614", b: "#ff2fd1" },
  { id: "minimal", label: "Minimal", a: "#fafafa", b: "#111111" },
  { id: "editorial", label: "Editorial", a: "#f3efe6", b: "#c2410c" },
  { id: "blurple", label: "Discord", a: "#1e1f22", b: "#5865f2" },
];
const BLOCK_LABEL: Record<BlockId, string> = { badges: "Insígnias", since: "Membro desde", presence: "Jogando agora (Discord)", bio: "Bio", links: "Redes", music: "Música", quote: "Frase" };
const SAVE_LABEL: Record<SaveState, string> = { idle: "", saving: "salvando…", saved: "salvo ✓", error: "erro ao salvar" };

function Choice<T extends string>({ label, value, options, onChange, field }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; field?: string }) {
  return (
    <label data-field={field}>{label}
      <select className="nv-field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function Editor({ open, onClose, theme, updateTheme, profile, saveProfile, saveNow, save, undo, reset, notify, focus }: Props) {
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);

  // cartão do assistente: abre a seção, rola até ela e acende por um instante
  useEffect(() => {
    if (!focus) return;
    const el = bodyRef.current?.querySelector<HTMLDetailsElement>(`details[data-place="${focus.id}"]`);
    if (!el) return;
    el.open = true;
    // campo exato (se houver) ou a seção inteira
    const target = (focus.field && el.querySelector<HTMLElement>(`[data-field="${focus.field}"]`)) || el;
    target.classList.remove("nv-flash");
    const t1 = setTimeout(() => {
      target.scrollIntoView({ behavior: "smooth", block: target === el ? "start" : "center" });
      void target.offsetWidth;
      target.classList.add("nv-flash");
      // no computador já deixa o campo pronto para usar (no celular abriria o teclado)
      const ctl = target.matches("input,select,textarea") ? target : target.querySelector<HTMLElement>("select, input[type=text], input:not([type]), textarea");
      if (ctl && target !== el && matchMedia("(pointer: fine)").matches) ctl.focus({ preventScroll: true });
    }, 350); // espera o painel deslizar
    const t2 = setTimeout(() => target.classList.remove("nv-flash"), 3400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [focus]);
  const [name, setName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const textDirty = name.trim() !== profile.display_name || bio.trim() !== profile.bio;
  const dirty = save === "saving" || textDirty;
  useEffect(() => {
    if (!textDirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [textDirty]);

  /** Salva tudo agora: nome/bio digitados e o visual pendente. */
  const saveAll = async () => {
    setSaving(true);
    const patch: Partial<ProfileData> = {};
    if (name.trim() !== profile.display_name) patch.display_name = name.trim();
    if (bio.trim() !== profile.bio) patch.bio = bio.trim();
    if (Object.keys(patch).length) await saveProfile(patch);
    await saveNow();
    setSaving(false);
    setJustSaved(true);
    notify("Tudo salvo ✓");
    setTimeout(() => setJustSaved(false), 2500);
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [newLink, setNewLink] = useState("instagram");
  const [drag, setDrag] = useState<number | null>(null);

  /** Site próprio: aplica um modelo (carrega os modelos só quando precisa). */
  const pickTemplate = async (id: string) => {
    if (theme.site.html.trim() && !window.confirm("Trocar o site atual por este modelo? (dá para voltar no Desfazer ou no histórico do assistente)")) return;
    const { applyTemplate } = await import("@/lib/siteTemplates");
    const site = applyTemplate(id, { cores: { destaque: theme.accent } });
    if (site) { updateTheme({ site }); notify("Modelo aplicado — peça ajustes ao ✨ Assistente"); }
  };

  const upload = async (kind: "avatar" | "banner" | "background" | "audio", file?: File) => {
    if (!file) return;
    setBusy(kind);
    try {
      if (kind === "audio") {
        if (!file.type.startsWith("audio/")) throw new Error("Escolha um arquivo de áudio (mp3).");
        if (file.size > 8 * 1024 * 1024) throw new Error("Áudio grande demais (máx. 8 MB).");
        const url = await uploadMedia(profile.id, "audio", file);
        updateTheme({ music: { ...theme.music, audio: url } });
      } else {
        const blob = await compressImage(file, kind === "avatar" ? 512 : 1800, kind === "avatar" ? 0.9 : 0.82);
        const url = await uploadMedia(profile.id, kind, blob);
        if (kind === "background") updateTheme({ background: url });
        else await saveProfile(kind === "avatar" ? { avatar_url: url } : { banner_url: url });
      }
      notify("enviado ✓");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const moveBlock = (from: number, to: number) => {
    if (to < 0 || to >= theme.blocks.length || from === to) return;
    const b = [...theme.blocks];
    const [x] = b.splice(from, 1);
    b.splice(to, 0, x);
    updateTheme({ blocks: b });
  };
  const setLink = (i: number, url: string) => updateTheme({ links: theme.links.map((l, j) => (j === i ? { ...l, url } : l)) });
  const moveLink = (i: number) => {
    if (i === 0) return;
    const l = [...theme.links];
    [l[i - 1], l[i]] = [l[i], l[i - 1]];
    updateTheme({ links: l });
  };
  const custom = (patch: Partial<Theme["custom"]>) => updateTheme({ custom: { ...theme.custom, ...patch } });

  return (
    <aside className={`nv-drawer${open ? " open" : ""}`} aria-hidden={!open} inert={!open}>
      <header>
        <h2>Personalizar</h2>
        <small aria-live="polite">{SAVE_LABEL[save]}</small>
        <button className="nv-btn" onClick={undo} title="Desfaz a última mudança">Desfazer</button>
        <button className="nv-btn" onClick={onClose} aria-label="Fechar">✕</button>
      </header>
      <div className="nv-drawer-body" ref={bodyRef}>
        <details data-place="temas" open>
          <summary>Temas prontos</summary>
          <p className="nv-muted" style={{ marginTop: 8 }}>Um clique troca o visual inteiro. Seus textos, fotos e posts ficam. Não gostou? Desfazer volta.</p>
          <div className="nv-themes">
            {PRESETS.map((p) => (
              <button key={p.id} onClick={() => updateTheme(p.theme)}>
                <i style={{ "--a": p.swatch[0], "--b": p.swatch[1] } as React.CSSProperties} />{p.label}
              </button>
            ))}
          </div>
        </details>

        <details data-place="identidade" open>
          <summary>Identidade</summary>
          <div data-field="usuario"><UsernameField profileId={profile.id} current={profile.username} notify={notify} /></div>
          <label data-field="nome">Nome<input className="nv-field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name !== profile.display_name && saveProfile({ display_name: name.trim() })} /></label>
          <label data-field="bio">Bio<textarea className="nv-field" rows={2} value={bio} maxLength={300} onChange={(e) => setBio(e.target.value)} onBlur={() => bio !== profile.bio && saveProfile({ bio: bio.trim() })} /></label>
          <div className="nv-2">
            <label data-field="status">Status (emoji)<input className="nv-field" value={theme.status} maxLength={8} onChange={(e) => updateTheme({ status: e.target.value })} /></label>
            <label data-field="tag">Tag<input className="nv-field" value={theme.tag} maxLength={30} onChange={(e) => updateTheme({ tag: e.target.value })} /></label>
          </div>
          <label data-field="frase">Frase<input className="nv-field" value={theme.quote} maxLength={160} onChange={(e) => updateTheme({ quote: e.target.value })} /></label>
          <label data-field="curtidas" className="nv-toggle">
            <span>Aceitar curtidas no perfil<small className="nv-muted" style={{ display: "block", fontSize: 12 }}>Quem visita pode curtir. Você vê só o total, nunca quem curtiu.</small></span>
            <input type="checkbox" checked={profile.likes_enabled} onChange={(e) => saveProfile({ likes_enabled: e.target.checked })} />
          </label>
          <div data-field="insignias">
          <label>Insígnias (como os cargos do Discord)</label>
          <div className="nv-badges" style={{ marginTop: 6 }}>
            {theme.badges.map((b, i) => (
              <span key={i}>{b}<button onClick={() => updateTheme({ badges: theme.badges.filter((_, j) => j !== i) })} aria-label={`remover ${b}`} style={{ border: 0, background: "none", color: "inherit", padding: 0, marginLeft: 2 }}>✕</button></span>
            ))}
          </div>
          {theme.badges.length < 8 && (
            <form className="nv-linkrow" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget.elements.namedItem("badge") as HTMLInputElement; const v = f.value.trim().slice(0, 24); if (v) { updateTheme({ badges: [...theme.badges, v] }); f.value = ""; } }}>
              <input name="badge" className="nv-field" placeholder="ex.: /antban, prz community ©" maxLength={24} />
              <button className="nv-btn">Adicionar</button>
            </form>
          )}
          </div>
          <div className="nv-3">
            {(["avatar", "banner", "background"] as const).map((k) => (
              <label key={k} className="nv-upload" data-field={k === "avatar" ? "foto" : k === "banner" ? "capa" : "fundo"}>
                {busy === k ? "enviando…" : k === "avatar" ? "Avatar" : k === "banner" ? "Banner" : "Fundo"}
                <input type="file" accept="image/*" onChange={(e) => upload(k, e.target.files?.[0])} />
              </label>
            ))}
          </div>
          {theme.background && <button className="nv-btn" style={{ marginTop: 8 }} onClick={() => updateTheme({ background: "" })}>Usar o banner como fundo</button>}
        </details>

        <details data-place="carteira">
          <summary>Carteira (Pix) 💸</summary>
          <WalletSettings profileId={profile.id} notify={notify} onChange={() => router.refresh()} />
        </details>

        <details data-place="privacidade">
          <summary>Privacidade dos números</summary>
          <p className="nv-muted" style={{ marginTop: 8 }}>Esconde os números de quem visita. Você continua vendo os seus.</p>
          {([
            ["followers", "Esconder seguidores e seguindo"],
            ["likes", "Esconder curtidas do perfil"],
            ["visits", "Esconder visitas"],
            ["postLikes", "Esconder curtidas dos posts"],
            ["comments", "Esconder quantidade de comentários"],
          ] as [keyof Theme["hide"], string][]).map(([k, label]) => (
            <label key={k} className="nv-toggle">
              <span>{label}</span>
              <input type="checkbox" checked={theme.hide[k]} onChange={(e) => updateTheme({ hide: { ...theme.hide, [k]: e.target.checked } })} />
            </label>
          ))}
          <button className="nv-btn" style={{ marginTop: 8 }}
            onClick={() => updateTheme({ hide: { followers: true, likes: true, visits: true, postLikes: true, comments: true } })}>Esconder tudo</button>
        </details>

        <details data-place="cores">
          <summary>Cores</summary>
          <div className="nv-themes" data-field="paleta">
            {MODES.map((t) => (
              <button key={t.id} className={theme.mode === t.id && !theme.custom.on ? "on" : ""} onClick={() => updateTheme({ mode: t.id, accent: MODE_ACCENT[t.id], custom: { ...theme.custom, on: false } })}>
                <i style={{ "--a": t.a, "--b": t.b } as React.CSSProperties} />{t.label}
              </button>
            ))}
          </div>
          <label data-field="destaque">Cor de destaque<input type="color" value={theme.accent} onChange={(e) => updateTheme({ accent: e.target.value })} /></label>
          <label data-field="cores_proprias" className="nv-toggle" style={{ marginTop: 12 }}><input type="checkbox" checked={theme.custom.on} onChange={(e) => custom({ on: e.target.checked })} />Usar minhas próprias cores</label>
          {theme.custom.on && (
            <div className="nv-3">
              <label>Fundo<input type="color" value={theme.custom.bg} onChange={(e) => custom({ bg: e.target.value })} /></label>
              <label>Cartão<input type="color" value={theme.custom.card} onChange={(e) => custom({ card: e.target.value })} /></label>
              <label>Texto<input type="color" value={theme.custom.text} onChange={(e) => custom({ text: e.target.value })} /></label>
            </div>
          )}
        </details>

        <details data-place="tipografia">
          <summary>Tipografia</summary>
          <div className="nv-2">
            <Choice<NameFont> field="fonte_nome" label="Fonte do nome" value={theme.nameFont} onChange={(v) => updateTheme({ nameFont: v })}
              options={[["gothic", "Gótica"], ["roman", "Romana"], ["serif", "Serifa"], ["modern", "Moderna"], ["script", "Manuscrita"], ["mono", "Máquina"], ["pixel", "Pixel"]]} />
            <Choice<BodyFont> field="fonte_textos" label="Fonte dos textos" value={theme.bodyFont} onChange={(v) => updateTheme({ bodyFont: v })}
              options={[["sans", "Moderna"], ["serif", "Clássica"], ["mono", "Máquina"]]} />
          </div>
          <Choice<NameFx> field="efeito_nome" label="Efeito do nome" value={theme.nameFx} onChange={(v) => updateTheme({ nameFx: v })}
            options={[["gradient", "Degradê"], ["plain", "Simples"], ["glow", "Brilho"], ["shimmer", "Reluzente"], ["neon", "Neon"], ["aurora", "Aurora"], ["fire", "Fogo"], ["chrome", "Cromado"], ["glitch", "Glitch"]]} />
          <label data-field="tamanho_nome">Tamanho do nome<input type="range" min={26} max={72} value={theme.nameSize} onChange={(e) => updateTheme({ nameSize: +e.target.value })} /></label>
          <div className="nv-2">
            <label data-field="fonte_google">Fonte do Google no nome
              <input className="nv-field" placeholder="ex.: Bebas Neue" maxLength={40} value={theme.fonts.name}
                onChange={(e) => updateTheme({ fonts: { ...theme.fonts, name: e.target.value.replace(/[^A-Za-z0-9 ]/g, "") } })} />
            </label>
            <label>Fonte do Google nos textos
              <input className="nv-field" placeholder="ex.: Poppins" maxLength={40} value={theme.fonts.body}
                onChange={(e) => updateTheme({ fonts: { ...theme.fonts, body: e.target.value.replace(/[^A-Za-z0-9 ]/g, "") } })} />
            </label>
          </div>
          <small style={{ opacity: .7, fontSize: 11.5 }}>Qualquer fonte de fonts.google.com (nome exato). Vazio = usa a fonte escolhida acima.</small>
        </details>

        <details data-place="layout">
          <summary>Layout</summary>
          <div className="nv-2">
            <Choice<Layout> field="disposicao" label="Disposição" value={theme.layout} onChange={(v) => updateTheme({ layout: v })}
              options={[["split", "Cartão à esquerda"], ["split-right", "Cartão à direita"], ["center", "Uma coluna"]]} />
            <Choice<AvatarShape> field="formato_avatar" label="Avatar" value={theme.avatarShape} onChange={(v) => updateTheme({ avatarShape: v })}
              options={[["circle", "Redondo"], ["rounded", "Arredondado"], ["square", "Quadrado"]]} />
          </div>
          <label data-field="cantos">Cantos arredondados<input type="range" min={0} max={36} value={theme.radius} onChange={(e) => updateTheme({ radius: +e.target.value })} /></label>
          <label data-field="opacidade">Opacidade do cartão<input type="range" min={40} max={100} value={theme.glass} onChange={(e) => updateTheme({ glass: +e.target.value })} /></label>
          <label data-field="desfoque">Desfoque do fundo<input type="range" min={0} max={20} value={theme.blur} onChange={(e) => updateTheme({ blur: +e.target.value })} /></label>
          <label data-field="forca_fundo">Força da imagem de fundo<input type="range" min={0} max={100} value={theme.bgOpacity} onChange={(e) => updateTheme({ bgOpacity: +e.target.value })} /></label>
          <label data-field="banner_altura" className="nv-toggle" style={{ marginTop: 12 }}><input type="checkbox" checked={theme.showBanner} onChange={(e) => updateTheme({ showBanner: e.target.checked })} />Mostrar banner</label>
          {theme.showBanner && <label>Altura do banner<input type="range" min={90} max={280} value={theme.bannerHeight} onChange={(e) => updateTheme({ bannerHeight: +e.target.value })} /></label>}
        </details>

        <details data-place="blocos">
          <summary>Blocos do cartão</summary>
          <p className="nv-muted" style={{ marginTop: 8 }}>Arraste para mudar a ordem. Desmarque para esconder.</p>
          {theme.blocks.map((b, i) => (
            <div
              key={b.id}
              className="nv-linkrow"
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag !== null) moveBlock(drag, i); setDrag(null); }}
              style={{ padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 10, cursor: "grab", opacity: drag === i ? 0.5 : 1 }}
            >
              <span aria-hidden>⋮⋮</span>
              <label className="nv-toggle" style={{ margin: 0, flex: 1 }}>
                <input type="checkbox" checked={b.on} onChange={(e) => updateTheme({ blocks: theme.blocks.map((x) => (x.id === b.id ? { ...x, on: e.target.checked } : x)) })} />
                {BLOCK_LABEL[b.id]}
              </label>
              <button onClick={() => moveBlock(i, i - 1)} aria-label="subir">↑</button>
              <button onClick={() => moveBlock(i, i + 1)} aria-label="descer">↓</button>
            </div>
          ))}
        </details>

        <details data-place="cursor">
          <summary>Cursor</summary>
          <div className="nv-2">
            <Choice<PointerStyle> field="ponteiro" label="Ponteiro" value={theme.pointer} onChange={(v) => updateTheme({ pointer: v })}
              options={[["normal", "Normal"], ["dot", "Ponto"], ["ring", "Anel"], ["cross", "Mira"]]} />
            <Choice<CursorFx> field="rastro" label="Rastro" value={theme.cursor} onChange={(v) => updateTheme({ cursor: v })}
              options={[["none", "Nenhum"], ["sparkle", "Faíscas"], ["comet", "Cometa"], ["glow", "Luz"], ["hearts", "Corações"]]} />
          </div>
          <label data-field="cor_cursor">Cor do cursor<input type="color" value={theme.cursorColor || theme.accent} onChange={(e) => updateTheme({ cursorColor: e.target.value })} /></label>
          {theme.cursorColor && <button className="nv-btn" style={{ marginTop: 8 }} onClick={() => updateTheme({ cursorColor: "" })}>Usar a cor de destaque</button>}
          <p className="nv-muted" style={{ marginTop: 8 }}>No celular o cursor não aparece (não existe mouse).</p>
        </details>

        <details data-place="entrada">
          <summary>Entrada e abas</summary>
          <label data-field="texto_entrada">Texto da tela de entrada<input className="nv-field" value={theme.gateText} maxLength={60} onChange={(e) => updateTheme({ gateText: e.target.value })} /></label>
          <Choice<Tab> field="aba_inicial" label="Aba que abre primeiro" value={theme.defaultTab} onChange={(v) => updateTheme({ defaultTab: v })}
            options={[["mural", "Mural"], ["estante", "Estante de jogos"]]} />
        </details>

        <details data-place="efeitos">
          <summary>Efeitos</summary>
          <div className="nv-2">
            <Choice<Particles> field="particulas" label="Partículas" value={theme.particles} onChange={(v) => updateTheme({ particles: v })}
              options={[["ash", "Cinzas"], ["snow", "Neve"], ["stars", "Estrelas"], ["rain", "Chuva"], ["petals", "Pétalas"], ["none", "Nenhuma"]]} />

          </div>
          {([["storm", "Nuvem de tempestade"], ["grain", "Granulado"], ["gate", "Tela de entrada (para visitantes)"]] as const).map(([k, l]) => (
            <label key={k} data-field={k === "storm" ? "tempestade" : k === "grain" ? "granulado" : "tela_entrada"} className="nv-toggle"><input type="checkbox" checked={theme[k]} onChange={(e) => updateTheme({ [k]: e.target.checked })} />{l}</label>
          ))}
        </details>

        <details data-place="redes">
          <summary>Redes</summary>
          {theme.links.map((l, i) => {
            const n = NETWORKS[l.type] ?? NETWORKS.site;
            return (
              <div key={i} className="nv-linkrow">
                <span className="nv-ico" title={n.label} style={{ "--icon": `url("${n.icon}")` } as React.CSSProperties} />
                <input className="nv-field" value={l.url} placeholder={n.base} onChange={(e) => setLink(i, e.target.value)} />
                <button onClick={() => moveLink(i)} title="subir">↑</button>
                <button onClick={() => updateTheme({ links: theme.links.filter((_, j) => j !== i) })} title="remover">✕</button>
              </div>
            );
          })}
          <div className="nv-linkrow" data-field="adicionar_rede">
            <select className="nv-field" value={newLink} onChange={(e) => setNewLink(e.target.value)}>
              {Object.entries(NETWORKS).map(([k, n]) => <option key={k} value={k}>{n.label}</option>)}
            </select>
            <button className="nv-btn" onClick={() => theme.links.length < 12 && updateTheme({ links: [...theme.links, { type: newLink, url: NETWORKS[newLink].base }] })}>Adicionar</button>
          </div>
          <p className="nv-muted" style={{ marginTop: 8 }}>Só aparecem links que começam com https:// ou mailto:.</p>
        </details>

        <details data-place="site" open={theme.site.on}>
          <summary>Site próprio 🌐</summary>
          <p className="nv-hint" style={{ fontSize: 12, opacity: .75, margin: "0 0 8px" }}>
            Transforme o perfil num site completo do seu jeito. Escolha um modelo e peça o resto ao ✨ Assistente — ou edite o código aqui.
            HTML, CSS e JavaScript liberados: o site roda isolado e seguro.
          </p>
          <label className="nv-toggle" style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
            <input type="checkbox" checked={theme.site.on} disabled={!theme.site.html.trim()}
              onChange={(e) => updateTheme({ site: { ...theme.site, on: e.target.checked } })} />
            Mostrar o site no lugar do perfil padrão
          </label>
          <div data-field="modelos_site" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6, marginBottom: 12 }}>
            {TEMPLATE_LIST.map((t) => (
              <button key={t.id} type="button" className={`nv-btn${theme.site.template === t.id ? " on" : ""}`} title={t.desc} onClick={() => pickTemplate(t.id)}
                style={{ padding: "9px 8px", borderRadius: 10, border: "1px solid var(--line)", background: theme.site.template === t.id ? "var(--chip)" : "transparent", color: "var(--ink)", fontSize: 13, cursor: "pointer" }}>
                {t.nome}
              </button>
            ))}
          </div>
          {(["html", "css", "js"] as const).map((k) => (
            <label key={k} style={{ display: "block", marginBottom: 8 }}>
              {k === "html" ? "HTML" : k === "css" ? "CSS" : "JavaScript"}
              <textarea className="nv-field" rows={k === "html" ? 9 : 7} spellCheck={false} value={theme.site[k]}
                maxLength={k === "html" ? 60000 : 40000}
                style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12, whiteSpace: "pre" }}
                placeholder={k === "html" ? '<h1 data-dcyou-texto="nome"></h1>\n<div data-dcyou="posts"></div>' : k === "css" ? "body { background: #111; color: #fff; }" : "// roda depois que as peças do perfil aparecem"}
                onChange={(e) => updateTheme({ site: { ...theme.site, [k]: e.target.value } })} />
            </label>
          ))}
          <label>Fontes do Google (separadas por vírgula)
            <input className="nv-field" value={theme.site.fonts.join(", ")} placeholder="ex.: Bebas Neue, Inter"
              onChange={(e) => updateTheme({ site: { ...theme.site, fonts: e.target.value.split(",").map((x) => x.trim().replace(/[^A-Za-z0-9 ]/g, "")).filter(Boolean).slice(0, 6) } })} />
          </label>
        </details>

        <details data-place="html">
          <summary>Página livre clássica (HTML) 🧱</summary>
          <p className="nv-hint" style={{ fontSize: 12, opacity: .75, margin: "0 0 8px" }}>
            Monte o perfil do seu jeito: landing page, portfólio, estilo rede social… (o assistente faz pra você).
            Peças vivas: <code>{'<div data-dc="mural"></div>'}</code> (também perfil, cartao, estante, seguir, curtir, links, musica, carteira).
            Dados: <code>{"{{nome}} {{bio}} {{foto}} {{seguidores}}"}</code>. Sem JavaScript.
          </p>
          <label className="nv-toggle" style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input type="checkbox" checked={theme.page.on} onChange={(e) => updateTheme({ page: { ...theme.page, on: e.target.checked } })} />
            Mostrar a página livre no lugar do layout padrão
          </label>
          <textarea className="nv-field" rows={10} spellCheck={false} maxLength={60000} value={theme.page.html}
            style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12, whiteSpace: "pre" }}
            placeholder={'<header class="hero"><img src="{{foto}}"><h1>{{nome}}</h1></header>\n<div data-dc="mural"></div>'}
            onChange={(e) => updateTheme({ page: { ...theme.page, html: e.target.value } })} />
        </details>

        <details data-place="css">
          <summary>Código (CSS) 🧩</summary>
          <p className="nv-hint" style={{ fontSize: 12, opacity: .75, margin: "0 0 8px" }}>
            CSS só do seu perfil (o assistente também escreve aqui). Ex.: <code>.nv-name {"{"} letter-spacing: 4px {"}"}</code>. Sem JavaScript.
          </p>
          <textarea className="nv-field" rows={8} spellCheck={false} maxLength={20000} value={theme.css}
            style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12, whiteSpace: "pre" }}
            placeholder=".nv-card { box-shadow: 0 0 40px var(--accent); }"
            onChange={(e) => updateTheme({ css: e.target.value })} />
        </details>

        <details data-place="recomecar">
          <summary>Recomeçar</summary>
          <ResetButton onYes={reset} />
        </details>

        <details data-place="musica">
          <summary>Música do perfil</summary>
          <div className="nv-2">
            <label>Título<input className="nv-field" value={theme.music.title} maxLength={80} onChange={(e) => updateTheme({ music: { ...theme.music, title: e.target.value } })} /></label>
            <label>Artista<input className="nv-field" value={theme.music.artist} maxLength={80} onChange={(e) => updateTheme({ music: { ...theme.music, artist: e.target.value } })} /></label>
          </div>
          <label data-field="volume">Volume<input type="range" min={0} max={100} value={theme.musicVolume} onChange={(e) => updateTheme({ musicVolume: +e.target.value })} /></label>
          <label data-field="spotify">Link do Spotify<input className="nv-field" value={theme.music.spotify} placeholder="open.spotify.com/track/…" onChange={(e) => updateTheme({ music: { ...theme.music, spotify: e.target.value } })} /></label>
          <label data-field="mp3" className="nv-upload" style={{ marginTop: 10 }}>
            {busy === "audio" ? "enviando…" : theme.music.audio ? "Trocar áudio (mp3)" : "Enviar áudio (mp3, até 8 MB)"}
            <input type="file" accept="audio/*" onChange={(e) => upload("audio", e.target.files?.[0])} />
          </label>
          {theme.music.audio && <button className="nv-btn" style={{ marginTop: 8 }} onClick={() => updateTheme({ music: { ...theme.music, audio: "" } })}>Remover áudio</button>}
          <p className="nv-muted" style={{ marginTop: 8 }}>Envie só áudio que você tem direito de usar. Com áudio enviado, ele toca quando o visitante entra.</p>
        </details>
      </div>
      <footer className="nv-savebar">
        <small className={dirty ? "dirty" : save === "error" ? "err" : save === "saved" || justSaved ? "ok" : ""} aria-live="polite">
          <i aria-hidden />
          {dirty ? "alterações ainda não salvas" : save === "error" ? "erro ao salvar — tente de novo" : save === "saved" || justSaved ? "tudo salvo" : "nenhuma alteração"}
        </small>
        <button className="nv-btn solid" onClick={saveAll} disabled={saving}>{saving ? "Salvando…" : justSaved && !dirty ? "Salvo ✓" : "Salvar"}</button>
      </footer>
    </aside>
  );
}

function ResetButton({ onYes }: { onYes: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <p className="nv-inline-confirm" style={{ marginTop: 10 }}>Voltar tudo ao padrão? Textos, fotos e posts não mudam.
      <button onClick={() => { setAsk(false); onYes(); }}>sim</button><button onClick={() => setAsk(false)}>não</button>
    </p>
  ) : <button className="nv-btn" style={{ marginTop: 10 }} onClick={() => setAsk(true)}>Voltar o visual para o padrão</button>;
}
