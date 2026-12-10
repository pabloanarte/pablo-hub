// La cançó d'un videoclip, al Resum del projecte (window.CAN). Reproductor propi amb la forma d'ona.
// Dades: p.canco {id, nom, tipo, size, dur, ones:[0–100 × 120]}; l'àudio va al magatzem (/api/archivo, màx. 25 MB).
// La forma d'ona es calcula un sol cop en pujar-la (Web Audio) i es desa amb el projecte, per no haver de baixar l'arxiu per veure-la.
// L'àudio és un sol element per a tot el hub: si el Resum es torna a pintar, la cançó continua sonant.
window.CAN = (() => {
  const E = H.E, N = 120;
  const au = new Audio(); au.preload = "metadata";
  let pid = "", raf = 0;
  const es = p => p && p.categoria === "Videoclip";
  // la cançó, si encara hi és (si era un arxiu del projecte i s'ha esborrat des d'Arxius, ja no)
  const cc = p => p && p.canco && !(p.canco.deArxius && !(p.archivos || []).some(a => a.id === p.canco.id)) ? p.canco : null;
  const mm = s => { s = Math.max(0, Math.floor(+s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
  // forma d'ona per pintar
  const barres = ones => { const o = ones && ones.length ? ones : Array(N).fill(30), M = 180, r = []; for (let i = 0; i < M; i++) { const x = i * (o.length - 1) / (M - 1), a = Math.floor(x), f = x - a; r.push(o[a] * (1 - f) + (o[a + 1] ?? o[a]) * f) } return r.map((v, i) => Math.round(16 + .84 * ((r[i - 1] ?? v) * .25 + v * .5 + (r[i + 1] ?? v) * .25))) }; // 180 barres fines (interpolades i suavitzades)
  // nom de la cançó sense extensió ni guions baixos
  const net = n => String(n || "Cançó").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  const mida = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1).replace(".", ",") + " MB";
  const ICP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`, ICS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>`;

  // forma d'ona: 120 barres (0–100) a partir de l'arxiu
  async function ones(file) {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return { ones: [], dur: 0 };
      const cx = new C(), buf = await new Promise((ok, ko) => { const p = cx.decodeAudioData(file, ok, ko); p && p.then && p.then(ok, ko) });
      const ch = buf.getChannelData(0), ch2 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null, pas = Math.floor(ch.length / N) || 1, out = [];
      for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = i * pas; j < (i + 1) * pas && j < ch.length; j += 16) { const v = ch2 ? (Math.abs(ch[j]) + Math.abs(ch2[j])) / 2 : Math.abs(ch[j]); s += v * v; n++ } out.push(Math.sqrt(s / (n || 1))) }
      const max = Math.max(...out) || 1; cx.close && cx.close();
      return { ones: out.map(v => Math.max(4, Math.round(Math.pow(v / max, .8) * 100))), dur: Math.round(buf.duration) };
    } catch (e) { return { ones: [], dur: 0 } }
  }


  // ---------- marques i desglossament ----------
  // p.canco.marques [{id, t (segons, 1 decimal), text}]; cada marca obre un tram que s'acaba a la següent (o al final de la cançó)
  const durDe = c => (pid && c && au.src.endsWith("/api/archivo/" + c.id) && au.duration && isFinite(au.duration)) ? au.duration : (c && c.dur) || 0;
  const mrq = c => ((c && c.marques) || []).slice().sort((a, b) => a.t - b.t);
  function trams(c) {
    const m = mrq(c), D = durDe(c), r = m.map((x, i) => ({ ...x, fi: i < m.length - 1 ? m[i + 1].t : Math.max(D, x.t) }));
    if (m.length && m[0].t >= 2) r.unshift({ id: "_ini", t: 0, fi: m[0].t, text: "", ini: 1 });
    return r;
  }
  const dura = (a, b) => { const s = Math.round(b) - Math.round(a); return s < 60 ? s + " s" : mm(s) };
  // «1:10», «1:10,5», «70», «1.10» → segons
  // «1:10», «1.10», «1,10», «1'10» → 70 s (dues xifres darrere el separador = segons); «70» o «70,5» → segons
  const llegeixT = v => { v = String(v || "").trim(); const m = v.match(/^(\d+)[:.,'](\d{2})(?:[.,](\d))?$/); if (m) return +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 10 : 0); v = v.replace(",", "."); return /^\d+(\.\d+)?$/.test(v) ? +v : NaN };
  const mr = s => mm(Math.round(+s || 0)); // moment d'una marca, arrodonit
  const ticks = c => { const D = durDe(c); return D ? mrq(c).map(m => `<span class="cncm" data-m="${E(m.id)}" style="left:${Math.min(100, m.t / D * 100).toFixed(3)}%" title="${E(mr(m.t) + (m.text ? " · " + m.text : ""))}"></span>`).join("") : "" };
  function llista(c) {
    const t = trams(c);
    if (!t.length) return `<p class="em cncl0">Prem «Marcar» (o la tecla M) als moments clau mentre l'escoltes: quan puja la cançó, quan surt de casa… Cada marca obre un tram del desglossament.</p>`;
    return `<div class="cnclh"><small>Desglossament de la cançó</small><span class="em">${t.filter(x => !x.ini).length} ${t.filter(x => !x.ini).length === 1 ? "marca" : "marques"}</span></div>
      <div class="cnclr">${t.map((x, i) => `<div class="cncrw${x.ini ? " ini" : ""}" data-m="${E(x.id)}" data-a="${x.t}" data-b="${x.fi}">
        <button class="cncrp" data-cnc="des" data-t="${x.t}" aria-label="Escoltar des de ${mr(x.t)}">${ICP}</button>
        ${x.ini ? `<span class="cncti">0:00</span>` : `<input class="cncti" data-cncm="t" value="${mr(x.t)}" aria-label="Moment de la marca">`}
        <span class="cncdu">fins a ${mr(x.fi)}<i>${dura(x.t, x.fi)}</i></span>
        ${x.ini ? `<span class="cnctx em">Inici (abans de la primera marca)</span>` : `<input class="cnctx" data-cncm="text" aria-label="Què passa en aquest tram" value="${E(x.text || "")}" placeholder="${matchMedia("(max-width:600px)").matches ? "Què passa aquí?" : "Què passa aquí? (puja la cançó, surt de casa…)"}">`}
        ${x.ini ? `<span></span>` : `<button class="x" data-cnc="esm" aria-label="Treure la marca">×</button>`}</div>`).join("")}</div>
      <div class="ls cncex">${R.selLang()}<button class="t" data-cnc="copia">Copiar</button><button class="t" data-cnc="pdf">PDF</button><button class="t" data-cnc="xls">Excel</button><button class="t" data-cnc="gt">Al guió tècnic</button></div>`;
  }
  const TX = { ca: { tit: "Desglossament de la cançó", de: "Des de", fi: "Fins a", du: "Durada", nota: "Què passa", ini: "Inici" }, es: { tit: "Desglose de la canción", de: "Desde", fi: "Hasta", du: "Duración", nota: "Qué pasa", ini: "Inicio" }, en: { tit: "Song breakdown", de: "From", fi: "To", du: "Length", nota: "What happens", ini: "Intro" } };
  const tx = () => TX[R.lang()] || TX.ca;
  const txt = x => x.ini ? tx().ini : x.text || "";
  function pintaMarques(b, p) {
    if (!b) return; const c = cc(p); if (!c) return;
    const k = b.querySelector(".cncmk"); if (k) k.innerHTML = ticks(c);
    const l = b.querySelector(".cncl"); if (l) l.innerHTML = llista(c);
    ara(b);
  }
  // el tram que sona ara, ressaltat
  function ara(b) { const t = au.currentTime, son = pid && !au.paused; b.querySelectorAll(".cncrw").forEach(r => r.classList.toggle("ara", !!son && t >= +r.dataset.a && t < +r.dataset.b)) }
  async function exporta(k, p) {
    const c = cc(p), t = trams(c), T = tx(), tit = p.titulo || "", cn = net(c.nom);
    if (k === "copia") { const s = T.tit + (tit ? " · " + tit : "") + "\n" + cn + "\n\n" + t.map(x => `${mr(x.t)}–${mr(x.fi)} (${dura(x.t, x.fi)})${txt(x) ? " · " + txt(x) : ""}`).join("\n"); try { await navigator.clipboard.writeText(s); H.toast("Copiat") } catch (e) { H.toast("No s'ha pogut copiar") } return }
    if (k === "pdf") return R.pdf(`<div style="font:11px -apple-system,Helvetica,Arial,sans-serif;color:#000"><h1 style="font-size:18px;margin:0 0 2px">${E(T.tit)}${tit ? " · " + E(tit) : ""}</h1><p style="margin:0 0 14px;color:#555">${E(cn)} · ${mm(durDe(c))}</p>
      <table style="width:100%;border-collapse:collapse"><thead><tr>${["#", T.de, T.fi, T.du, T.nota].map((h, i) => `<th style="text-align:${i < 4 ? "center" : "left"};background:#cfe2f3;border:1px solid #bbb;padding:5px 6px;font-size:10px">${E(h)}</th>`).join("")}</tr></thead><tbody>
      ${t.map((x, i) => `<tr>${[i + 1, mr(x.t), mr(x.fi), dura(x.t, x.fi)].map(v => `<td style="text-align:center;border:1px solid #ccc;padding:6px;white-space:nowrap;font-variant-numeric:tabular-nums">${v}</td>`).join("")}<td style="border:1px solid #ccc;padding:6px;width:62%">${E(txt(x))}</td></tr>`).join("")}</tbody></table></div>`, false);
    if (k === "xls") return R.excel(T.tit + (tit ? " " + tit : ""), [{ nombre: T.tit, titulo: (T.tit + (tit ? " · " + tit : "")).toUpperCase(), sub: [cn + " · " + mm(durDe(c))], vertical: 1, cols: [{ l: "#", w: 6 }, { l: T.de, w: 10 }, { l: T.fi, w: 10 }, { l: T.du, w: 10 }, { l: T.nota, w: 60, izq: 1 }], filas: t.map((x, i) => ({ celdas: [i + 1, mr(x.t), mr(x.fi), dura(x.t, x.fi), txt(x)] })) }]);
    if (k === "gt") return alGT(p, c, t);
  }
  // Al guió tècnic: un tram = una escena (amb un pla buit). Si ja n'hi ha un de fet des de la cançó, s'hi afegeixen els trams nous i es posen al dia els temps.
  async function alGT(p, c, t) {
    if (!window.GT) return;
    const sin = x => `${mr(x.t)}–${mr(x.fi)}${txt(x) ? " · " + txt(x) : ""}`;
    const esc = x => ({ id: R.uid(), num: "", intext: "", lugar: "", sinopsis: sin(x), mrc: x.id, mrcTxt: sin(x), planos: [{ id: R.uid(), num: "1", set: "" }] });
    const g = (await H.col("gt")).find(x => x.canco === p.id);
    if (!g) { const l = t.map(esc); l.forEach((e, i) => e.num = String(i + 1)); return GT.nou(l, "Guió tècnic · " + (p.titulo || net(c.nom)), p.id, "", { canco: p.id }) }
    let nous = 0, act = 0; const seguits = g.escenas.every((e, i) => String(e.num) === String(i + 1)); // si estaven numerades 1, 2, 3… es tornen a numerar
    t.forEach((x, i) => {
      const e = g.escenas.find(y => y.mrc === x.id);
      if (e) { if (e.sinopsis === e.mrcTxt && e.sinopsis !== sin(x)) { e.sinopsis = sin(x); act++ } e.mrcTxt = sin(x); return }
      let pos = -1; for (let q = i - 1; q >= 0 && pos < 0; q--) pos = g.escenas.findIndex(y => y.mrc === t[q].id);
      const n = esc(x); n.num = String((pos >= 0 ? +g.escenas[pos].num || pos + 1 : 0) + 1); g.escenas.splice(pos + 1, 0, n); nous++;
    });
    if (nous && seguits) g.escenas.forEach((e, i) => e.num = String(i + 1));
    await H.put(g, 1); hubShow("guiones"); await GT.abrir(g.id);
    H.toast(nous || act ? [nous && nous + (nous === 1 ? " tram nou" : " trams nous"), act && act + (act === 1 ? " tram posat al dia" : " trams posats al dia")].filter(Boolean).join(" · ") : "El guió tècnic ja tenia tots els trams");
  }
  async function marca(p, focus) {
    const c = cc(p); if (!c) return; carrega(p);
    const t = Math.round((au.currentTime || 0) * 10) / 10, ja = (c.marques || []).find(m => Math.abs(m.t - t) < .5), b = box();
    const m = ja || { id: R.uid(), t, text: "" }; if (!ja) c.marques = (c.marques || []).concat(m);
    pintaMarques(b, p); H.put(p);
    const r = b && b.querySelector(`.cncrw[data-m="${CSS.escape(m.id)}"]`); if (r) { r.classList.remove("nova"); void r.offsetWidth; r.classList.add("nova"); if (focus) { const i = r.querySelector('[data-cncm="text"]'); i.focus(); if (ja) i.select() } }
    if (!focus) H.toast(ja ? "Ja hi ha una marca a " + mm(ja.t) : "Marca a " + mm(t));
  }

  function card(p) {
    const c = cc(p), auds = (p.archivos || []).filter(a => /^audio\//.test(a.tipo || ""));
    if (!c) return `<div class="card cnc cncbuit" style="grid-column:1/-1"><h3>Cançó</h3>
      <p class="em" style="margin:0 0 12px">Puja la cançó del videoclip per escoltar-la des d'aquí (MP3, WAV, M4A… fins a 25 MB).</p>
      <div class="ls" style="align-items:center"><label class="b" style="cursor:pointer">Pujar la cançó<input type="file" accept="audio/*,.mp3,.wav,.m4a,.aif,.aiff,.flac" data-cnc="puja" hidden></label>
      ${auds.map(a => `<button class="b2" data-cnc="usa" data-id="${E(a.id)}">Fer servir «${E(a.nombre)}»</button>`).join("")}</div></div>`;
    const o = barres(c.ones), bs = o.map(v => `<i style="height:${v}%"></i>`).join("");
    return `<div class="card cnc" style="grid-column:1/-1" data-pid="${E(p.id)}">
      <div class="cnch">
        <div class="cnct"><small>Cançó</small><b title="${E(c.nom)}">${E(net(c.nom))}</b></div>
        <span class="cncd"><span data-cnc="t">0:00</span><i>/</i><span data-cnc="dur">${mm(c.dur)}</span></span>
        <details class="cncmes"><summary aria-label="Més opcions">···</summary><div>
          <label class="t" style="cursor:pointer">Canviar la cançó<input type="file" accept="audio/*,.mp3,.wav,.m4a,.aif,.aiff,.flac" data-cnc="puja" hidden></label>
          <a class="t" href="/api/archivo/${E(c.id)}" download="${E(c.nom || "canco")}">Descarregar${c.size ? " · " + mida(c.size) : ""}</a>
          <button class="t" data-cnc="treu" style="color:#ff3b30">Treure</button></div></details>
      </div>
      <div class="cncr">
        <button class="cncp" data-cnc="play" aria-label="Reproduir">${ICP}</button>
        <div class="cncw" data-cnc="ona" style="--p:0;--h:0" role="slider" tabindex="0" aria-label="Posició de la cançó" aria-valuemin="0" aria-valuemax="${Math.round(c.dur || 0)}" aria-valuenow="0">
          <div class="cncb">${bs}</div><div class="cncb cncg" aria-hidden="true">${bs}</div><div class="cncb cncf" aria-hidden="true">${bs}</div><span class="cncph"></span>
          <div class="cncmk">${ticks(c)}</div>
        </div>
        <button class="b2 cncmb" data-cnc="marca" aria-label="Marcar" title="Posar una marca on sona ara (tecla M)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h2v18H6zM9 4h10l-2.5 4L19 12H9z"/></svg><span>Marcar</span></button>
      </div>
      <div class="cncl">${llista(c)}</div></div>`;
  }

  // ---------- reproductor ----------
  const box = () => document.querySelector(`#s-projecte .cnc[data-pid="${CSS.escape(pid)}"]`);
  function pintaEstat() {
    const b = box(); if (!b) return;
    const d = au.duration && isFinite(au.duration) ? au.duration : 0, f = d ? au.currentTime / d : 0;
    b.querySelector(".cncw").style.setProperty("--p", f.toFixed(4));
    b.querySelector('[data-cnc="t"]').textContent = mm(au.currentTime);
    if (d) b.querySelector('[data-cnc="dur"]').textContent = mm(d);
    const w = b.querySelector(".cncw"); w.setAttribute("aria-valuenow", Math.round(au.currentTime)); w.setAttribute("aria-valuetext", mm(au.currentTime));
    const pl = b.querySelector(".cncp"), son = !au.paused; pl.innerHTML = son ? ICS : ICP; pl.setAttribute("aria-label", son ? "Pausa" : "Reproduir"); b.classList.toggle("sona", son); ara(b);
  }
  const bucle = () => { pintaEstat(); if (!au.paused) raf = requestAnimationFrame(bucle) };
  au.addEventListener("ended", () => { au.currentTime = 0 }); // en acabar, torna al principi
  ["play", "pause", "ended", "loadedmetadata", "seeked"].forEach(t => au.addEventListener(t, () => { cancelAnimationFrame(raf); bucle() }));
  au.addEventListener("error", () => { if (au.src && pid) H.toast("No s'ha pogut carregar la cançó") });
  function carrega(p) { const src = "/api/archivo/" + p.canco.id; if (pid !== p.id || !au.src.endsWith(src)) { au.pause(); pid = p.id; au.src = src } }
  const salta = (b, x) => { const w = b.querySelector(".cncw"), r = w.getBoundingClientRect(), d = au.duration && isFinite(au.duration) ? au.duration : 0; if (!d) return; au.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * d; pintaEstat() };

  // després de pintar el Resum
  function ajusta(el, p) {
    if (!es(p) || !cc(p)) { if (pid === (p && p.id)) { au.pause(); au.removeAttribute("src"); pid = "" } return }
    if (pid !== p.id) { au.pause(); pid = p.id; au.src = "/api/archivo/" + p.canco.id }
    pintaEstat();
  }
  document.addEventListener("click", e => document.querySelectorAll(".cncmes[open]").forEach(d => { if (!d.contains(e.target) || e.target.closest(".cncmes>div .t:not(label)")) d.open = false }));
  // deixar de sonar en sortir del projecte
  addEventListener("hub-sec", () => setTimeout(() => { if (pid && H.pj() !== pid && !au.paused) au.pause() }, 0));

  function connecta(el, doc, repinta) {
    let arr = null;
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-cnc]"); if (!b || !b.closest(".cnc")) return;
      const k = b.dataset.cnc, p = await doc(); if (!p) return;
      if (k === "play") { carrega(p); if (au.paused) au.play().catch(() => H.toast("No s'ha pogut reproduir")); else au.pause(); return }
      if (k === "marca") return marca(p, au.paused || pid !== p.id); // sonant, no s'entra a la nota (així la tecla M continua marcant)
      if (k === "des") { carrega(p); const go = () => { au.currentTime = +b.dataset.t; au.play().catch(() => { }); pintaEstat() }; au.readyState >= 1 ? go() : au.addEventListener("loadedmetadata", go, { once: true }); return }
      if (k === "esm") { const id = b.closest(".cncrw").dataset.m; p.canco.marques = (p.canco.marques || []).filter(m => m.id !== id); pintaMarques(box(), p); H.put(p); return }
      if (["copia", "pdf", "xls", "gt"].includes(k)) return exporta(k, p);
      if (k === "usa") { const a = (p.archivos || []).find(x => x.id === b.dataset.id); if (!a) return; H.toast("Llegint la cançó…"); let w = { ones: [], dur: 0 }; try { w = await ones(await (await fetch("/api/archivo/" + a.id)).arrayBuffer()) } catch (er) { } p.canco = { id: a.id, nom: a.nombre, tipo: a.tipo, size: a.size, dur: w.dur, ones: w.ones, deArxius: 1, ...(p.canco && p.canco.marques ? { marques: p.canco.marques } : {}) }; await H.put(p, 1); return repinta() }
      if (k === "treu") {
        if (!await H.confirma("Treure la cançó d'aquest videoclip?" + ((p.canco.marques || []).length ? " També se n'aniran les marques del desglossament." : ""), { ok: "Treure", perill: 1 })) return;
        const c = p.canco; au.pause(); au.removeAttribute("src"); pid = ""; delete p.canco;
        if (c && !c.deArxius && !(p.archivos || []).some(a => a.id === c.id)) H.api("DELETE", "archivo/" + c.id).catch(() => { });
        await H.put(p, 1); return repinta();
      }
    });
    el.addEventListener("input", async e => {
      const t = e.target; if (t.dataset.cncm !== "text") return; const p = await doc(), m = p && cc(p) && (p.canco.marques || []).find(x => x.id === t.closest(".cncrw").dataset.m); if (!m) return;
      m.text = t.value; H.put(p); const k = box() && box().querySelector(`.cncm[data-m="${CSS.escape(m.id)}"]`); k && (k.title = mr(m.t) + (m.text ? " · " + m.text : ""));
    });
    el.addEventListener("focusin", e => { if (e.target.dataset && e.target.dataset.cncm === "t") e.target.dataset.v = e.target.value });
    el.addEventListener("keydown", e => { const t = e.target; if (t.dataset && t.dataset.cncm && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); if (e.key === "Escape" && t.dataset.cncm === "t" && t.dataset.v != null) t.value = t.dataset.v; t.blur() } });
    el.addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.cncm === "t") { const p = await doc(), c = p && cc(p), m = c && (c.marques || []).find(x => x.id === t.closest(".cncrw").dataset.m); if (!m) return; const v = llegeixT(t.value), D = durDe(c); if (isNaN(v) || v < 0 || (D && v > D)) { t.value = mr(m.t); return H.toast("Escriu el moment com 1:10 o 1.10") } const nv = Math.round(v * 10) / 10, ja = c.marques.find(x => x !== m && Math.abs(x.t - nv) < .5); if (ja) { t.value = mr(m.t); return H.toast("Ja hi ha una marca a " + mr(ja.t)) } m.t = nv; H.put(p); return pintaMarques(box(), p) }
      if (t.dataset.cnc !== "puja" || !t.files.length) return;
      const f = t.files[0], p = await doc(); if (!p) return;
      if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|aiff?|flac|aac|ogg)$/i.test(f.name)) return H.toast("Ha de ser un arxiu d'àudio");
      if (f.size > 25 * 1024 * 1024) return H.toast("Passa de 25 MB. Prova amb un MP3.");
      H.toast("Pujant " + f.name + "…");
      try {
        const [a, w] = await Promise.all([H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f), f.arrayBuffer().then(ones)]);
        const vella = p.canco; if (vella && !vella.deArxius && !(p.archivos || []).some(x => x.id === vella.id)) H.api("DELETE", "archivo/" + vella.id).catch(() => { });
        if (pid === p.id) { au.pause(); pid = "" }
        p.canco = { id: a.id, nom: a.nombre || f.name, tipo: a.tipo || f.type, size: a.size || f.size, dur: w.dur, ones: w.ones, ...(vella && vella.marques ? { marques: vella.marques } : {}) }; // les marques es queden (p. ex. un màster nou de la mateixa cançó)
        await H.put(p, 1); H.toast("Cançó pujada"); repinta();
      } catch (er) { H.toast(er && er.error === "sin-archivos" ? "Falta el magatzem d'arxius" : er && er.offline ? "Sense connexió: puja-la quan tornis a tenir xarxa" : "No s'ha pogut pujar") }
    });
    // saltar: clic o arrossegar per la forma d'ona; fletxes ± 5 s, Espai per reproduir/aturar
    el.addEventListener("pointerdown", async e => {
      const w = e.target.closest(".cncw"); if (!w) return; const b = w.closest(".cnc"); arr = b; try { w.setPointerCapture(e.pointerId) } catch (er) { }
      const p = await doc(); if (!p || !p.canco) return; carrega(p);
      const tk = e.target.closest(".cncm"), m = tk && (p.canco.marques || []).find(x => x.id === tk.dataset.m);
      if (m) arr = null;
      const fes = () => { if (m) { au.currentTime = m.t; pintaEstat() } else salta(b, e.clientX) }; if (au.readyState >= 1) fes(); else au.addEventListener("loadedmetadata", fes, { once: true });
    });
    el.addEventListener("pointermove", e => { if (arr && e.buttons) salta(arr, e.clientX); const w = e.target.closest && e.target.closest(".cncw"); if (w) { const r = w.getBoundingClientRect(); w.style.setProperty("--h", Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)).toFixed(4)) } });
    el.addEventListener("pointerup", () => { arr = null });
    el.addEventListener("keydown", async e => {
      const w = e.target.closest && e.target.closest(".cncw"); if (!w || ![" ", "Enter", "ArrowRight", "ArrowLeft", "Home", "m", "M"].includes(e.key) || ((e.key === "m" || e.key === "M") && (e.metaKey || e.ctrlKey))) return; e.preventDefault();
      if (e.key === "m" || e.key === "M") { e.stopPropagation(); if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; const p = await doc(); return p && marca(p) }
      const p = await doc(); if (!p || !p.canco) return; carrega(p);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { au.currentTime = Math.max(0, au.currentTime + (e.key === "ArrowRight" ? 5 : -5)); pintaEstat() }
      else if (e.key === " " || e.key === "Enter") { au.paused ? au.play().catch(() => { }) : au.pause() }
      else if (e.key === "Home") { au.currentTime = 0; pintaEstat() }
    });
  }
  // tecla M a qualsevol lloc del Resum d'un videoclip (si no s'està escrivint): marca on sona ara
  document.addEventListener("keydown", async e => {
    if ((e.key !== "m" && e.key !== "M") || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target; if (t && (t.closest("input,textarea,select,[contenteditable],.cncw") || t.isContentEditable)) return;
    const b = document.querySelector("#s-projecte:not([hidden]) .cnc[data-pid]"); if (!b) return; e.preventDefault();
    const p = (await H.col("proyecto")).find(x => x.id === b.dataset.pid); if (p && cc(p)) marca(p);
  });
  return { es, card, ajusta, connecta };
})();
