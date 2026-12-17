// Pla de rodatge general (resum): una taula per jornada amb la franja horària a l'esquerra i, a la dreta,
// l'escena (capçalera, nombre de plans, números de pla i personatges) o les franges sense rodar (trasllat, dinar, wrap).
// Es fa sol a partir del pla detallat i després tot és editable. Es desa dins el pla: doc.general = {dias:[{id, ref, fecha, ini, fi, h, files:[…]}]}.
// Fila: {id, hora, t:"e"|"b", cap, plans, nums, pers} (escena) o {id, hora, t:"b", text} (franja).
window.PGEN = (() => {
  const E = H.E, { aMin, uid } = R;
  let doc, torna, el, g;
  const save = () => { doc.general = g; H.put(doc) };
  const hh = m => m == null ? "" : `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const rang = (a, b) => a == null ? "" : b == null || b === a ? hh(a) : `${hh(a)} to ${hh(b)}`;
  const horasDia = d => { let t = aMin(d.ready) ?? 540; return d.filas.map(f => { if (f.fija && aMin(f.fija) != null) t = aMin(f.fija); const ini = t; if (["plano", "proceso", "comida"].includes(f.tipo)) t += +f.dur || 0; return { ini, fin: t } }) };
  const IE = { INT: "INT.", EXT: "EXT.", "INT/EXT": "INT./EXT.", "EXT/INT": "EXT./INT." };
  const capEsc = (num, e, set) => {
    const n = num ? "E" + num : "";
    if (e) { const ie = IE[String(e.intext || "").toUpperCase()] || (e.intext ? String(e.intext).toUpperCase() + "." : ""), lloc = [ie, (e.lugar || set || "").toUpperCase()].filter(Boolean).join(" "); return [n, [lloc, String(e.momento || "").toUpperCase()].filter(Boolean).join(" – ")].filter(Boolean).join(" - ") }
    return [n, String(set || "").toUpperCase()].filter(Boolean).join(" - ");
  };
  const persDe = fs => { const v = []; fs.forEach(f => String(f.personajes || "").split(/[,/;+\n]| i | y | and /).map(x => x.trim()).filter(x => x && !/^-+$/.test(x)).forEach(p => { if (!v.some(x => x.toLowerCase() === p.toLowerCase())) v.push(p) })); return v.join(", ") };

  // ---------- des del pla ----------
  function deJornada(d, gt) {
    const hs = horasDia(d), files = []; let set = "", bloc = null, wrap = null;
    const escena = num => gt && num ? gt.escenas.find(e => String(e.num).trim() === String(num).trim()) : null;
    const tanca = () => { if (!bloc) return; const fs = bloc.fs, n = fs.length; files.push({ id: uid(), t: "e", hora: rang(bloc.ini, bloc.fin), cap: capEsc(bloc.esc, escena(bloc.esc), bloc.set), plans: n + (n === 1 ? " pla" : " plans"), nums: fs.map(f => f.num).filter(Boolean).join(" - "), pers: persDe(fs) }); bloc = null };
    d.filas.forEach((f, i) => {
      const h = hs[i];
      if (f.tipo === "plano") { const esc = String(f.esc || "").trim(); if (bloc && (bloc.esc !== esc || (!esc && bloc.set !== set))) tanca(); if (!bloc) bloc = { esc, set, ini: h.ini, fs: [] }; bloc.fs.push(f); bloc.fin = h.fin; return }
      if (f.tipo === "set") { set = String(f.texto || "").replace(/\s*\(continuació\)\s*$/, "").trim(); return }
      tanca();
      if (f.tipo === "wrap") { tanca(); if (wrap == null) wrap = h.ini; files.push({ id: uid(), t: "b", hora: hh(h.ini), text: "WRAP." }); return }
      if (f.tipo === "comida") files.push({ id: uid(), t: "b", hora: rang(h.ini, h.fin), text: "PAUSA DINAR." });
      else if (f.tipo === "proceso") files.push({ id: uid(), t: "b", hora: rang(h.ini, h.fin), text: (String(f.texto || "").trim() || "Procés").replace(/^\S+/, m => m.toUpperCase()).replace(/\.?$/, ".") });
    });
    tanca();
    // la jornada comença a la primera citació (o al ready) i acaba al wrap
    const calls = String(d.calls || "").split("\n").map(x => aMin(x)).filter(x => x != null), ready = aMin(d.ready) ?? 540;
    return { id: uid(), ref: d.id, fecha: d.fecha || "", ini: hh(calls.length ? Math.min(...calls, ready) : ready), fi: hh(wrap != null ? wrap : hs.length ? hs.at(-1).fin : ready), h: "", files };
  }
  async function gtDe() { return doc.gt ? (await H.col("gt")).find(x => x.id === doc.gt) : null }
  async function nou() { const gt = await gtDe(), est = g && g.estil; g = { dias: doc.dias.map(d => deJornada(d, gt)) }; if (est) g.estil = est }
  // jornades noves del pla → s'hi afegeixen; esborrades → fora; i en l'ordre del pla
  async function alDia() {
    const gt = await gtDe(), per = Object.fromEntries(g.dias.map(x => [x.ref, x]));
    const n = doc.dias.map(d => per[d.id] || deJornada(d, gt));
    const refetes = n.filter(x => !g.dias.includes(x)).length, perdudes = g.dias.filter(x => !n.includes(x)).length;
    const canvi = n.length !== g.dias.length || n.some((x, i) => x !== g.dias[i]); g.dias = n;
    if (refetes && perdudes) H.toast("El pla de rodatge ha canviat: s'han refet les jornades noves");
    return canvi;
  }

  // ---------- hores: (feina + dinar) ----------
  const DIN = /DINAR|COMIDA|LUNCH|ALMU[EÉ]RZO/i;
  const parell = s => { const m = String(s || "").match(/(\d{1,2}[:.h]\d{2})\D+(\d{1,2}[:.h]\d{2})/); return m ? [aMin(m[1]), aMin(m[2])] : null };
  const num = x => { const m = Math.round(x * 60), h = Math.floor(m / 60), r = m % 60; return r ? `${h}h${String(r).padStart(2, "0")}` : String(h) };
  function hores(j) {
    if (j.h) return j.h;
    const a = aMin(j.ini), b = aMin(j.fi); if (a == null || b == null) return "";
    let tot = b - a; if (tot < 0) tot += 1440;
    const din = j.files.filter(f => f.t === "b" && DIN.test(f.text || "")).reduce((s, f) => { const p = parell(f.hora); return s + (p ? (p[1] - p[0] + 1440) % 1440 : 0) }, 0);
    return din ? `${num((tot - din) / 60)}+${num(din / 60)}` : num(tot / 60);
  }

  // ---------- traduccions de l'exportació ----------
  // Paraules fixes (límits de paraula que entenen accents). El text lliure que escriguis queda com l'has escrit.
  const W = (w, f = "g") => new RegExp(`(?<![\\p{L}\\d])${w}(?![\\p{L}])`, f + "u");
  const TX = {
    es: [[W("TRASLLATS"), "TRASLADOS"], [W("TRASLLAT"), "TRASLADO"], [W("PAUSA DINAR"), "PAUSA COMIDA"], [W("DINAR"), "COMIDA"], [W("RECOLLIDA"), "RECOGIDA"], [W("PROCÉS"), "PROCESO"], [W("CANVI DE SET"), "CAMBIO DE SET"], [W("MUNTATGE"), "MONTAJE"],
      [W("plans"), "planos"], [W("pla"), "plano"], [W("recursos"), "recursos"], [W("recurs"), "recurso"], [W("detalls"), "detalles"], [W("detall"), "detalle"],
      [W("NIT"), "NOCHE"], [W("DIA"), "DÍA"], [W("TARDA"), "TARDE"], [W("MATÍ"), "MAÑANA"], [W("CAPVESPRE"), "ATARDECER"], [W("VESPRE"), "ANOCHECER"], [W("MATINADA"), "MADRUGADA"]],
    en: [[W("TRASLLATS?"), "TRAVEL"], [W("PAUSA DINAR"), "LUNCH BREAK"], [W("DINAR"), "LUNCH"], [W("RECOLLIDA"), "WRAP OUT"], [W("PROCÉS"), "PROCESS"], [W("CANVI DE SET"), "SET CHANGE"], [W("MUNTATGE"), "SETUP"], [W("ESCENA", "g"), "SCENE"], [W("escena", "g"), "scene"],
      [W("(\\d+) recurs(?:os)? opcionals?"), (m, n) => `${n} optional insert${+n === 1 ? "" : "s"}`], [W("plans"), "shots"], [W("pla"), "shot"], [W("recursos"), "inserts"], [W("recurs"), "insert"], [W("detalls"), "details"], [W("detall"), "detail"],
      [W("NIT"), "NIGHT"], [W("DIA"), "DAY"], [W("TARDA"), "AFTERNOON"], [W("MATÍ"), "MORNING"], [W("CAPVESPRE"), "DUSK"], [W("VESPRE"), "EVENING"], [W("MATINADA"), "DAWN"]]
  };
  const tr = s => { let v = String(s || ""); (TX[R.lang()] || []).forEach(([a, b]) => v = v.replace(a, b)); return v };
  // a la pantalla sempre en català; a l'exportació, en l'idioma triat
  const capDia = (j, exp) => {
    let d = "";
    if (j.fecha) d = new Date(j.fecha + "T12:00").toLocaleDateString(exp ? R.loc() : "ca-ES", { weekday: "long", day: "numeric", month: "long" }).replace(/,/g, "").toUpperCase();
    const h = hores(j);
    return [d, j.ini || j.fi ? `${j.ini || ""} to ${j.fi || ""}` : ""].filter(Boolean).join(" – ") + (h ? ` (${h})` : "");
  };

  // ---------- aspecte (colors, quadrícula i mides) ----------
  // g.estil; si no n'hi ha, el per defecte de Pablo (ajust:plagen) o EST (el del seu PDF)
  const EST = { capBg: "#595959", capTx: "#ffffff", capMida: 13.4, vora: "#000000", gruix: 1, ampla: 100, colH: 16, alt: 6, esp: 12, mida: 11,
    hora: "#000000", cap: "#000000", plans: "#000000", nums: "#000000", pers: "#000000", franja: "#000000", franjaBg: "", dinar: "#000000", dinarBg: "" };
  const S = () => ({ ...EST, ...(g && g.estil || {}) });
  let defecte = null, obert = false;
  async function carregaDefecte() { try { const a = (await H.col("ajust")).find(x => x.id === "ajust:plagen"); defecte = a && a.estil || null } catch (e) { defecte = null } }
  const PAL = ["#000000", "#595959", "#8e8e93", "#d1d1d6", "#ffffff", "#1f3864", "#2f5597", "#0a84ff", "#5ac8fa", "#34c759", "#1e7b34", "#ffcc00", "#ff9500", "#ff3b30", "#c00000", "#af52de", "#f2f2f7", "#fde9d9", "#e2efda", "#ddebf7"];
  const COLS = [["Barra de la jornada", [["capBg", "Fons", 1], ["capTx", "Text"]]], ["Quadrícula", [["vora", "Línies"]]],
    ["Textos", [["hora", "Hores"], ["cap", "Capçalera d'escena"], ["plans", "Nombre de plans"], ["nums", "Números de pla"], ["pers", "Personatges"]]],
    ["Franges", [["franja", "Trasllats i altres"], ["franjaBg", "Fons dels trasllats", 1], ["dinar", "Dinar"], ["dinarBg", "Fons del dinar", 1]]]];
  const RNG = [["Barra de la jornada", [["capMida", "Mida del text", 9, 20, .2, "pt"]]],
    ["Quadrícula", [["gruix", "Gruix de les línies", 0, 4, .25, "px"], ["ampla", "Amplada de la taula", 50, 100, 1, "%"], ["colH", "Amplada de la columna d'hores", 8, 40, 1, "%"], ["alt", "Alçada de les files", 0, 24, 1, "px"], ["esp", "Espai entre línies d'una escena", 0, 30, 1, "px"]]],
    ["Textos", [["mida", "Mida del text", 8, 16, .5, "pt"]]]];
  const clar = c => { const m = String(c || "").match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); return !m || (.299 * parseInt(m[1], 16) + .587 * parseInt(m[2], 16) + .114 * parseInt(m[3], 16)) > 150 };
  const vars = () => { const e = S(); return `--pgcs:${clar(e.capTx) ? "dark" : "light"};--pgcb:${e.capBg || "transparent"};--pgct:${e.capTx};--pgcm:${e.capMida}pt;--pgv:${e.vora};--pgg:${e.gruix}px;--pga:${e.ampla}%;--pgch:${e.colH}%;--pgp:${e.alt}px;--pge:${e.esp}px;--pgm:${e.mida}pt;--pgh:${e.hora};--pgk:${e.cap};--pgl:${e.plans};--pgn:${e.nums};--pgr:${e.pers};--pgf:${e.franja};--pgfb:${e.franjaBg || "transparent"};--pgd:${e.dinar};--pgdb:${e.dinarBg || "transparent"}` };
  const aplica = () => { const p = el.querySelector(".pgpap"); if (p) p.style.cssText = vars() };
  const panell = () => { const e = S(); return `<div class="card pgest"${obert ? "" : " hidden"}><div class="pgeg">
    ${COLS.map(([t, l]) => `<div><h4>${t}</h4>${l.map(([k, n, buit]) => `<div class="pger"><span>${n}</span><button class="pgsw${e[k] ? "" : " buit"}" data-g="col" data-k="${k}"${buit ? " data-buit=1" : ""} style="--c:${e[k] || "transparent"}" title="${n}"></button></div>`).join("")}
      ${(RNG.find(r => r[0] === t) || [0, []])[1].map(([k, n, a, b, st, u]) => `<div class="pger pgrn"><span>${n}</span><input type="range" data-ge="${k}" min="${a}" max="${b}" step="${st}" value="${e[k]}"><output>${String(e[k]).replace(".", ",")} ${u}</output></div>`).join("")}</div>`).join("")}
    </div><div class="ls" style="margin-top:12px"><button class="b2" data-g="estdef">Fer-lo servir als plans nous</button><button class="b2" data-g="estorig">Tornar a l'estil original</button>${defecte ? `<button class="b2" data-g="estdesa">Aplicar el meu estil per defecte</button>` : ""}</div></div>` };
  function paleta(b) {
    const ja = document.querySelector(".pgpal"); if (ja) { const mat = ja.dataset.k === b.dataset.k; ja.remove(); if (mat) return }
    const k = b.dataset.k, e = S(), p = document.createElement("div"); p.className = "pgpal"; p.dataset.k = k;
    p.innerHTML = `<div class="pgpg">${PAL.map(c => `<button data-pc="${c}" style="--c:${c}" class="${(e[k] || "").toLowerCase() === c ? "sel" : ""}" title="${c}"></button>`).join("")}</div>
      <div class="pgph">${b.dataset.buit ? `<button class="b2" data-pc="">Sense color</button>` : ""}<input value="${E(e[k] || "")}" placeholder="#000000" maxlength="7" spellcheck="false"></div>`;
    document.body.appendChild(p);
    const r = b.getBoundingClientRect(), w = p.offsetWidth; p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; p.style.top = (r.bottom + 8 + scrollY) + "px";
    const posa = v => { g.estil = { ...S(), [k]: v }; save(); aplica(); b.style.setProperty("--c", v || "transparent"); b.classList.toggle("buit", !v); p.querySelectorAll("[data-pc]").forEach(x => x.classList.toggle("sel", x.dataset.pc && x.dataset.pc === v)) };
    p.addEventListener("click", ev => { const c = ev.target.closest("[data-pc]"); if (c) { posa(c.dataset.pc); p.querySelector("input").value = c.dataset.pc; if (!c.dataset.pc) p.remove() } });
    p.querySelector("input").addEventListener("input", ev => { const v = ev.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) posa((v[0] === "#" ? v : "#" + v).toLowerCase()) });
    setTimeout(() => {
      const tanca = () => { p.remove(); document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", esc, true); window.removeEventListener("hashchange", tanca) };
      const fora = ev => { if (!p.contains(ev.target) && !b.contains(ev.target)) tanca() }, esc = ev => { if (ev.key === "Escape") { ev.stopPropagation(); tanca() } };
      document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", esc, true); window.addEventListener("hashchange", tanca);
    });
  }

  // ---------- editor ----------
  async function obre(d0, fn) {
    doc = d0; torna = fn; el = document.getElementById("s-planes");
    await carregaDefecte();
    if (doc.general && doc.general.dias) { g = doc.general; if (await alDia()) save() } else { await nou(); if (defecte) g.estil = { ...defecte }; save() }
    pinta();
  }
  const fila = (f, di, ri) => {
    const inp = (k, ph, cls = "") => `<textarea rows="1" class="pgi ${cls}" data-gd="${di}" data-gr="${ri}" data-gf="${k}" placeholder="${ph}">${E(f[k] || "")}</textarea>`;
    const ctl = `<td class="pgc"><button data-g="amunt" data-gd="${di}" data-gr="${ri}" title="Amunt">↑</button><button data-g="avall" data-gd="${di}" data-gr="${ri}" title="Avall">↓</button><button data-g="treu" data-gd="${di}" data-gr="${ri}" title="Treure">×</button></td>`;
    const cos = f.t === "e" ? inp("cap", "E1 - INT. LLOC – DIA", "pgb") + inp("plans", "Nombre de plans", "pgb pgit") + inp("nums", "Números de pla (opcional)") + inp("pers", "Personatges", "pgit")
      : inp("text", "TRASLLAT.", DIN.test(f.text || "") ? "pgb" : "");
    return `<tr class="${f.t === "e" ? "pge" : "pgf"}"><td class="pgh">${inp("hora", "00:00 to 00:00")}</td><td class="pgx">${cos}</td>${ctl}</tr>`;
  };
  function pinta() {
    el.innerHTML = `<div class="bar" style="flex-wrap:wrap"><button class="b2" data-g="torna">← Pla de rodatge</button><b style="font-size:17px">Pla de rodatge general</b><span style="flex:1"></span><button class="b2${obert ? " on" : ""}" data-g="aspecte">Aspecte</button>${R.selLang()}<button class="b2" data-g="pdf">PDF</button><button class="b2" data-g="xls">Excel</button></div>
      <p class="em" style="margin:0 0 14px">Resum de les jornades fet a partir del pla de rodatge. Tot és editable i el que canviïs aquí no toca el pla. Es desa sol.</p>${panell()}
      <div class="pgpap" style="${vars()}">${g.dias.map((j, di) => `<div class="pgd"><table class="pgt"><colgroup><col class="pgc1"><col><col class="pgc3"></colgroup>
        <tr class="pgcap"><td></td><td><div class="pgcd"><span>${E(capDia(j))}</span></div>
          <div class="pgce"><input type="date" data-gd="${di}" data-gj="fecha" value="${E(j.fecha || "")}" title="Data"><input data-gd="${di}" data-gj="ini" value="${E(j.ini || "")}" placeholder="Inici" title="Hora d'inici de la jornada"><span>to</span><input data-gd="${di}" data-gj="fi" value="${E(j.fi || "")}" placeholder="Fi" title="Hora de final de la jornada"><input data-gd="${di}" data-gj="h" value="${E(j.h || "")}" placeholder="${E(hores({ ...j, h: "" }) || "hores")}" title="Hores (feina + dinar). Buit = es calculen soles" style="width:84px"></div></td><td></td></tr>
        ${j.files.map((f, ri) => fila(f, di, ri)).join("")}</table>
        <div class="ls pgad"><button class="b2" data-g="esc" data-gd="${di}">+ Escena</button><button class="b2" data-g="franja" data-gd="${di}">+ Trasllat o pausa</button><span style="flex:1"></span><button class="b2" data-g="refa" data-gd="${di}">Refer aquesta jornada des del pla</button></div></div>`).join("")}</div>
      <div class="ls" style="margin:18px 0 40px"><button class="del" style="margin:0" data-g="reset">Tornar a fer-lo tot des del pla</button></div>`;
    requestAnimationFrame(() => el.querySelectorAll("textarea.pgi").forEach(alca));
  }
  const alca = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px" };
  const refresca = () => { const y = window.scrollY; pinta(); window.scrollTo(0, y) };

  // ---------- exportar ----------
  // PDF descarregat directament (jsPDF), amb les mides, els marges i l'aspecte de pdfHTML (el del PDF de Pablo)
  async function pdfGen() {
    H.toast("Preparant el PDF…");
    let L; try { L = await R.pdfLib() } catch (e) { return H.toast("No s'ha pogut carregar el generador de PDF") }
    const { JS, pt, rgb, netNom } = L, pdf = new JS({ unit: "mm", format: "a4", compress: true }), e = S(), PX = .2646, Hh = pdf.internal.pageSize.getHeight();
    const T = 28, B = 22, tw = 178 * e.ampla / 100, x0 = 16 + (178 - tw) / 2, cw = tw * e.colH / 100, gr = e.gruix > 0 ? Math.max(.1, e.gruix * PX) : 0, pad = (e.alt + 1) * PX;
    const lh = m => m * .3528 * 1.22, col = c => rgb(c) || [0, 0, 0];
    const vora = (x, y, w, h, costats) => { if (!gr) return; pdf.setDrawColor(...col(e.vora)); pdf.setLineWidth(gr); (costats || "tblr").split("").forEach(s => { if (s === "t") pdf.line(x, y, x + w, y); if (s === "b") pdf.line(x, y + h, x + w, y + h); if (s === "l") pdf.line(x, y, x, y + h); if (s === "r") pdf.line(x + w, y, x + w, y + h) }) };
    // un bloc de línies: [{t, st, c, mida, gap}] partides a l'amplada; torna {h, pinta(y)}
    const bloc = (items, w) => {
      const ls = []; items.forEach(it => { pdf.setFont("helvetica", it.st); pdf.setFontSize(it.mida); pdf.splitTextToSize(pt(it.t), w).forEach((l, i) => ls.push({ ...it, l, gap: i ? 0 : it.gap || 0 })) });
      const h = ls.reduce((a, l) => a + l.gap + lh(l.mida), 0);
      return { h, pinta: (cx, y) => { let yy = y; ls.forEach(l => { yy += l.gap; pdf.setFont("helvetica", l.st); pdf.setFontSize(l.mida); pdf.setTextColor(...col(l.c)); pdf.text(l.l, cx, yy + lh(l.mida) * .78, { align: "center" }); yy += lh(l.mida) }) } };
    };
    let y = T;
    g.dias.forEach((j, di) => {
      if (di) y += 40 * PX;
      const cap = bloc([{ t: capDia(j, 1), st: "bold", c: e.capTx, mida: e.capMida }], tw - cw - 4), hc = cap.h + 4 * PX;
      const files = j.files.map(f => {
        const din = DIN.test(f.text || ""), hora = bloc([{ t: f.hora || "", st: "normal", c: e.hora, mida: e.mida * .95 }], cw - 8 * PX);
        const its = f.t === "e" ? [[tr(f.cap), "bold", e.cap], [tr(f.plans), "bolditalic", e.plans], [f.nums, "normal", e.nums], [f.pers, "italic", e.pers]].filter(x => x[0]).map((x, i) => ({ t: x[0], st: x[1], c: x[2], mida: e.mida, gap: i ? e.esp * PX : 0 }))
          : [{ t: tr(f.text), st: din ? "bold" : "normal", c: din ? e.dinar : e.franja, mida: e.mida }];
        const cont = bloc(its, tw - cw - 16 * PX), extra = f.t === "e" ? 0 : 2 * Math.max(2, e.alt) * PX;
        return { f, din, hora, cont, h: Math.max(hora.h, cont.h + extra) + 2 * pad };
      });
      if (y + hc + (files[0] ? files[0].h : 0) > Hh - B) { pdf.addPage(); y = T }
      // capçalera de la jornada
      const bg = rgb(e.capBg); if (bg) { pdf.setFillColor(...bg); pdf.rect(x0 + cw, y, tw - cw, hc, "F") }
      vora(x0, y, cw, hc, "b"); vora(x0 + cw, y, tw - cw, hc); cap.pinta(x0 + cw + (tw - cw) / 2, y + (hc - cap.h) / 2); y += hc;
      files.forEach(r => {
        if (y + r.h > Hh - B) { pdf.addPage(); y = T }
        const fb = r.f.t === "e" ? null : rgb(r.din ? e.dinarBg : e.franjaBg); if (fb) { pdf.setFillColor(...fb); pdf.rect(x0 + cw, y, tw - cw, r.h, "F") }
        vora(x0, y, cw, r.h); vora(x0 + cw, y, tw - cw, r.h);
        r.hora.pinta(x0 + cw / 2, y + (r.h - r.hora.h) / 2); r.cont.pinta(x0 + cw + (tw - cw) / 2, y + (r.h - r.cont.h) / 2); y += r.h;
      });
    });
    const nom = await R.nomArxiu("PDR general", doc);
    pdf.setProperties({ title: nom });
    try { pdf.save(netNom(nom) + ".pdf"); H.toast("PDF descarregat") } catch (x) { H.toast("No s'ha pogut desar el PDF") }
  }
  function excel() {
    const e = S(), A = c => "FF" + String(c || "#ffffff").replace("#", "").toUpperCase();
    const st = e.gruix <= 0 ? null : e.gruix <= 1 ? "thin" : e.gruix <= 2 ? "medium" : "thick";
    const vora = st ? Object.fromEntries(["top", "left", "bottom", "right"].map(k => [k, { style: st, color: { argb: A(e.vora) } }])) : {};
    const tot = 90 * e.ampla / 100, w1 = Math.max(6, tot * e.colH / 100);
    const filas = []; g.dias.forEach((j, i) => {
      if (i) filas.push({ banda: "", color: "#ffffff" });
      filas.push({ banda: capDia(j, 1), color: e.capBg || "#ffffff", fmt: r => { const c = r.getCell(1); c.font = { bold: true, size: e.capMida, color: { argb: A(e.capTx) } }; if (!e.capBg) c.fill = undefined; c.border = vora; r.height = e.capMida * 1.9 } });
      j.files.forEach(f => {
        const din = DIN.test(f.text || ""), parts = f.t === "e" ? [[tr(f.cap), { bold: true, color: e.cap }], [tr(f.plans), { bold: true, italic: true, color: e.plans }], [f.nums, { color: e.nums }], [f.pers, { italic: true, color: e.pers }]].filter(x => x[0]) : [[tr(f.text), { bold: din, color: din ? e.dinar : e.franja }]];
        const linies = parts.reduce((n, [x]) => n + Math.max(1, Math.ceil(String(x).length / (tot - w1))), 0);
        filas.push({ celdas: [f.hora || "", parts.map(x => x[0]).join("\n")], fmt: r => {
          const h = r.getCell(1), c = r.getCell(2), bg = f.t === "e" ? "" : din ? e.dinarBg : e.franjaBg;
          h.font = { size: e.mida * .95, color: { argb: A(e.hora) } };
          c.value = { richText: parts.map(([t, o], n) => ({ text: (n ? "\n" : "") + t, font: { size: e.mida, bold: !!o.bold, italic: !!o.italic, color: { argb: A(o.color) } } })) };
          [h, c].forEach(x => { x.border = vora; x.fill = undefined });
          if (bg) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: A(bg) } };
          r.height = Math.max(18, linies * e.mida * 1.45 + (parts.length - 1) * e.esp * .6 + e.alt * 1.5);
        } });
      });
    });
    R.excel(R.t("pdrg") + " " + (doc.titulo || ""), [{ nombre: R.t("pdrg"), titulo: doc.titulo ? doc.titulo.toUpperCase() : "", sinCab: 1, vertical: 1, cols: [{ l: "", w: w1 }, { l: "", w: tot - w1 }], filas }]);
  }

  // ---------- esdeveniments (només quan és obert) ----------
  const viu = () => el && el.querySelector('[data-g="torna"]') && g;
  document.addEventListener("input", e => {
    const t = e.target; if (!viu() || !el.contains(t)) return;
    if (t.dataset.ge) { const k = t.dataset.ge, u = RNG.flatMap(x => x[1]).find(x => x[0] === k)[5]; g.estil = { ...S(), [k]: +t.value }; save(); aplica(); t.nextElementSibling.textContent = `${String(+t.value).replace(".", ",")} ${u}`; requestAnimationFrame(() => el.querySelectorAll("textarea.pgi").forEach(alca)); return }
    if (t.dataset.gd == null) return;
    const j = g.dias[+t.dataset.gd];
    if (t.dataset.gj) { j[t.dataset.gj] = t.value; save(); const c = t.closest(".pgd").querySelector(".pgcd span"); if (c) c.textContent = capDia(j); const hi = t.closest(".pgce").querySelector('[data-gj="h"]'); if (hi) hi.placeholder = hores({ ...j, h: "" }) || "hores"; return }
    if (t.dataset.gf) { const f = j.files[+t.dataset.gr]; f[t.dataset.gf] = t.value; save(); if (t.tagName === "TEXTAREA") alca(t); if (t.dataset.gf === "text") t.classList.toggle("pgb", DIN.test(t.value)); if (t.dataset.gf === "hora" || t.dataset.gf === "text") { const c = t.closest(".pgd").querySelector(".pgcd span"); if (c) c.textContent = capDia(j); const hi = t.closest(".pgd").querySelector('[data-gj="h"]'); if (hi) hi.placeholder = hores({ ...j, h: "" }) || "hores" } }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-g]"); if (!b || !viu() || !el.contains(b)) return;
    const k = b.dataset.g, j = b.dataset.gd != null ? g.dias[+b.dataset.gd] : null, r = +b.dataset.gr;
    if (k === "torna") { document.querySelector(".pgpal")?.remove(); g = null; return torna() }
    if (k === "aspecte") { obert = !obert; el.querySelector(".pgest").hidden = !obert; b.classList.toggle("on", obert); return }
    if (k === "col") return paleta(b);
    if (k === "estdef") { await H.put({ id: "ajust:plagen", estil: S() }, 1); defecte = S(); H.toast("Els plans generals nous sortiran amb aquest estil"); return refresca() }
    if (k === "estorig") { g.estil = { ...EST }; save(); return refresca() }
    if (k === "estdesa") { g.estil = { ...EST, ...defecte }; save(); return refresca() }
    if (k === "pdf") return pdfGen();
    if (k === "xls") return excel();
    if (k === "esc") { j.files.push({ id: uid(), t: "e", hora: "", cap: "", plans: "", nums: "", pers: "" }); save(); refresca(); el.querySelectorAll(`[data-gd="${b.dataset.gd}"][data-gf="hora"]`).forEach((x, i, a) => i === a.length - 1 && x.focus()) }
    if (k === "franja") { j.files.push({ id: uid(), t: "b", hora: "", text: "TRASLLAT." }); save(); refresca(); el.querySelectorAll(`[data-gd="${b.dataset.gd}"][data-gf="hora"]`).forEach((x, i, a) => i === a.length - 1 && x.focus()) }
    if (k === "amunt" && r > 0) { const [f] = j.files.splice(r, 1); j.files.splice(r - 1, 0, f); save(); refresca() }
    if (k === "avall" && r < j.files.length - 1) { const [f] = j.files.splice(r, 1); j.files.splice(r + 1, 0, f); save(); refresca() }
    if (k === "treu") { j.files.splice(r, 1); save(); refresca() }
    if (k === "refa" && await H.confirma(`Refer la jornada ${+b.dataset.gd + 1} a partir del pla? Es perdran els canvis fets a mà en aquesta jornada.`, { ok: "Refer" })) {
      const d = doc.dias.find(x => x.id === j.ref); if (!d) return H.toast("Aquesta jornada ja no és al pla");
      g.dias[+b.dataset.gd] = deJornada(d, await gtDe()); save(); refresca();
    }
    if (k === "reset" && await H.confirma("Refer tot el pla general a partir del pla de rodatge? Es perdran tots els canvis fets a mà.", { ok: "Refer" })) { await nou(); save(); refresca() }
  });

  // estils (el full es queda en clar, com la resta de documents)
  const st = document.createElement("style");
  st.textContent = `.pgpap{background:#fff;color:#000;border-radius:14px;padding:28px 22px;box-shadow:var(--sh);overflow-x:auto;color-scheme:light}
  .pgd{max-width:840px;margin:0 auto 34px}.pgt{border-collapse:collapse;width:calc(var(--pga) + 84px);max-width:100%;margin:0 auto;table-layout:fixed;font-family:Arial,Helvetica,sans-serif;min-width:480px}
  .pgc1{width:var(--pgch)}.pgc3{width:84px}
  .pgt td{border:var(--pgg) solid var(--pgv);padding:calc(var(--pgp) - 4px) 4px;vertical-align:middle;text-align:center}.pgt td.pgc{border:0;text-align:left;padding:0 0 0 6px;white-space:nowrap}
  .pgt .pgcap td{border:0;padding:0}.pgt .pgcap td:first-child{border-bottom:var(--pgg) solid var(--pgv)}.pgt .pgcap td:nth-child(2){background:var(--pgcb);color:var(--pgct);border:var(--pgg) solid var(--pgv);padding:4px 6px}
  .pgcd{font-weight:700;font-size:var(--pgcm);min-height:18px}.pgce{display:flex;gap:6px;justify-content:center;align-items:center;margin-top:4px;flex-wrap:wrap}.pgce span{font-size:12px;opacity:.8}
  .pgce input{width:62px;background:color-mix(in srgb,currentColor 14%,transparent);border:0;color:inherit;border-radius:6px;padding:3px 6px;font-size:12px;text-align:center;min-height:0;height:24px;color-scheme:var(--pgcs)}.pgce input[type=date]{width:130px}.pgce input::placeholder{color:currentColor;opacity:.8}
  .pgi{display:block;width:100%;resize:none;overflow:hidden;line-height:1.3;border:0;background:transparent;text-align:center;font:inherit;font-size:var(--pgm);color:#000;padding:3px 4px;border-radius:5px;min-height:0;box-shadow:none}.pgi:hover{background:#f2f2f7}.pgi:focus{background:#eef4ff;outline:none}
  .pgi::placeholder{color:#b0b0b5}.pgi.pgb{font-weight:700}.pgi.pgit{font-style:italic}.pge .pgx .pgi+.pgi{margin-top:max(0px,calc(var(--pge) - 6px))}.pgf .pgx .pgi{padding:9px 4px}.pgh .pgi{font-size:calc(var(--pgm) * .95);color:var(--pgh)}
  .pge .pgi[data-gf=cap]{color:var(--pgk)}.pge .pgi[data-gf=plans]{color:var(--pgl)}.pge .pgi[data-gf=nums]{color:var(--pgn)}.pge .pgi[data-gf=pers]{color:var(--pgr)}
  .pgf td.pgx{background:var(--pgfb)}.pgf .pgx .pgi{color:var(--pgf)}.pgf:has(.pgi.pgb) td.pgx{background:var(--pgdb)}.pgf .pgx .pgi.pgb{color:var(--pgd)}
  .pgest{margin:0 0 16px}.pgest[hidden]{display:none}.pgeg{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px 28px}.pgeg h4{margin:4px 0 8px;font-size:13px;font-weight:600;color:var(--ink2)}
  .pger{display:flex;align-items:center;gap:10px;min-height:34px;font-size:14px}.pger>span{flex:1}.pgrn{display:grid;grid-template-columns:1fr auto;gap:0 10px;min-height:0;margin:4px 0 6px}.pgrn input{grid-column:1/-1;grid-row:2;width:100%;accent-color:var(--tint,var(--ink));margin:2px 0 0}.pgrn output{font-size:12px;color:var(--ink2);text-align:right;font-variant-numeric:tabular-nums}
  .pgsw{width:30px;height:22px;border-radius:7px;border:1px solid var(--sep,var(--bd));background:var(--c);cursor:pointer;flex:none}.pgsw.buit{background:linear-gradient(135deg,transparent 46%,#ff3b30 46% 54%,transparent 54%),#fff}
  .pgpal{position:absolute;z-index:9999;background:var(--card);color:var(--ink);border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.22);padding:12px;width:228px}
  .pgpg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.pgpg button{aspect-ratio:1;border-radius:50%;border:1px solid var(--sep,var(--bd));background:var(--c);cursor:pointer}.pgpg button.sel{outline:2px solid var(--tint,var(--ink));outline-offset:2px}
  .pgph{display:flex;gap:8px;margin-top:10px}.pgph input{flex:1;min-width:0;font-family:ui-monospace,monospace;text-transform:lowercase}.pgph .b2{white-space:nowrap}
  .pgc button{border:0;background:none;color:#8e8e93;font-size:15px;width:24px;height:26px;cursor:pointer;border-radius:6px;opacity:0;transition:opacity .15s}.pgt tr:hover .pgc button,.pgc button:focus{opacity:1}.pgc button:hover{background:#f2f2f7;color:#000}
  @media(hover:none){.pgc button{opacity:1}}.pgad{margin:10px auto 0;width:var(--pga);max-width:calc(100% - 84px);box-sizing:border-box;padding-right:0;transform:translateX(-42px)}.pgad .b2{font-size:13px}
  @media(max-width:700px){.pgpap{padding:14px 6px}.pgt{min-width:0;width:100%}.pgt .pgc1{width:min(var(--pgch),26%)}.pgt .pgc3{width:38px}.pgh .pgi{font-size:calc(var(--pgm) * .85);padding:3px 1px;white-space:normal}.pgt td.pgc{padding-left:2px}.pgc button{display:block;width:36px;height:36px;font-size:17px}.pgce{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px}.pgce input{height:32px;width:100%;min-width:0;box-sizing:border-box}.pgce input[type=date],.pgce [data-gj=h]{grid-column:1/-1;width:auto!important}.pgad{flex-wrap:wrap;transform:none;width:auto;max-width:none;margin-right:38px}}`;
  document.head.appendChild(st);
  return { obre };
})();
