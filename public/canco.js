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

  // ---------- marques, fragments i desglossament ----------
  // p.canco.marques [{id, t (segons, 1 decimal), text}]: moments («aquí surt de casa»). Es poden arrossegar sobre l'ona.
  // p.canco.frags [{id, a, b, nom, color}]: fragments de color que no se solapen («BAR», «CARRER»), a la franja de sota l'ona.
  // Una marca dins un fragment hi pertany (surt a dins al desglossament i és un pla de la seva escena al guió tècnic).
  const COL = ["#ff9f0a", "#30d158", "#64d2ff", "#bf5af2", "#ff375f", "#ffd60a", "#ac8e68", "#5e5ce6"], COLN = ["Taronja", "Verd", "Blau cel", "Lila", "Rosa", "Groc", "Marró", "Indi"];
  const durDe = c => (c && c.dur) || (pid && c && au.src.endsWith("/api/archivo/" + c.id) && au.duration && isFinite(au.duration) ? au.duration : 0);
  const mrq = c => ((c && c.marques) || []).slice().sort((a, b) => a.t - b.t);
  const frs = c => ((c && c.frags) || []).slice().sort((a, b) => a.a - b.a);
  const fragDe = (c, t) => frs(c).find(f => t >= f.a && t < f.b) || null;
  // final d'un tram que comença a t: la marca o vora de fragment següent, o el final de la cançó
  const fiDe = (c, t) => { const D = durDe(c); let fi = Math.max(D, t); mrq(c).forEach(m => { if (m.t > t && m.t < fi) fi = m.t }); frs(c).forEach(f => { if (f.a > t && f.a < fi) fi = f.a; if (f.b > t && f.b < fi) fi = f.b }); return fi };
  // la seqüència del desglossament: inici, fragments (amb les seves marques) i marques soltes, per ordre
  function seq(c) {
    const m = mrq(c), F = frs(c), r = [];
    F.forEach(f => r.push({ k: "f", id: f.id, t: f.a, fi: f.b, f, marks: m.filter(x => x.t >= f.a && x.t < f.b).map(x => ({ ...x, fi: fiDe(c, x.t), f })) }));
    m.filter(x => !F.some(f => x.t >= f.a && x.t < f.b)).forEach(x => r.push({ k: "m", ...x, fi: fiDe(c, x.t) }));
    r.sort((a, b) => a.t - b.t || (a.k === "f" ? -1 : 1));
    if (r.length && r[0].t >= 2) r.unshift({ k: "m", id: "_ini", t: 0, fi: r[0].t, text: "", ini: 1 });
    return r;
  }
  const dura = (a, b) => { const s = Math.round(b) - Math.round(a); return s < 60 ? s + " s" : mm(s) };
  // «1:10», «1.10», «1,10», «1'10» → 70 s (dues xifres darrere el separador = segons); «70» o «70,5» → segons
  const llegeixT = v => { v = String(v || "").trim(); const m = v.match(/^(\d+)[:.,'](\d{2})(?:[.,](\d))?$/); if (m) return +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 10 : 0); v = v.replace(",", "."); return /^\d+(\.\d+)?$/.test(v) ? +v : NaN };
  const mr = s => mm(Math.round(+s || 0)); // moment arrodonit
  const pc = (t, D) => Math.max(0, Math.min(100, t / D * 100)).toFixed(3);
  const ttl = m => mr(m.t) + (m.text ? " · " + m.text : "");
  const ticks = c => { const D = durDe(c); return D ? mrq(c).map(m => `<span class="cncm" data-m="${E(m.id)}" style="left:${pc(m.t, D)}%" title="${E(ttl(m))}"></span>`).join("") : "" };
  const bandes = c => { const D = durDe(c); return D ? frs(c).map(f => `<span data-f="${E(f.id)}" style="left:${pc(f.a, D)}%;width:${(pc(f.b, D) - pc(f.a, D)).toFixed(3)}%;--fc:${E(f.color || COL[0])}"></span>`).join("") : "" };
  const franja = c => { const D = durDe(c); return D ? frs(c).map(f => `<div class="cncfg" data-f="${E(f.id)}" style="left:${pc(f.a, D)}%;width:${(pc(f.b, D) - pc(f.a, D)).toFixed(3)}%;--fc:${E(f.color || COL[0])}" title="${E((f.nom || "Fragment") + " · " + mr(f.a) + "–" + mr(f.b))}"><i class="cncfa"></i><span>${E(f.nom || "")}</span><i class="cncfb"></i></div>`).join("") : "" };
  const PH = () => matchMedia("(max-width:600px)").matches;
  const fila = (x, dins) => `<div class="cncrw${x.ini ? " ini" : ""}${dins ? " dins" : ""}" data-m="${E(x.id)}" data-a="${x.t}" data-b="${x.fi}"${dins ? ` style="--fc:${E(x.f.color || COL[0])}"` : ""}>
        <button class="cncrp" data-cnc="des" data-t="${x.t}" aria-label="Escoltar des de ${mr(x.t)}">${ICP}</button>
        ${x.ini ? `<span class="cncti">0:00</span>` : `<input class="cncti" data-cncm="t" value="${mr(x.t)}" aria-label="Moment de la marca">`}
        <span class="cncdu">fins a ${mr(x.fi)}<i>${dura(x.t, x.fi)}</i></span>
        ${x.ini ? `<span class="cnctx em">Inici</span>` : `<input class="cnctx" data-cncm="text" aria-label="Què passa en aquest moment" value="${E(x.text || "")}" placeholder="${PH() ? "Què passa aquí?" : dins ? "Què passa aquí dins? (sortir per la porta, ballar…)" : "Què passa aquí? (puja la cançó, surt de casa…)"}">`}
        ${x.ini ? `<span></span>` : `<button class="x" data-cnc="esm" aria-label="Treure la marca">×</button>`}</div>`;
  function llista(c) {
    const s = seq(c), nm = mrq(c).length, nf = frs(c).length;
    if (!s.length) return `<p class="em cncl0">Prem «Marcar» (o la tecla M) als moments clau mentre l'escoltes, i arrossega per la franja de sota l'ona per fer fragments de color (BAR, CARRER…). Les marques i les vores dels fragments es poden moure arrossegant-les.</p>`;
    return `<div class="cnclh"><small>Desglossament de la cançó</small><span class="em">${[nf && nf + (nf === 1 ? " fragment" : " fragments"), nm && nm + (nm === 1 ? " marca" : " marques")].filter(Boolean).join(" · ")}</span></div>
      <div class="cnclr">${s.map(x => x.k === "f" ? `<div class="cncfh" data-fh="${E(x.id)}" data-a="${x.t}" data-b="${x.fi}" style="--fc:${E(x.f.color || COL[0])}">
          <button class="cncfc" data-cnc="fcol" aria-label="Color del fragment"></button>
          <input class="cncfn" data-cncf="nom" value="${E(x.f.nom || "")}" placeholder="Nom del fragment (BAR, CARRER…)" aria-label="Nom del fragment">
          <span class="cncdu cncfr"><input data-cncf="a" value="${mr(x.t)}" aria-label="Inici del fragment">–<input data-cncf="b" value="${mr(x.fi)}" aria-label="Final del fragment"><i>${dura(x.t, x.fi)}</i></span>
          <button class="cncrp" data-cnc="des" data-t="${x.t}" aria-label="Escoltar el fragment">${ICP}</button>
          <button class="x" data-cnc="esf" aria-label="Treure el fragment">×</button></div>` + x.marks.map(m => fila(m, 1)).join("") : fila(x)).join("")}</div>
      <div class="ls cncex">${R.selLang()}<button class="t" data-cnc="copia">Copiar</button><button class="t" data-cnc="pdf">PDF</button><button class="t" data-cnc="xls">Excel</button><button class="t" data-cnc="gt">Obrir el guió tècnic</button><span class="em cncgt">Es passa sol al guió tècnic: fragment = escena, marca = pla</span></div>`;
  }
  const TX = { ca: { tit: "Desglossament de la cançó", de: "Des de", fi: "Fins a", du: "Durada", fr: "Fragment", nota: "Què passa", ini: "Inici" }, es: { tit: "Desglose de la canción", de: "Desde", fi: "Hasta", du: "Duración", fr: "Fragmento", nota: "Qué pasa", ini: "Inicio" }, en: { tit: "Song breakdown", de: "From", fi: "To", du: "Length", fr: "Section", nota: "What happens", ini: "Intro" } };
  const tx = () => TX[R.lang()] || TX.ca;
  const txt = x => x.ini ? tx().ini : x.text || "";
  const clar = (h, f = .78) => { const n = parseInt(String(h || "#999999").slice(1), 16); if (isNaN(n)) return "#eeeeee"; return "#" + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * f).toString(16).padStart(2, "0")).join("") };
  function pintaMarques(b, p) {
    if (!b) return; const c = cc(p); if (!c) return;
    const k = b.querySelector(".cncmk"); if (k) k.innerHTML = ticks(c);
    const d = b.querySelector(".cncbd"); if (d) d.innerHTML = bandes(c);
    const f = b.querySelector(".cncfl"); if (f) f.innerHTML = franja(c);
    const l = b.querySelector(".cncl"); if (l) l.innerHTML = llista(c);
    estrets(b); ara(b);
  }
  // repintar la llista sense perdre el clic que s'està fent (si hi ha un botó premut, en deixar-lo) ni el que s'escriu
  let baix = false; addEventListener("pointerdown", () => baix = true, true); addEventListener("pointerup", () => setTimeout(() => baix = false), true); addEventListener("pointercancel", () => baix = false, true);
  function repintaLlista(p) { const b = box(); if (!b) return; if (baix || arr || b.querySelector(".cncl").contains(document.activeElement) && document.activeElement.tagName === "INPUT") return setTimeout(() => repintaLlista(p), 250); pintaMarques(b, p) }
  // fragments estrets: sense etiqueta ni vores (tot el fragment serveix per moure'l)
  const estrets = b => b && b.querySelectorAll(".cncfg").forEach(g => g.classList.toggle("estret", g.offsetWidth < 44));
  addEventListener("resize", () => estrets(box()));
  // el tram i el fragment que sonen ara, ressaltats
  function ara(b) { const t = au.currentTime, son = pid && !au.paused; b.querySelectorAll(".cncl [data-a]").forEach(r => r.classList.toggle("ara", !!son && t >= +r.dataset.a && t < +r.dataset.b)) }

  // files per exportar: fragments (amb color) i marques numerades
  function files(c) {
    let n = 0; const r = [];
    seq(c).forEach(x => { if (x.k === "f") { r.push({ fr: 1, x, n: "", nom: (x.f.nom || "—").toUpperCase(), color: x.f.color || COL[0] }); x.marks.forEach(m => r.push({ x: m, n: ++n, nom: (x.f.nom || "").toUpperCase(), color: x.f.color || COL[0], dins: 1 })) } else r.push({ x, n: x.ini ? "" : ++n, nom: "" }) });
    return r;
  }
  async function exporta(k, p) {
    const c = cc(p), T = tx(), tit = p.titulo || "", cn = net(c.nom), F = files(c), amb = frs(c).length > 0;
    if (k === "copia") { const s = T.tit + (tit ? " · " + tit : "") + "\n" + cn + "\n\n" + F.map(r => r.fr ? `■ ${r.nom.toUpperCase()} · ${mr(r.x.t)}–${mr(r.x.fi)} (${dura(r.x.t, r.x.fi)})` : `${r.dins ? "    " : ""}${mr(r.x.t)}–${mr(r.x.fi)} (${dura(r.x.t, r.x.fi)})${txt(r.x) ? " · " + txt(r.x) : ""}`).join("\n"); try { await navigator.clipboard.writeText(s); H.toast("Copiat") } catch (e) { H.toast("No s'ha pogut copiar") } return }
    const cap = ["#", T.de, T.fi, T.du].concat(amb ? [T.fr] : [], [T.nota]);
    const cel = r => [r.n, mr(r.x.t), mr(r.x.fi), dura(r.x.t, r.x.fi)].concat(amb ? [r.fr ? r.nom.toUpperCase() : r.nom] : [], [r.fr ? "" : txt(r.x)]);
    if (k === "pdf") return R.pdf(`<div style="font:11px -apple-system,Helvetica,Arial,sans-serif;color:#000"><h1 style="font-size:18px;margin:0 0 2px">${E(T.tit)}${tit ? " · " + E(tit) : ""}</h1><p style="margin:0 0 14px;color:#555">${E(cn)} · ${mm(durDe(c))}</p>
      <table style="width:100%;border-collapse:collapse"><thead><tr>${cap.map((h, i) => `<th style="text-align:${i < 4 ? "center" : "left"};background:#cfe2f3;border:1px solid #bbb;padding:5px 6px;font-size:10px">${E(h)}</th>`).join("")}</tr></thead><tbody>
      ${F.map(r => `<tr style="${r.fr ? `background:${clar(r.color, .62)};font-weight:700` : r.dins ? `background:${clar(r.color, .88)}` : ""}">${cel(r).map((v, i) => `<td style="text-align:${i < 4 ? "center" : "left"};border:1px solid #ccc;padding:6px;${i < 4 ? "white-space:nowrap;font-variant-numeric:tabular-nums" : ""}${i === cap.length - 1 ? ";width:50%" : ""}">${E(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`, false);
    if (k === "xls") return R.excel(T.tit + (tit ? " " + tit : ""), [{ nombre: T.tit, titulo: (T.tit + (tit ? " · " + tit : "")).toUpperCase(), sub: [cn + " · " + mm(durDe(c))], vertical: 1, cols: [{ l: "#", w: 6 }, { l: T.de, w: 10 }, { l: T.fi, w: 10 }, { l: T.du, w: 10 }].concat(amb ? [{ l: T.fr, w: 18, izq: 1 }] : [], [{ l: T.nota, w: amb ? 48 : 60, izq: 1 }]), filas: F.map(r => ({ celdas: cel(r), color: r.fr ? clar(r.color, .62) : r.dins ? clar(r.color, .88) : "" })) }]);
    if (k === "gt") { clearTimeout(tGT[p.id]); delete tGT[p.id]; return filaGT = filaGT.then(() => alGT(p, c)).catch(() => { }) }
  }

  // Al guió tècnic. Un fragment = una escena (lloc i set = nom del fragment) i les seves marques = plans; una marca solta = una escena.
  // Si ja n'hi ha un de fet des de la cançó: s'afegeix el que és nou al seu lloc, es posa al dia el que no s'ha retocat a mà
  // i es treu el que ja no hi és només si no s'hi ha escrit res.
  const BASEP = ["id", "num", "set", "desc", "mrc", "mrcTxt", "mrcSet", "x_tci", "x_tcf", "x_tdur", "mrcTm", "imgTrt"];
  // columnes de temps de la cançó (Inici, Final, Durada) al guió tècnic, just després del número de pla; un sol cop (després Pablo les pot amagar o moure)
  const TCOL = [["x_tci", "Inici"], ["x_tcf", "Final"], ["x_tdur", "Durada"]];
  function colsTemps(g) {
    if (g.colsCanco) return false;
    g.custom = g.custom || {}; g.customW = g.customW || {}; g.cols = (g.cols || []).filter(k => !TCOL.some(([x]) => x === k));
    const i = Math.max(0, g.cols.indexOf("num") + 1); g.cols.splice(i, 0, ...TCOL.map(([k]) => k));
    TCOL.forEach(([k, l]) => { g.custom[k] = g.custom[k] || l; g.customW[k] = 64 }); g.ocultas = (g.ocultas || []).filter(k => !TCOL.some(([x]) => x === k)); g.colsCanco = 1; return true;
  }
  // temps d'un pla: només es canvien si no s'han retocat a mà
  function setTm(pl, tm) {
    const cur = [pl.x_tci || "", pl.x_tcf || "", pl.x_tdur || ""], nou = JSON.stringify(tm);
    if (pl.mrcTm === nou && JSON.stringify(cur) === nou) return false;
    if (pl.mrcTm && JSON.stringify(cur) !== pl.mrcTm && cur.some(Boolean)) return false;
    [pl.x_tci, pl.x_tcf, pl.x_tdur] = tm; pl.mrcTm = nou; return true;
  }
  // (la imatge que hi posa el treatment, trt.js, imgTrt, no compta com a retoc)
  const plBuit = pl => Object.keys(pl).every(k => BASEP.includes(k) || !pl[k] || (k === "img" && pl.imgTrt)) && (pl.desc || "") === (pl.mrcTxt || "");
  const escBuida = e => (e.sinopsis || "") === (e.mrcTxt || "") && (e.lugar || "") === (e.mrcLug || "") && !["intext", "momento", "paginas"].some(k => e[k]) && e.planos.every(plBuit);
  // sol: cada canvi de marques o fragments es passa al guió tècnic del videoclip (1,5 s després, en fila), sense obrir-lo.
  // Es crea la primera vegada; si Pablo l'esborra (c.gt apunta a un GT que ja no hi és), ja no es torna a fer sol (sí amb el botó).
  const tGT = {}; let filaGT = Promise.resolve();
  const desa = p => { H.put(p); programaGT(p) };
  // un temporitzador per projecte; si el guió tècnic encara no s'ha carregat, es torna a provar
  function programaGT(p, n = 0) { clearTimeout(tGT[p.id]); tGT[p.id] = setTimeout(() => { delete tGT[p.id]; if (!window.GT) return n < 20 && programaGT(p, n + 1); filaGT = filaGT.then(() => { const c = cc(p); return c && alGT(p, c, 1) }).catch(() => { }) }, 1500) }
  const vist = g => { g.mrcVist = [...new Set(g.escenas.flatMap(e => [e.mrc].concat(e.planos.map(x => x.mrc))).filter(Boolean))] };
  async function alGT(p, c, auto) {
    if (!window.GT) return;
    const unis = seq(c).map(x => x.k === "f"
      ? { id: x.id, lugar: (x.f.nom || "").toUpperCase(), sin: `${mr(x.t)}–${mr(x.fi)} (${dura(x.t, x.fi)})`, tm: [mr(x.t), mr(x.fi), dura(x.t, x.fi)], plans: (x.marks.length && x.marks[0].t - x.t >= 1 ? [{ id: x.id + ":ini", desc: "", tm: [mr(x.t), mr(x.marks[0].t), dura(x.t, x.marks[0].t)] }] : []).concat(x.marks.map(m => ({ id: m.id, desc: mr(m.t) + (m.text ? " · " + m.text : ""), tm: [mr(m.t), mr(m.fi), dura(m.t, m.fi)] }))) } // si la primera marca no és a l'inici del fragment, un pla per al tros d'abans
      : { id: x.id, lugar: "", sin: `${mr(x.t)}–${mr(x.fi)} (${dura(x.t, x.fi)})${x.ini ? " · Inici" : x.text ? " · " + x.text : ""}`, tm: [mr(x.t), mr(x.fi), dura(x.t, x.fi)], plans: [] }); // al guió tècnic, sempre en català (no depèn de l'idioma d'exportar)
    const pla = (u, x, i) => { const o = { id: R.uid(), num: String(i + 1), set: u.lugar, desc: x.desc, mrc: x.id, mrcTxt: x.desc, mrcSet: u.lugar }; setTm(o, x.tm); return o };
    const buit = u => { const o = { id: R.uid(), num: "1", set: u.lugar }; setTm(o, u.tm); return o }; // el pla d'una escena sense marques porta el temps de tota l'escena
    const esc = u => ({ id: R.uid(), num: "", intext: "", lugar: u.lugar, sinopsis: u.sin, mrc: u.id, mrcTxt: u.sin, mrcLug: u.lugar, planos: u.plans.length ? u.plans.map((x, i) => pla(u, x, i)) : [buit(u)] });
    const gts = await H.col("gt"), g = gts.find(x => x.canco === p.id);
    if (!g) {
      if (!unis.length || auto && c.gt) return; // esborrat a mà: no es refà sol
      const l = unis.map(esc); l.forEach((e, i) => e.num = String(i + 1));
      const d = await GT.nou(l, "Guió tècnic · " + (p.titulo || net(c.nom)), p.id, "", { canco: p.id }, 1, colsTemps); if (!d) return;
      vist(d); await H.put(d, 1); if (c.gt !== d.id) { c.gt = d.id; H.put(p) }
      if (auto) return H.toast("Guió tècnic creat amb els fragments i les marques");
      hubShow("guiones"); await GT.abrir(d.id); return H.toast(l.length + " escenes passades al guió tècnic");
    }
    if (c.gt !== g.id) { c.gt = g.id; H.put(p) }
    const abans = JSON.stringify(g.escenas), nouCols = colsTemps(g);
    // el que Pablo ha esborrat a mà al GT (hi era a l'últim pas i ja no hi és) no es torna a posar
    const ara = new Set(g.escenas.flatMap(e => [e.mrc].concat(e.planos.map(x => x.mrc))).filter(Boolean)), totsU = new Set(unis.flatMap(u => [u.id].concat(u.plans.map(x => x.id))));
    g.mrcFora = (g.mrcFora || []).filter(id => totsU.has(id)).concat((g.mrcVist || []).filter(id => !ara.has(id) && totsU.has(id) && !(g.mrcFora || []).includes(id)));
    const foraU = new Set(g.mrcFora);
    let nous = 0, act = 0, fora = 0;
    const segE = g.escenas.every((e, i) => String(e.num) === String(i + 1)), segP = new Set(g.escenas.filter(e => e.planos.every((x, i) => String(x.num) === String(i + 1))).map(e => e.id));
    const ids = new Set(unis.map(u => u.id)), mids = new Set(unis.flatMap(u => u.plans.map(x => x.id)));
    // 1) el que ja no hi és (o ha canviat de lloc) i no s'ha tocat, fora (un pla que Pablo ha portat a mà a una escena pròpia s'hi queda)
    g.escenas.forEach(e => { const abans = e.planos.length; e.planos = e.planos.filter(pl => !pl.mrc || !plBuit(pl) || (e.mrc ? unis.some(u => u.id === e.mrc && u.plans.some(x => x.id === pl.mrc)) : mids.has(pl.mrc))); if (e.planos.length < abans) { fora += abans - e.planos.length; if (!e.planos.length) e.planos.push({ id: R.uid(), num: "1", set: e.lugar || "" }) } });
    g.escenas = g.escenas.filter(e => { const treu = e.mrc && !ids.has(e.mrc) && escBuida(e); if (treu) fora++; return !treu });
    // 2) el que és nou o ha canviat
    unis.forEach((u, i) => {
      let e = g.escenas.find(y => y.mrc === u.id);
      if (!e) {
        if (foraU.has(u.id)) return; // esborrada a mà
        if (!u.plans.length && g.escenas.some(s => s.planos.some(y => y.mrc === u.id))) return; // la marca ja és un pla retocat en una altra escena: no es duplica
        let pos = -1; for (let q = i - 1; q >= 0 && pos < 0; q--) pos = g.escenas.findIndex(y => y.mrc === unis[q].id);
        if (pos < 0) { let nx = -1; for (let q = i + 1; q < unis.length && nx < 0; q++) nx = g.escenas.findIndex(y => y.mrc === unis[q].id); pos = (nx >= 0 ? nx : g.escenas.length) - 1 } // sense cap escena de la cançó abans: just davant de la primera que vingui després (o al final)
        e = esc(u); e.planos = e.planos.filter(x => !foraU.has(x.mrc)); if (!e.planos.length) e.planos.push(buit(u)); e.num = String(segE ? (pos >= 0 ? +g.escenas[pos].num || pos + 1 : 0) + 1 : Math.max(0, ...g.escenas.map(y => +y.num || 0)) + 1); g.escenas.splice(pos + 1, 0, e); segP.add(e.id); nous++; return;
      }
      if ((e.sinopsis || "") === (e.mrcTxt || "") && e.sinopsis !== u.sin) { e.sinopsis = u.sin; act++ } e.mrcTxt = u.sin;
      if ((e.lugar || "") === (e.mrcLug || "") && (e.lugar || "") !== u.lugar) { e.planos.forEach(pl => { if ((pl.set || "") === (e.lugar || "")) { pl.set = u.lugar; if (pl.mrc) pl.mrcSet = u.lugar } }); e.lugar = u.lugar; act++ } e.mrcLug = u.lugar;
      if (!u.plans.length) { const p0 = e.planos.find(y => !y.mrc && y.mrcTm) || (e.planos.length === 1 && !e.planos[0].mrc ? e.planos[0] : null); if (p0 && setTm(p0, u.tm)) act++ }
      u.plans.forEach((x, j) => {
        const pl = e.planos.find(y => y.mrc === x.id);
        if (!pl && foraU.has(x.id)) return; // esborrat a mà
        if (pl) { if ((pl.desc || "") === (pl.mrcTxt || "") && pl.desc !== x.desc) { pl.desc = x.desc; act++ } pl.mrcTxt = x.desc; if (setTm(pl, x.tm)) act++; return }
        // el pla buit que hi posa una escena nova es fa servir per a la primera marca
        const bu = e.planos.length === 1 && !e.planos[0].mrc && Object.keys(e.planos[0]).every(k => ["id", "num", "set", "x_tci", "x_tcf", "x_tdur", "mrcTm"].includes(k) || !e.planos[0][k]) && (!e.planos[0].mrcTm || JSON.stringify([e.planos[0].x_tci || "", e.planos[0].x_tcf || "", e.planos[0].x_tdur || ""]) === e.planos[0].mrcTm) ? e.planos[0] : null;
        if (bu) { Object.assign(bu, { desc: x.desc, mrc: x.id, mrcTxt: x.desc, set: bu.set || u.lugar, mrcSet: u.lugar }); delete bu.mrcTm; setTm(bu, x.tm); nous++; return }
        if (g.escenas.some(s => s.planos.some(y => y.mrc === x.id))) return; // retocat a mà en una altra escena: no es duplica
        let pos = -1; for (let q = j - 1; q >= 0 && pos < 0; q--) pos = e.planos.findIndex(y => y.mrc === u.plans[q].id);
        e.planos.splice(pos + 1, 0, pla(u, x, Math.max(0, ...e.planos.map(y => +y.num || 0)))); nous++;
      });
    });
    // les escenes de la cançó, per ordre de temps (als mateixos llocs; les altres escenes no es mouen)
    const ordS = JSON.stringify(unis.map(u => [u.id, u.plans.map(x => x.id)])), reord = g.mrcOrd !== ordS; g.mrcOrd = ordS; // només si l'ordre de la cançó ha canviat (així un ordre fet a mà es respecta)
    const ord = unis.map(u => u.id), llocs = g.escenas.map((e, i) => ord.includes(e.mrc) ? i : -1).filter(i => i >= 0), cs = llocs.map(i => g.escenas[i]).sort((x, y) => ord.indexOf(x.mrc) - ord.indexOf(y.mrc));
    if (reord) llocs.forEach((i, j) => g.escenas[i] = cs[j]);
    if (reord) unis.forEach(u => { const e = g.escenas.find(y => y.mrc === u.id); if (!e || !u.plans.length) return; const o = u.plans.map(x => x.id), ll = e.planos.map((x, i) => o.includes(x.mrc) ? i : -1).filter(i => i >= 0), ps = ll.map(i => e.planos[i]).sort((x, y) => o.indexOf(x.mrc) - o.indexOf(y.mrc)); ll.forEach((i, j) => e.planos[i] = ps[j]) });
    if (segE) g.escenas.forEach((e, i) => e.num = String(i + 1));
    g.escenas.forEach(e => { if (segP.has(e.id)) e.planos.forEach((x, i) => x.num = String(i + 1)) });
    const vAbans = JSON.stringify([g.mrcVist, g.mrcFora]); vist(g); const vCanvi = JSON.stringify([g.mrcVist, g.mrcFora]) !== vAbans;
    if (auto) { if (JSON.stringify(g.escenas) !== abans || nouCols || vCanvi) { await H.put(g, 1); GT.repinta && GT.repinta(g.id); pintaGTEstat(p) } return }
    await H.put(g, 1); hubShow("guiones"); await GT.abrir(g.id);
    H.toast(nous || act || fora ? [nous && nous + (nous === 1 ? " nou" : " nous"), act && act + (act === 1 ? " posat al dia" : " posats al dia"), fora && fora + (fora === 1 ? " tret perquè ja no hi és" : " trets perquè ja no hi són")].filter(Boolean).join(" · ") : "El guió tècnic ja estava al dia");
  }
  function pintaGTEstat() { const s = box() && box().querySelector(".cncgt"); if (s) { s.textContent = "Guió tècnic al dia"; clearTimeout(s._t); s._t = setTimeout(() => s.textContent = "Es passa sol al guió tècnic: fragment = escena, marca = pla", 2500) } }
  async function marca(p, focus) {
    const c = cc(p); if (!c) return; carrega(p); toca();
    const t = Math.round((au.currentTime || 0) * 10) / 10, ja = (c.marques || []).find(m => Math.abs(m.t - t) < .5), b = box();
    const m = ja || { id: R.uid(), t, text: "" }; if (!ja) c.marques = (c.marques || []).concat(m);
    pintaMarques(b, p); desa(p);
    const r = b && b.querySelector(`.cncrw[data-m="${CSS.escape(m.id)}"]`); if (r) { r.classList.remove("nova"); void r.offsetWidth; r.classList.add("nova"); if (focus) { const i = r.querySelector('[data-cncm="text"]'); i.focus(); if (ja) i.select() } }
    if (!focus) H.toast(ja ? "Ja hi ha una marca a " + mr(ja.t) : "Marca a " + mr(t));
  }

  function card(p) {
    const c = cc(p), auds = (p.archivos || []).filter(a => /^audio\//.test(a.tipo || ""));
    if (!c) return `<div class="card cnc cncbuit" style="grid-column:1/-1"><h3>Cançó</h3>
      <p class="em" style="margin:0 0 12px">Puja la cançó del videoclip per escoltar-la des d'aquí (MP3, WAV, M4A… fins a 25 MB).</p>
      <div class="ls" style="align-items:center"><label class="b" style="cursor:pointer">Pujar la cançó<input type="file" accept="audio/*,.mp3,.wav,.m4a,.aif,.aiff,.flac" data-cnc="puja" hidden></label>
      ${auds.map(a => `<button class="b2" data-cnc="usa" data-id="${E(a.id)}">Fer servir «${E(a.nombre)}»</button>`).join("")}</div></div>`;
    const o = barres(c.ones), bs = o.map(v => `<i style="height:${v}%"></i>`).join(""), son = pid === p.id && !au.paused;
    return `<div class="card cnc${son ? " sona" : ""}" style="grid-column:1/-1" data-pid="${E(p.id)}">
      <div class="cnch">
        <div class="cnct"><small>Cançó</small><b title="${E(c.nom)}">${E(net(c.nom))}</b></div>
        <span class="cncd"><span data-cnc="t">0:00</span><i>/</i><span data-cnc="dur">${mm(c.dur)}</span></span>
        <details class="cncmes"><summary aria-label="Més opcions">···</summary><div>
          <label class="t" style="cursor:pointer">Canviar la cançó<input type="file" accept="audio/*,.mp3,.wav,.m4a,.aif,.aiff,.flac" data-cnc="puja" hidden></label>
          <a class="t" href="/api/archivo/${E(c.id)}" download="${E(c.nom || "canco")}">Descarregar${c.size ? " · " + mida(c.size) : ""}</a>
          <button class="t" data-cnc="treu" style="color:#ff3b30">Treure</button></div></details>
      </div>
      <div class="cncr">
        <button class="cncp" data-cnc="play" data-son="${son}" aria-label="${son ? "Pausa" : "Reproduir"}">${son ? ICS : ICP}</button>
        <div class="cncw" data-cnc="ona" style="--p:0;--h:0" role="slider" tabindex="0" aria-label="Posició de la cançó" aria-valuemin="0" aria-valuemax="${Math.round(c.dur || 0)}" aria-valuenow="0">
          <div class="cncbd" aria-hidden="true">${bandes(c)}</div>
          <div class="cncb">${bs}</div><div class="cncb cncg" aria-hidden="true">${bs}</div><div class="cncb cncf" aria-hidden="true">${bs}</div><span class="cncph"></span>
          <div class="cncmk">${ticks(c)}</div>
          <div class="cncfl" title="Arrossega per fer un fragment">${franja(c)}</div>
        </div>
        <button class="b2 cncmb" data-cnc="marca" aria-label="Marcar" title="Posar una marca on sona ara (tecla M)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h2v18H6zM9 4h10l-2.5 4L19 12H9z"/></svg><span>Marcar</span></button>
      </div>
      <div class="cncl">${llista(c)}</div></div>`;
  }

  // marques i fragments que passen del final d'una cançó més curta, fora (o retallats)
  const retalla = (c, D) => { if (!D) return; const n0 = (c.marques || []).length + (c.frags || []).length; if (c.marques) c.marques = c.marques.filter(m => m.t < D); if (c.frags) c.frags = c.frags.map(f => ({ ...f, b: Math.min(f.b, D) })).filter(f => f.b - f.a >= .5); const n = n0 - (c.marques || []).length - (c.frags || []).length; if (n) H.toast(`La cançó nova és més curta: ${n} ${n === 1 ? "marca o fragment queda" : "marques o fragments queden"} fora`) };

  // ---------- reproductor ----------
  const box = () => document.querySelector(`#s-projecte .cnc[data-pid="${CSS.escape(pid)}"]`);
  function pintaEstat() {
    const b = box(); if (!b) return;
    const d = au.duration && isFinite(au.duration) ? au.duration : 0, f = d ? au.currentTime / d : 0;
    b.querySelector(".cncw").style.setProperty("--p", f.toFixed(4));
    b.querySelector('[data-cnc="t"]').textContent = mm(au.currentTime);
    if (d) b.querySelector('[data-cnc="dur"]').textContent = mm(d);
    const w = b.querySelector(".cncw"); w.setAttribute("aria-valuenow", Math.round(au.currentTime)); w.setAttribute("aria-valuetext", mm(au.currentTime));
    // la icona només es canvia quan canvia l'estat (si es refés a cada fotograma, el clic per aturar es perdia)
    const pl = b.querySelector(".cncp"), son = !au.paused;
    if (pl.dataset.son !== String(son)) { pl.dataset.son = String(son); pl.innerHTML = son ? ICS : ICP; pl.setAttribute("aria-label", son ? "Pausa" : "Reproduir"); b.classList.toggle("sona", son) }
    ara(b);
  }
  const bucle = () => { pintaEstat(); if (!au.paused) raf = requestAnimationFrame(bucle) };
  au.addEventListener("ended", () => { au.currentTime = 0 }); // en acabar, torna al principi
  ["play", "pause", "ended", "loadedmetadata", "seeked"].forEach(t => au.addEventListener(t, () => { cancelAnimationFrame(raf); bucle() }));
  // amb la durada exacta: es desa (així els temps no canvien segons si la cançó s'ha carregat o no) i es repinta
  au.addEventListener("loadedmetadata", () => H.col("proyecto").then(l => { const p = l.find(x => x.id === pid), c = p && cc(p); if (!c || !isFinite(au.duration)) return; const d = Math.round(au.duration * 10) / 10; if (Math.abs((c.dur || 0) - d) >= .05) { c.dur = d; H.put(p) } repintaLlista(p) }));
  au.addEventListener("error", () => { if (au.src && pid) H.toast("No s'ha pogut carregar la cançó") });
  function carrega(p) { const src = "/api/archivo/" + p.canco.id; if (pid !== p.id || !au.src.endsWith(src)) { au.pause(); pid = p.id; au.src = src } }
  const sona = () => { const q = au.play(); q && q.catch(er => { if (!er || er.name !== "AbortError") H.toast("No s'ha pogut reproduir") }) };
  const commuta = () => { if (au.paused) sona(); else au.pause() };
  const salta = (b, x) => { const w = b.querySelector(".cncw"), r = w.getBoundingClientRect(), d = au.duration && isFinite(au.duration) ? au.duration : 0; if (!d) return; au.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * d; pintaEstat() };

  // mentre es toca el reproductor, el Resum no es torna a pintar sencer (es perdria el clic o l'arrossegament)
  let ocup = 0, arr = null;
  const toca = () => { ocup = Date.now() };
  const ocupat = () => !!arr || Date.now() - ocup < 1500;

  // després de pintar el Resum
  function ajusta(el, p) {
    if (!es(p) || !cc(p)) { if (pid === (p && p.id)) { au.pause(); au.removeAttribute("src"); pid = "" } return }
    if (pid !== p.id) { au.pause(); pid = p.id; au.src = "/api/archivo/" + p.canco.id }
    const c = cc(p); if ((c.marques || []).length || (c.frags || []).length) programaGT(p); // en obrir-lo, el guió tècnic es posa al dia (o es crea) sol
    pintaEstat(); estrets(el.querySelector(`.cnc[data-pid="${CSS.escape(p.id)}"]`));
  }
  document.addEventListener("click", e => {
    document.querySelectorAll(".cncmes[open]").forEach(d => { if (!d.contains(e.target) || e.target.closest(".cncmes>div .t:not(label)")) d.open = false });
    if (!e.target.closest(".cncpal,[data-cnc=fcol]")) document.querySelectorAll(".cncpal").forEach(x => x.remove());
  });
  // deixar de sonar en sortir del projecte
  addEventListener("hub-sec", () => setTimeout(() => { if (pid && H.pj() !== pid && !au.paused) au.pause() }, 0));

  function connecta(el, doc, repinta) {
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-cnc]"); if (!b || !b.closest(".cnc")) return;
      const k = b.dataset.cnc; if (k === "ona" || k === "t" || k === "dur") return; toca();
      const p = await doc(); if (!p) return;
      if (k === "play") { carrega(p); return commuta() }
      if (k === "marca") return marca(p, au.paused || pid !== p.id); // sonant, no s'entra a la nota (així la tecla M continua marcant)
      if (k === "des") { carrega(p); const go = () => { au.currentTime = +b.dataset.t; sona(); pintaEstat() }; au.readyState >= 1 ? go() : au.addEventListener("loadedmetadata", go, { once: true }); return }
      if (k === "esm") { const id = b.closest(".cncrw").dataset.m; p.canco.marques = (p.canco.marques || []).filter(m => m.id !== id); pintaMarques(box(), p); desa(p); return }
      if (k === "esf") {
        const id = b.closest(".cncfh").dataset.fh, f = (p.canco.frags || []).find(x => x.id === id); if (!f) return;
        if ((f.nom || "").trim() && !await H.confirma(`Treure el fragment «${f.nom}»? Les marques de dins es queden.`, { ok: "Treure", perill: 1 })) return;
        p.canco.frags = p.canco.frags.filter(x => x.id !== id); pintaMarques(box(), p); desa(p); return;
      }
      if (k === "fcol") {
        const fh = b.closest(".cncfh"), ja = fh.querySelector(".cncpal"); document.querySelectorAll(".cncpal").forEach(x => x.remove()); if (ja) return;
        const f = (p.canco.frags || []).find(x => x.id === fh.dataset.fh); if (!f) return;
        fh.insertAdjacentHTML("beforeend", `<div class="cncpal" role="listbox" aria-label="Color del fragment">${COL.map(x => `<button data-cnc="fsw" data-c="${x}" style="--fc:${x}" class="${x === f.color ? "on" : ""}" aria-label="${COLN[COL.indexOf(x)]}" title="${COLN[COL.indexOf(x)]}"></button>`).join("")}</div>`); return;
      }
      if (k === "fsw") { const fh = b.closest(".cncfh"), f = (p.canco.frags || []).find(x => x.id === fh.dataset.fh); if (!f) return; f.color = b.dataset.c; pintaMarques(box(), p); desa(p); return }
      if (["copia", "pdf", "xls", "gt"].includes(k)) return exporta(k, p);
      const guarda = o => ({ ...(o && o.marques ? { marques: o.marques } : {}), ...(o && o.frags ? { frags: o.frags } : {}), ...(o && o.gt ? { gt: o.gt } : {}) }); // marques i fragments es queden en canviar la cançó (p. ex. un màster nou)
      if (k === "usa") { const a = (p.archivos || []).find(x => x.id === b.dataset.id); if (!a) return; H.toast("Llegint la cançó…"); let w = { ones: [], dur: 0 }; try { w = await ones(await (await fetch("/api/archivo/" + a.id)).arrayBuffer()) } catch (er) { } p.canco = { id: a.id, nom: a.nombre, tipo: a.tipo, size: a.size, dur: w.dur, ones: w.ones, deArxius: 1, ...guarda(p.canco) }; retalla(p.canco, w.dur); await H.put(p, 1); programaGT(p); return repinta() }
      if (k === "treu") {
        const n = (p.canco.marques || []).length + (p.canco.frags || []).length;
        if (!await H.confirma("Treure la cançó d'aquest videoclip?" + (n ? " També se n'aniran les marques i els fragments del desglossament." : ""), { ok: "Treure", perill: 1 })) return;
        const c = p.canco; au.pause(); au.removeAttribute("src"); pid = ""; delete p.canco;
        if (c && !c.deArxius && !(p.archivos || []).some(a => a.id === c.id)) H.api("DELETE", "archivo/" + c.id).catch(() => { });
        await H.put(p, 1); return repinta();
      }
    });
    el.addEventListener("input", async e => {
      const t = e.target;
      if (t.dataset.cncf === "nom") {
        const p = await doc(), f = p && cc(p) && (p.canco.frags || []).find(x => x.id === t.closest(".cncfh").dataset.fh); if (!f) return;
        f.nom = t.value; desa(p); const g = box() && box().querySelector(`.cncfg[data-f="${CSS.escape(f.id)}"]`); if (g) { g.querySelector("span").textContent = f.nom; g.title = (f.nom || "Fragment") + " · " + mr(f.a) + "–" + mr(f.b) } return;
      }
      if (t.dataset.cncm !== "text") return; const p = await doc(), m = p && cc(p) && (p.canco.marques || []).find(x => x.id === t.closest(".cncrw").dataset.m); if (!m) return;
      m.text = t.value; desa(p); const k = box() && box().querySelector(`.cncm[data-m="${CSS.escape(m.id)}"]`); k && (k.title = ttl(m));
    });
    el.addEventListener("focusin", e => { const d = e.target.dataset; if (d && (d.cncm === "t" || d.cncf === "a" || d.cncf === "b")) d.v = e.target.value });
    el.addEventListener("keydown", e => { const t = e.target; if (t.dataset && (t.dataset.cncm || t.dataset.cncf) && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); if (e.key === "Escape" && (t.dataset.cncm === "t" || t.dataset.cncf === "a" || t.dataset.cncf === "b") && t.dataset.v != null) t.value = t.dataset.v; t.blur() } });
    el.addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.cncm === "t") { const p = await doc(), c = p && cc(p), m = c && (c.marques || []).find(x => x.id === t.closest(".cncrw").dataset.m); if (!m) return; const v = llegeixT(t.value), D = durDe(c); if (isNaN(v) || v < 0 || (D && v >= D)) { t.value = mr(m.t); return H.toast("Escriu el moment com 1:10 o 1.10") } const nv = Math.round(v * 10) / 10, ja = c.marques.find(x => x !== m && Math.abs(x.t - nv) < .5); if (ja) { t.value = mr(m.t); return H.toast("Ja hi ha una marca a " + mr(ja.t)) } m.t = nv; desa(p); return repintaLlista(p) }
      if (t.dataset.cncf === "a" || t.dataset.cncf === "b") {
        const p = await doc(), c = p && cc(p), f = c && (c.frags || []).find(x => x.id === t.closest(".cncfh").dataset.fh); if (!f) return;
        const v = llegeixT(t.value), D = durDe(c), [lo, hi] = veins(c, f, f.a), k = t.dataset.cncf, nv = Math.round(v * 10) / 10;
        const mal = isNaN(v) || (k === "a" ? nv < lo || nv > f.b - .5 : nv > (hi || D) || nv < f.a + .5);
        if (mal) { t.value = mr(f[k]); return H.toast(isNaN(v) ? "Escriu el moment com 1:10 o 1.10" : k === "a" ? `L'inici ha de ser entre ${mr(lo)} i ${mr(f.b - .5)}` : `El final ha de ser entre ${mr(f.a + .5)} i ${mr(hi || D)}`) }
        f[k] = nv; desa(p); return repintaLlista(p);
      }
      if (t.dataset.cnc !== "puja" || !t.files.length) return;
      const f = t.files[0], p = await doc(); if (!p) return;
      if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|aiff?|flac|aac|ogg)$/i.test(f.name)) return H.toast("Ha de ser un arxiu d'àudio");
      if (f.size > 25 * 1024 * 1024) return H.toast("Passa de 25 MB. Prova amb un MP3.");
      H.toast("Pujant " + f.name + "…");
      try {
        const [a, w] = await Promise.all([H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f), f.arrayBuffer().then(ones)]);
        const vella = p.canco; if (vella && !vella.deArxius && !(p.archivos || []).some(x => x.id === vella.id)) H.api("DELETE", "archivo/" + vella.id).catch(() => { });
        if (pid === p.id) { au.pause(); pid = "" }
        p.canco = { id: a.id, nom: a.nombre || f.name, tipo: a.tipo || f.type, size: a.size || f.size, dur: w.dur, ones: w.ones, ...(vella && vella.marques ? { marques: vella.marques } : {}), ...(vella && vella.frags ? { frags: vella.frags } : {}), ...(vella && vella.gt ? { gt: vella.gt } : {}) };
        H.toast("Cançó pujada"); retalla(p.canco, w.dur); await H.put(p, 1); programaGT(p); repinta();
      } catch (er) { H.toast(er && er.error === "sin-archivos" ? "Falta el magatzem d'arxius" : er && er.offline ? "Sense connexió: puja-la quan tornis a tenir xarxa" : "No s'ha pogut pujar") }
    });

    // ---------- arrossegar sobre l'ona ----------
    // ona: clic o arrossegar = saltar (Maj + arrossegar = fragment nou); punt d'una marca = moure-la (sense moure's, saltar-hi);
    // franja de sota: arrossegar en buit = fragment nou; fragment = moure'l (sense moure's, saltar al seu inici); vores = allargar o escurçar
    const tDe = (w, x, D) => { const r = w.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * D };
    // imant a les marques, a les vores dels altres fragments, al principi i al final (6 px)
    // imant (6 px) a les marques, a les vores dels altres fragments, al principi i al final; `nom` = no imantar a aquestes marques; nomesInici: per a una marca (només inicis de fragment i el principi, perquè quedi a dins i no a 0 s del final)
    const iman = (c, t, w, D, excl, nom, nomesInici) => { const lim = 6 / Math.max(1, w.getBoundingClientRect().width) * D; let best = t, d0 = lim; const cand = nomesInici ? [0].concat(frs(c).map(f => f.a)) : [0, D].concat(mrq(c).filter(m => !(nom || []).includes(m.id)).map(m => m.t), frs(c).filter(f => f.id !== excl).flatMap(f => [f.a, f.b])); cand.forEach(v => { const d = Math.abs(v - t); if (d < d0) { d0 = d; best = v } }); return best };
    // límits d'un fragment: entre el fragment d'abans i el de després
    const veins = (c, f, t) => { let lo = 0, hi = durDe(c); frs(c).forEach(g => { if (g === f) return; if (g.b <= t + 1e-6 && g.b > lo) lo = g.b; if (g.a >= t - 1e-6 && g.a < hi) hi = g.a }); return [lo, hi] };
    const r1 = v => Math.round(v * 10) / 10;
    function pintaArr(b, c) {
      const D = durDe(c); if (!D || !arr) return;
      (arr.m ? [arr.m] : []).concat((arr.dins || []).map(x => x[0])).forEach(m => { const k = b.querySelector(`.cncm[data-m="${CSS.escape(m.id)}"]`); if (k) { k.style.left = pc(m.t, D) + "%"; k.title = ttl(m) } });
      if (arr.f) {
        const f = arr.f, st = `left:${pc(f.a, D)}%;width:${(pc(f.b, D) - pc(f.a, D)).toFixed(3)}%;--fc:${f.color}`;
        let g = b.querySelector(`.cncfg[data-f="${CSS.escape(f.id)}"]`); if (!g) { b.querySelector(".cncfl").insertAdjacentHTML("beforeend", `<div class="cncfg" data-f="${E(f.id)}"><i class="cncfa"></i><span></span><i class="cncfb"></i></div>`); g = b.querySelector(`.cncfg[data-f="${CSS.escape(f.id)}"]`) }
        g.setAttribute("style", st); g.classList.add("arr"); g.classList.toggle("estret", g.offsetWidth < 44);
        let d = b.querySelector(`.cncbd [data-f="${CSS.escape(f.id)}"]`); if (!d) { b.querySelector(".cncbd").insertAdjacentHTML("beforeend", `<span data-f="${E(f.id)}"></span>`); d = b.querySelector(`.cncbd [data-f="${CSS.escape(f.id)}"]`) }
        d.setAttribute("style", st);
      }
      const tt = b.querySelector('[data-cnc="t"]'); if (tt) tt.textContent = arr.m ? mr(arr.m.t) : arr.f ? (arr.mode === "rb" ? mr(arr.f.b) : mr(arr.f.a)) : tt.textContent;
    }
    el.addEventListener("pointerdown", async e => {
      const w = e.target.closest(".cncw"); if (!w || e.button > 0) return; const b = w.closest(".cnc"); toca();
      try { w.setPointerCapture(e.pointerId) } catch (er) { }
      e.preventDefault(); // que no se seleccioni text mentre s'arrossega
      const x0 = e.clientX, tk = e.target.closest(".cncm"), fg = e.target.closest(".cncfg"), fl = e.target.closest(".cncfl"), maj = e.shiftKey, vora = e.target.closest(".cncfa") ? "ra" : e.target.closest(".cncfb") ? "rb" : "mv";
      const a = arr = { mode: "pend", b, w, x0, mou: 0 }; // es reserva ja, per si el dit s'aixeca abans de tenir el projecte
      const p = await doc(); if (arr && arr !== a) return; if (!p || !cc(p)) { arr = null; return } carrega(p); const c = p.canco, D = durDe(c), t0 = D ? tDe(w, x0, D) : 0; a.p = p;
      const m = D && tk && (c.marques || []).find(x => x.id === tk.dataset.m), f = D && fg && (c.frags || []).find(x => x.id === fg.dataset.f);
      if (m) Object.assign(a, { mode: "mk", m, orig: m.t });
      else if (f) Object.assign(a, { mode: vora, f, orig: { a: f.a, b: f.b }, off: t0 - f.a, dins: vora === "mv" ? (c.marques || []).filter(m => m.t >= f.a && m.t < f.b).map(m => [m, m.t]) : [] }); // en moure un fragment, les seves marques hi van a dins
      else if (D && (fl || maj) && !fragDe(c, t0)) { const [lo, hi] = veins(c, null, t0); Object.assign(a, { mode: "nou", tc: t0, t0: iman(c, t0, w, D), lo, hi }) }
      else { a.mode = "salta"; const fes = () => salta(b, x0); if (au.readyState >= 1) fes(); else au.addEventListener("loadedmetadata", fes, { once: true }) }
      if (a.up) { arr = null; fi(a) }
    });
    el.addEventListener("pointermove", e => {
      const w0 = e.target.closest && e.target.closest(".cncw"); if (w0 && !arr) { const r = w0.getBoundingClientRect(); w0.style.setProperty("--h", Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)).toFixed(4)) }
      if (!arr || arr.mode === "pend" || !e.buttons && e.pointerType === "mouse") return;
      if (arr.mode === "salta") return salta(arr.b, e.clientX);
      const c = arr.p.canco, D = durDe(c), w = arr.w; if (!D) return;
      if (Math.abs(e.clientX - arr.x0) > 3) arr.mou = 1; if (!arr.mou) return;
      const t = tDe(w, e.clientX, D), min = .5;
      if (arr.mode === "mk") arr.m.t = r1(Math.min(D - .1, iman(c, t, w, D, null, null, 1)));
      else if (arr.mode === "mv") { const f = arr.f, L = arr.orig.b - arr.orig.a, [lo, hi] = veins(c, f, arr.orig.a), nm = arr.dins.map(x => x[0].id); let a = t - arr.off; const sa = iman(c, a, w, D, f.id, nm), sb = iman(c, a + L, w, D, f.id, nm); a = sa !== a ? sa : sb !== a + L ? sb - L : a; a = Math.max(lo, Math.min(hi - L, a)); f.a = r1(a); f.b = r1(a + L); const dl = f.a - arr.orig.a; arr.dins.forEach(([m, t0]) => m.t = r1(t0 + dl)) }
      else if (arr.mode === "ra") { const f = arr.f, [lo] = veins(c, f, arr.orig.a); f.a = r1(Math.max(lo, Math.min(f.b - min, iman(c, t, w, D, f.id)))) }
      else if (arr.mode === "rb") { const f = arr.f, [, hi] = veins(c, f, arr.orig.b); f.b = r1(Math.min(hi, Math.max(f.a + min, iman(c, t, w, D, f.id)))) }
      else if (arr.mode === "nou") {
        const v = Math.max(arr.lo, Math.min(arr.hi, iman(c, t, w, D)));
        if (!arr.f) { const us = frs(c).map(f => f.color), col = COL.find(x => !us.includes(x)) || COL[(c.frags || []).length % COL.length]; arr.f = { id: R.uid(), a: 0, b: 0, nom: "", color: col } }
        arr.f.a = r1(Math.min(arr.t0, v)); arr.f.b = r1(Math.max(arr.t0, v));
      }
      pintaArr(arr.b, c);
    });
    let dobl = { id: "", t: 0 };
    const deixa = e => { const a = arr; if (!a) return; if (a.mode === "pend") { a.up = 1; return } arr = null; fi(a, e) };
    function fi(a, e) {
      if (a.mode === "salta" || a.mode === "pend") return; toca();
      const p = a.p, c = p.canco;
      if (!a.mou) { // un clic, sense arrossegar: saltar-hi
        const t = a.mode === "mk" ? a.m.t : a.f && a.mode !== "nou" ? a.f.a : a.mode === "nou" ? a.tc : null; if (t == null) return;
        // dos clics seguits a un fragment = escriure'n el nom (el dblclick no arriba al fragment perquè l'ona captura el punter)
        if (a.f && a.mode !== "nou") { if (dobl.id === a.f.id && Date.now() - dobl.t < 450) { dobl.id = ""; const i = box() && box().querySelector(`.cncfh[data-fh="${CSS.escape(a.f.id)}"] .cncfn`); if (i) { i.focus(); i.select() } } else dobl = { id: a.f.id, t: Date.now() } }
        const go = () => { au.currentTime = t; pintaEstat() }; au.readyState >= 1 ? go() : au.addEventListener("loadedmetadata", go, { once: true }); return;
      }
      if (e && e.type === "pointercancel") { if (a.mode === "mk") a.m.t = a.orig; else if (a.mode !== "nou") { Object.assign(a.f, a.orig); (a.dins || []).forEach(([m, t0]) => m.t = t0) } return pintaMarques(box(), p) }
      if (a.mode === "mk") { const ja = (c.marques || []).find(x => x !== a.m && Math.abs(x.t - a.m.t) < .5); if (ja) { a.m.t = a.orig; H.toast("Ja hi ha una marca a " + mr(ja.t)) } }
      let nou = null;
      if (a.mode === "nou") { if (!a.f || a.f.b - a.f.a < .5) return pintaMarques(box(), p); c.frags = (c.frags || []).concat(a.f); nou = a.f }
      pintaMarques(box(), p); desa(p);
      if (nou) { const i = box() && box().querySelector(`.cncfh[data-fh="${CSS.escape(nou.id)}"] .cncfn`); if (i && !PH()) i.focus(); else H.toast("Fragment fet: posa-li nom a sota") }
    }
    el.addEventListener("pointerup", deixa); el.addEventListener("pointercancel", deixa);
    el.addEventListener("lostpointercapture", e => { if (arr && arr.mode !== "pend" && e.target.closest && e.target.closest(".cncw")) deixa(e) });
    el.addEventListener("keydown", async e => {
      const w = e.target.closest && e.target.closest(".cncw"); if (!w || ![" ", "Enter", "ArrowRight", "ArrowLeft", "Home", "m", "M"].includes(e.key) || ((e.key === "m" || e.key === "M") && (e.metaKey || e.ctrlKey))) return; e.preventDefault(); toca();
      if (e.key === "m" || e.key === "M") { e.stopPropagation(); if (e.altKey || e.repeat) return; const p = await doc(); return p && marca(p) }
      const p = await doc(); if (!p || !p.canco) return; carrega(p);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { au.currentTime = Math.max(0, au.currentTime + (e.key === "ArrowRight" ? 5 : -5)); pintaEstat() }
      else if (e.key === " " || e.key === "Enter") commuta();
      else if (e.key === "Home") { au.currentTime = 0; pintaEstat() }
    });
  }
  // tecla M a qualsevol lloc del Resum d'un videoclip (si no s'està escrivint): marca on sona ara
  document.addEventListener("keydown", async e => {
    if ((e.key !== "m" && e.key !== "M") || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target; if (t && (t.closest("input,textarea,select,[contenteditable],.cncw") || t.isContentEditable)) return;
    if (document.querySelector(".hdlg, .hsel, #hsh:not([hidden]), #sh:not([hidden])")) return; // amb un diàleg o una fitxa oberta, no
    const b = document.querySelector("#s-projecte:not([hidden]) .cnc[data-pid]"); if (!b) return; e.preventDefault();
    const p = (await H.col("proyecto")).find(x => x.id === b.dataset.pid); if (p && cc(p)) marca(p);
  });
  const atura = () => { if (!au.paused) au.pause() }; // el treatment (trt.js) l'atura en obrir-se, perquè no sonin dues cançons
  return { es, card, ajusta, connecta, ocupat, atura };
})();
