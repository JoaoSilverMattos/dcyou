"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Onda do cursor: os elementos do layout perto do mouse se afastam com uma
 * mola suave (balançam e voltam), e cliques/movimentos soltam ondas que se
 * propagam empurrando as coisas em volta.
 *
 * Usa a propriedade CSS `translate` (separada de `transform`), então não
 * briga com os hovers que já usam transform. Desliga em toque, em
 * "reduzir movimento" e nas páginas de perfil (que têm efeitos próprios).
 */
const SELECTOR = "h1, h2, h3, p, li, label, small, img, input, textarea, button, .btn, nav a, footer a, [data-wave]";
const SKIP = ".auth-tx, .nv, [data-no-wave]";
const RADIUS = 170; // alcance do cursor (px)
const PUSH = 4; // empurrão máximo (px)
const STIFF = 0.045; // mola
const DAMP = 0.74; // amortecimento (mais perto de 1 = balança mais)
const WAVE_SPEED = 0.9; // px por ms da onda do clique
const WAVE_KICK = 6; // força da onda do clique

type Item = { el: HTMLElement; cx: number; cy: number; x: number; y: number; vx: number; vy: number; s: number; vs: number; depth: number };
type Wave = { x: number; y: number; t0: number; power: number; hit: Set<Item> };

export function CursorWave() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/@") || pathname.startsWith("/u/")) return;
    if (matchMedia("(pointer: coarse)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let items: Item[] = [];
    const waves: Wave[] = [];
    let mx = -9999, my = -9999; // cursor em coordenadas da página
    let lastRippleX = 0, lastRippleY = 0;
    let raf = 0;
    let running = false;

    const measure = () => {
      const old = new Map(items.map((i) => [i.el, i]));
      items = [];
      for (const el of document.querySelectorAll<HTMLElement>(SELECTOR)) {
        if (el.closest(SKIP)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.width > innerWidth * 0.9) continue; // blocos enormes ficam parados
        // elementos dentro de outros alvos mexem menos (evita somar demais)
        let depth = 0;
        for (let p = el.parentElement; p && depth < 3; p = p.parentElement) if (p.matches(SELECTOR)) depth++;
        const prev = old.get(el);
        items.push({
          el,
          cx: r.left + r.width / 2 + scrollX - (prev?.x ?? 0),
          cy: r.top + r.height / 2 + scrollY - (prev?.y ?? 0),
          x: prev?.x ?? 0, y: prev?.y ?? 0, vx: prev?.vx ?? 0, vy: prev?.vy ?? 0, s: prev?.s ?? 0, vs: prev?.vs ?? 0,
          depth,
        });
        if (items.length > 450) break;
      }
      for (const [el, i] of old) if (!items.some((n) => n.el === el)) { el.style.translate = ""; el.style.scale = ""; void i; }
    };

    const ripple = (x: number, y: number, big: boolean) => {
      waves.push({ x, y, t0: performance.now(), power: big ? 1 : 0.35, hit: new Set() });
      const d = document.createElement("span");
      d.className = big ? "wave-ring big" : "wave-ring";
      d.style.left = `${x - scrollX}px`;
      d.style.top = `${y - scrollY}px`;
      document.body.appendChild(d);
      d.addEventListener("animationend", () => d.remove());
      start();
    };

    const frame = () => {
      const now = performance.now();
      let moving = false;
      for (let w = waves.length - 1; w >= 0; w--) if (now - waves[w].t0 > 1400) waves.splice(w, 1);

      for (const it of items) {
        const k = 1 / (1 + it.depth * 0.8);
        // empurrão do cursor
        let tx = 0, ty = 0, ts = 0;
        const dx = it.cx - mx, dy = it.cy - my;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS && dist > 0.1) {
          const f = (1 - dist / RADIUS) ** 2;
          tx = (dx / dist) * PUSH * f * k;
          ty = (dy / dist) * PUSH * f * k;
          ts = 0.01 * f * k;
        }
        // frente de onda (clique / rastro): chuta uma vez quando passa
        for (const w of waves) {
          if (w.hit.has(it)) continue;
          const wd = Math.hypot(it.cx - w.x, it.cy - w.y);
          const front = (now - w.t0) * WAVE_SPEED;
          if (front >= wd) {
            w.hit.add(it);
            if (wd > 0.1 && wd < 700) {
              const fall = Math.max(0, 1 - wd / 700) * w.power * k;
              it.vx += ((it.cx - w.x) / wd) * WAVE_KICK * fall * 0.35;
              it.vy += ((it.cy - w.y) / wd) * WAVE_KICK * fall * 0.35;
              it.vs += 0.008 * fall;
            }
          }
        }
        // mola
        it.vx = (it.vx + (tx - it.x) * STIFF) * DAMP;
        it.vy = (it.vy + (ty - it.y) * STIFF) * DAMP;
        it.vs = (it.vs + (ts - it.s) * STIFF) * DAMP;
        it.x += it.vx; it.y += it.vy; it.s += it.vs;

        const settled = Math.abs(it.vx) < 0.01 && Math.abs(it.vy) < 0.01 && Math.abs(it.vs) < 0.0002
          && Math.abs(tx - it.x) < 0.05 && Math.abs(ty - it.y) < 0.05 && Math.abs(ts - it.s) < 0.0005;
        if (settled && tx === 0 && ty === 0) {
          if (it.el.style.translate) { it.el.style.translate = ""; it.el.style.scale = ""; }
          it.x = it.y = it.vx = it.vy = it.s = it.vs = 0;
          continue;
        }
        if (!settled) moving = true;
        it.el.style.translate = `${it.x.toFixed(2)}px ${it.y.toFixed(2)}px`;
        it.el.style.scale = it.s > 0.0005 || it.s < -0.0005 ? `${(1 + it.s).toFixed(4)}` : "";
      }
      if (moving || waves.length) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const start = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };

    const onMove = (e: PointerEvent) => {
      mx = e.clientX + scrollX;
      my = e.clientY + scrollY;
      // rastro: uma onda leve a cada ~220 px andados
      if (Math.hypot(mx - lastRippleX, my - lastRippleY) > 220) {
        lastRippleX = mx; lastRippleY = my;
        ripple(mx, my, false);
      }
      start();
    };
    const onLeave = () => { mx = my = -9999; start(); };
    const onDown = (e: PointerEvent) => { if (e.button === 0) ripple(e.clientX + scrollX, e.clientY + scrollY, true); };

    let t: ReturnType<typeof setTimeout>;
    const remeasure = () => { clearTimeout(t); t = setTimeout(measure, 150); };
    const isRing = (n: Node) => n instanceof HTMLElement && n.classList.contains("wave-ring");
    const mo = new MutationObserver((list) => {
      if (list.every((m) => [...m.addedNodes, ...m.removedNodes].every(isRing))) return;
      remeasure();
    });

    measure();
    // fontes e imagens mudam o layout depois do primeiro desenho
    const late = setTimeout(measure, 800);
    mo.observe(document.body, { childList: true, subtree: true });
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("resize", remeasure);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      clearTimeout(late);
      mo.disconnect();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      removeEventListener("pointerdown", onDown);
      removeEventListener("resize", remeasure);
      for (const it of items) { it.el.style.translate = ""; it.el.style.scale = ""; }
      document.querySelectorAll(".wave-ring").forEach((n) => n.remove());
    };
  }, [pathname]);

  return null;
}
