// Redisseny «Apple» (2 des. 2026).
// Moviment: molles (springs) interrompibles que comencen des d'on és la cosa a la pantalla i hereten la velocitat del dit.
(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- Molla (resposta + esmorteïment, com a UIKit / SwiftUI) ----------
  // response: segons fins a arribar-hi (no és una durada fixa); damping: 1 = sense rebot, < 1 = rebota.
  function molla(o) {
    let x = o.from, v = o.v || 0, raf = 0, last = 0;
    const k = Math.pow(2 * Math.PI / (o.response || .4), 2), c = 4 * Math.PI * (o.damping ?? 1) / (o.response || .4);
    const pas = t => {
      const dt = Math.min(.032, last ? (t - last) / 1000 : 1 / 60); last = t;
      for (let i = 0; i < 4; i++) { const h = dt / 4, a = -k * (x - o.to) - c * v; v += a * h; x += v * h } // Euler semi-implícit
      o.onUpdate(x, v);
      if (Math.abs(v) < .5 && Math.abs(x - o.to) < .3) { o.onUpdate(o.to, 0); raf = 0; o.onDone && o.onDone(); return }
      raf = requestAnimationFrame(pas);
    };
    if (RM.matches) { o.onUpdate(o.to, 0); o.onDone && o.onDone(); return { stop() { }, get x() { return o.to }, get v() { return 0 } } }
    raf = requestAnimationFrame(pas);
    return { stop() { cancelAnimationFrame(raf); raf = 0 }, get x() { return x }, get v() { return v } };
  }
  // On aniria a parar una cosa llançada amb aquesta velocitat (funció d'Apple, desacceleració 0,998)
  const projecta = (v, d = .998) => (v / 1000) * d / (1 - d);
  // Resistència progressiva passat el límit
  const goma = (o, dim, c = .55) => (o * dim * c) / (dim + c * Math.abs(o));

  // ---------- 1. Pastilla de selecció que llisca (pestanyes de projecte, control segmentat de Gent, #nav); el menú lateral i la barra del mòbil fan servir estira() ----------
  const ULT = {}; // última posició de cada pastilla, per continuar des d'allà quan la llista es torna a pintar
  function pastilla(cont, clau, sel) {
    const on = cont.querySelector(sel); let p = cont.querySelector(":scope>.selp");
    if (!on || !on.offsetParent) { if (p) p.style.opacity = 0; return }
    if (getComputedStyle(cont).position === "static") cont.style.position = "relative";
    const r = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const nova = !p;
    if (nova) { p = document.createElement("i"); p.className = "selp"; cont.prepend(p); cont.classList.add("has-selp"); p._s = {} }
    p.style.opacity = 1;
    const de = p._cur || ULT[clau] || r, cur = p._cur = { ...de };
    const pinta = () => { p.style.transform = `translate(${cur.x}px,${cur.y}px)`; p.style.width = cur.w + "px"; p.style.height = cur.h + "px"; ULT[clau] = { ...cur } };
    pinta();
    for (const k of ["x", "y", "w", "h"]) {
      const vell = p._s[k], v0 = vell ? vell.v : 0; vell && vell.stop();       // interrompre: es continua amb la velocitat que portava
      if (Math.abs(cur[k] - r[k]) < .5) { cur[k] = r[k]; continue }
      p._s[k] = molla({ from: cur[k], to: r[k], v: v0, response: .38, damping: .86, onUpdate: x => { cur[k] = x; pinta() } });
    }
    pinta();
  }
  // Pastilla que s'estira (barra inferior del mòbil, apple.css §13, i menú lateral, §14): les dues vores de l'eix del moviment
  // van amb molles diferents (la del davant més ràpida) perquè s'estiri mentre viatja i s'encongeixi en arribar, com el vidre
  // d'iOS 26; la icona de la nova triada fa un petit bot (.pop). eix "x" o "y" (en vertical la vora del darrere és una mica més lenta i més esmorteïda, .4/.86, perquè no s'estiri massa en salts llargs); pad = px de més a cada costat de l'eix.
  function estira(cont, clau, sel, eix, pad) {
    const on = cont.querySelector(sel); let p = cont.querySelector(":scope>.selp");
    if (!on || !on.offsetParent) { if (p) p.style.opacity = 0; return }
    if (getComputedStyle(cont).position === "static") cont.style.position = "relative";
    const h = eix === "x";
    const r = h ? { A: on.offsetLeft - pad, B: on.offsetLeft + on.offsetWidth + pad, c: on.offsetTop, s: on.offsetHeight }
                : { A: on.offsetTop - pad, B: on.offsetTop + on.offsetHeight + pad, c: on.offsetLeft, s: on.offsetWidth };
    if (!p) { p = document.createElement("i"); p.className = "selp"; cont.prepend(p); cont.classList.add("has-selp"); p._s = {} }
    p.style.opacity = 1;
    if (p._on && p._on !== on) { clearTimeout(p._t); cont.querySelectorAll(".pop").forEach(b => b.classList.remove("pop")); void on.offsetWidth; on.classList.add("pop"); p._t = setTimeout(() => on.classList.remove("pop"), 440) }
    p._on = on;
    const cur = p._cur = p._cur && "A" in p._cur ? p._cur : { ...(ULT[clau] && "A" in ULT[clau] ? ULT[clau] : r) };
    const pinta = () => {
      const a = cur.A, l = Math.max(0, cur.B - cur.A);
      p.style.transform = h ? `translate(${a}px,${r.c}px)` : `translate(${r.c}px,${a}px)`;
      p.style.width = (h ? l : r.s) + "px"; p.style.height = (h ? r.s : l) + "px"; ULT[clau] = { ...cur };
    };
    const enda = r.B > cur.B + .5, enrere = r.A < cur.A - .5;
    for (const k of ["A", "B"]) {
      const vell = p._s[k], v0 = vell ? vell.v : 0; vell && vell.stop();
      if (Math.abs(cur[k] - r[k]) < .5) { cur[k] = r[k]; continue }
      const davant = (k === "B" && enda) || (k === "A" && enrere);
      p._s[k] = molla({ from: cur[k], to: r[k], v: v0, response: davant ? .28 : h ? .36 : .4, damping: davant ? .8 : h ? .84 : .86, onUpdate: x => { cur[k] = x; pinta() } });
    }
    pinta();
  }
  function totes() {
    const bb = document.querySelector(".bbar"); bb && estira(bb, "bbar", ":scope>button.on", "x", 6);
    const nav = document.getElementById("hubnav"); nav && estira(nav, "nav", ":scope>button.on", "y", 0);
    document.querySelectorAll(".ptabs").forEach(c => pastilla(c, "ptabs", ":scope>.t.on"));
    document.querySelectorAll("#subnav .seg").forEach(c => pastilla(c, "seg", ":scope>.t.on"));
    document.querySelectorAll("#nav").forEach(c => pastilla(c, "gnav", ":scope>.t.on"));
  }
  let pend = 0;
  const aviat = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; totes() }) };
  // Només es recalcula quan canvia alguna cosa dels menús o de les pestanyes (abans, a qualsevol canvi de la pàgina: el reproductor,
  // el calendari… i a cada pas es forçava el càlcul de la pàgina sencera; en iPhone feia anar a batzegades el canvi de secció; 13 des. 2026)
  const MEN = ".bbar,#hubnav,.ptabs,#subnav,#nav";
  const toca = m => {
    const t = m.target; if (t.nodeType !== 1 || t.classList.contains("selp")) return false;
    if (m.type === "attributes") {
      if (t === document.body) return true; // menu, trtfocus… poden mostrar o amagar el menú
      if (m.attributeName === "hidden") return !!(t.closest(MEN) || t.querySelector(MEN));
      if (!t.closest(MEN)) return false;
      const a = new Set((m.oldValue || "").split(/\s+/)), b = new Set(t.classList); a.delete("pop"); b.delete("pop"); a.delete(""); // el bot de la icona no compta
      return a.size !== b.size || [...a].some(c => !b.has(c));
    }
    return !!(t.closest(MEN) || t.querySelector(MEN) || [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches(MEN) || n.querySelector(MEN))));
  };
  new MutationObserver(ms => { if (ms.some(toca)) aviat() })
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"], attributeOldValue: true });
  addEventListener("resize", () => { for (const k in ULT) delete ULT[k]; document.querySelectorAll(".selp").forEach(p => { p._cur = null }); aviat() });

  // ---------- 2. Barra d'eines: vidre només quan hi ha contingut per sota ----------
  const hdr = document.querySelector(".hdr");
  const sota = () => hdr && hdr.classList.toggle("sota", scrollY > 4);
  addEventListener("scroll", sota, { passive: true }); sota();

  // ---------- 3. Fitxes: entren i surten pel mateix costat, es poden arrossegar per tancar ----------
  const mobil = () => innerWidth <= 600;
  const eix = () => mobil() ? "Y" : "X";
  function fitxa(ov) {
    const sh = ov.querySelector(".sheet"); if (!sh) return;
    let anim = null, pos = 0, tancant = false;
    const mida = () => eix() === "X" ? sh.offsetWidth + 20 : sh.offsetHeight + 10;
    const posa = x => { pos = x; sh.style.transform = `translate${eix()}(${x}px)`; ov.style.backgroundColor = `rgba(0,0,0,${(document.documentElement.dataset.tema === "fosc" ? .45 : .18) * Math.min(1, Math.max(0, 1 - x / mida()))})` };
    const a = (to, v, d, fi) => { anim && anim.stop(); anim = molla({ from: pos, to, v, response: .42, damping: d, onUpdate: posa, onDone: () => { anim = null; fi && fi() } }) };
    // obrir: quan perd «hidden»
    new MutationObserver(() => {
      if (ov.hidden) { anim && anim.stop(); anim = null; tancant = false; sh.style.transform = ""; ov.style.backgroundColor = ""; ov.style.pointerEvents = ""; return }
      if (tancant) return;
      posa(mida()); a(0, 0, 1);
    }).observe(ov, { attributes: true, attributeFilter: ["hidden"] });
    // tancar amb animació i després el tancament de sempre
    const tanca = (v = 0) => {
      if (tancant) return; tancant = true; ov.style.pointerEvents = "none";
      const b = ov.querySelector('[data-k="cerrar"],[data-a="x"]');
      a(mida(), v, 1, () => { ov._deixa = 1; b ? b.click() : (ov.hidden = true); ov._deixa = 0; tancant = false; ov.style.pointerEvents = "" });
    };
    ov.addEventListener("click", e => {
      if (ov._deixa || RM.matches) return;
      if (e.target === ov || (e.target.closest && e.target.closest('.sheet>.top [data-k="cerrar"],.sheet>.top [data-a="x"]'))) { e.preventDefault(); e.stopImmediatePropagation(); tanca() }
    }, true);
    addEventListener("keydown", e => { if (e.key === "Escape" && !ov.hidden && ov.id === "hsh" && !RM.matches && !document.querySelector(".hdlg,.hmenu")) { e.preventDefault(); e.stopImmediatePropagation(); tanca() } }, true);
    // arrossegar des de la barra de dalt
    let drag = null;
    sh.addEventListener("pointerdown", e => {
      const top = e.target.closest(".sheet>.top"); if (!top || e.target.closest("button,input,select,a")) return;
      anim && anim.stop(); anim = null;
      drag = { id: e.pointerId, o: (eix() === "X" ? e.clientX : e.clientY) - pos, h: [] }; top.setPointerCapture(e.pointerId);
    });
    sh.addEventListener("pointermove", e => {
      if (!drag || e.pointerId !== drag.id) return;
      const c = eix() === "X" ? e.clientX : e.clientY; let x = c - drag.o;
      if (x < 0) x = goma(x, mida(), .2); // cap a dins: resistència
      posa(x); drag.h.push([performance.now(), c]); if (drag.h.length > 6) drag.h.shift();
    });
    const deixa = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const h = drag.h; drag = null; let v = 0;
      if (h.length > 1) { const [t0, c0] = h[0], [t1, c1] = h[h.length - 1]; v = t1 > t0 ? (c1 - c0) / (t1 - t0) * 1000 : 0 }
      const fi = pos + projecta(v);
      if (fi > mida() * .45) tanca(v); else a(0, v, .82); // si s'hi ha llançat, un petit rebot; si no, torna sense rebot
    };
    sh.addEventListener("pointerup", deixa); sh.addEventListener("pointercancel", deixa);
  }
  const prepara = () => { for (const id of ["hsh", "sh"]) { const ov = document.getElementById(id); if (ov && !ov._apple) { ov._apple = 1; fitxa(ov) } } };
  prepara(); new MutationObserver(prepara).observe(document.body, { childList: true });


  // ---------- 4. Color d'accent (Configuració → Aspecte). Es desa al hub (ajust:aparenca) i a l'aparell (hub-accent) ----------
  const ACC = [["blau", "Blau", "#0071e3"], ["grafit", "Grafit", "#1d1d1f"], ["porpra", "Porpra", "#8944ab"], ["taronja", "Taronja", "#e8590c"], ["vermell", "Vermell fosc", "#b3261e"]];
  const actual = () => document.documentElement.dataset.accent || "blau";
  function aplica(a) {
    if (!ACC.some(x => x[0] === a)) a = "blau";
    if (a === "blau") delete document.documentElement.dataset.accent; else document.documentElement.dataset.accent = a;
    try { localStorage.setItem("hub-accent", a) } catch (e) { }
    document.querySelectorAll(".accw button").forEach(b => { b.classList.toggle("on", b.dataset.accent === a); b.setAttribute("aria-pressed", b.dataset.accent === a) });
    document.querySelectorAll(".accw .accn").forEach(n => n.textContent = nom());
    document.querySelectorAll('.card[data-t="Color d\'accent"] [data-res]').forEach(r => r.textContent = nom());
    document.querySelectorAll(".cfgi").forEach(i => { const b = i.querySelector("b"), sm = i.querySelector("small"); if (b && sm && b.textContent.trim() === "Color d'accent") sm.textContent = nom() });
  }
  const nom = () => (ACC.find(x => x[0] === actual()) || ACC[0])[1] + "";
  window.APPLE = {
    nom,
    panell: () => `<p class="em" style="margin-top:0">El color dels botons, dels enllaços, de les seleccions i de la secció on ets. Blau és el d'Apple.</p>
      <div class="accw" role="group" aria-label="Color d'accent">${ACC.map(([k, n, c]) => `<button type="button" data-accent="${k}" class="${k === actual() ? "on" : ""}" aria-pressed="${k === actual()}" title="${n}" style="--c:${c}"><i></i><span>${n}</span></button>`).join("")}</div>`
  };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".accw button[data-accent]"); if (!b) return;
    aplica(b.dataset.accent);
    window.H && H.put({ id: "ajust:aparenca", accent: b.dataset.accent }, 1);
  });
  // el que hi hagi desat al hub mana (així el mòbil i l'ordinador van iguals)
  setTimeout(() => { try { window.H && H.col("ajust").then(l => { const d = (l || []).find(x => x.id === "ajust:aparenca"); if (d && d.accent && d.accent !== actual()) aplica(d.accent) }).catch(() => { }) } catch (e) { } }, 300);
})();
// Cartells que s'encongeixen en posar-hi el dit (13 des. 2026): en tàctil, :active es perd quan comença el scroll; la classe .prem es queda fins que s'aixeca el dit
(() => {
  let on = null;
  const fi = () => { if (on) { on.classList.remove("prem"); on = null } };
  const ini = e => { fi(); const c = e.target.closest && e.target.closest(".pcar"); if (c) { on = c; c.classList.add("prem") } };
  document.addEventListener("touchstart", ini, { passive: true, capture: true });
  ["touchend", "touchcancel"].forEach(t => document.addEventListener(t, fi, { passive: true, capture: true }));
  document.addEventListener("mousedown", e => { if (e.button === 0) ini(e) }, true);
  addEventListener("mouseup", fi, true); addEventListener("blur", fi);
})();
