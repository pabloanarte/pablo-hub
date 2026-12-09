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
  async function nou() { const gt = await gtDe(); g = { dias: doc.dias.map(d => deJornada(d, gt)) } }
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

  // ---------- editor ----------
  async function obre(d0, fn) {
    doc = d0; torna = fn; el = document.getElementById("s-planes");
    if (doc.general && doc.general.dias) { g = doc.general; if (await alDia()) save() } else { await nou(); save() }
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
    el.innerHTML = `<div class="bar" style="flex-wrap:wrap"><button class="b2" data-g="torna">← Pla de rodatge</button><b style="font-size:17px">Pla de rodatge general</b><span style="flex:1"></span>${R.selLang()}<button class="b2" data-g="pdf">PDF</button><button class="b2" data-g="xls">Excel</button></div>
      <p class="em" style="margin:0 0 14px">Resum de les jornades fet a partir del pla de rodatge. Tot és editable i el que canviïs aquí no toca el pla. Es desa sol.</p>
      <div class="pgpap">${g.dias.map((j, di) => `<div class="pgd"><table class="pgt"><colgroup><col style="width:120px"><col><col style="width:84px"></colgroup>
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
  function pdfHTML() {
    const b = "border:1px solid #000", tdh = `${b};text-align:center;vertical-align:middle;font-size:10.5pt;padding:7px 4px;white-space:nowrap;width:16%`, tdx = `${b};text-align:center;vertical-align:middle;font-size:11pt;padding:6px 8px`;
    return `<style>@page{size:A4 portrait;margin:28mm 16mm 22mm}</style><div class="pgpz" style="font-family:Arial,Helvetica,sans-serif;color:#000;width:178mm;box-sizing:border-box">` + g.dias.map(j => `<table style="border-collapse:collapse;width:100%;margin:0 0 40px;table-layout:fixed">
      <tr style="page-break-after:avoid"><td style="width:16%;border:0;border-bottom:1px solid #000"></td><td style="background:#595959;color:#fff;font-weight:700;text-align:center;font-size:13.4pt;padding:2px 6px;${b}">${E(capDia(j, 1))}</td></tr>` +
      j.files.map(f => `<tr style="page-break-inside:avoid"><td style="${tdh}">${E(f.hora || "")}</td><td style="${tdx}">${f.t === "e"
        ? [f.cap && `<div style="font-weight:700">${E(tr(f.cap))}</div>`, f.plans && `<div style="font-weight:700;font-style:italic;margin-top:12px">${E(tr(f.plans))}</div>`, f.nums && `<div style="margin-top:12px">${E(f.nums)}</div>`, f.pers && `<div style="font-style:italic;margin-top:12px">${E(f.pers)}</div>`].filter(Boolean).join("")
        : `<div style="padding:8px 0;${DIN.test(f.text || "") ? "font-weight:700" : ""}">${E(tr(f.text))}</div>`}</td></tr>`).join("") + `</table>`).join("") + `</div>`;
  }
  function excel() {
    const filas = []; g.dias.forEach((j, i) => {
      if (i) filas.push({ banda: "", color: "#ffffff" });
      filas.push({ banda: capDia(j, 1), color: "#595959", blanco: 1 });
      j.files.forEach(f => { const t = f.t === "e" ? [tr(f.cap), tr(f.plans), f.nums, f.pers].filter(Boolean) : [tr(f.text)]; filas.push({ celdas: [f.hora || "", t.join("\n")], alt: Math.max(22, 15 * t.reduce((n, x) => n + Math.max(1, Math.ceil(String(x).length / 70)), 0) + 8) }) });
    });
    R.excel(R.t("pdrg") + " " + (doc.titulo || ""), [{ nombre: R.t("pdrg"), titulo: doc.titulo ? doc.titulo.toUpperCase() : "", sinCab: 1, cols: [{ l: "", w: 18 }, { l: "", w: 70 }], filas }]);
  }

  // ---------- esdeveniments (només quan és obert) ----------
  const viu = () => el && el.querySelector('[data-g="torna"]') && g;
  document.addEventListener("input", e => {
    const t = e.target; if (!viu() || !el.contains(t) || t.dataset.gd == null) return;
    const j = g.dias[+t.dataset.gd];
    if (t.dataset.gj) { j[t.dataset.gj] = t.value; save(); const c = t.closest(".pgd").querySelector(".pgcd span"); if (c) c.textContent = capDia(j); const hi = t.closest(".pgce").querySelector('[data-gj="h"]'); if (hi) hi.placeholder = hores({ ...j, h: "" }) || "hores"; return }
    if (t.dataset.gf) { const f = j.files[+t.dataset.gr]; f[t.dataset.gf] = t.value; save(); if (t.tagName === "TEXTAREA") alca(t); if (t.dataset.gf === "text") t.classList.toggle("pgb", DIN.test(t.value)); if (t.dataset.gf === "hora" || t.dataset.gf === "text") { const c = t.closest(".pgd").querySelector(".pgcd span"); if (c) c.textContent = capDia(j); const hi = t.closest(".pgd").querySelector('[data-gj="h"]'); if (hi) hi.placeholder = hores({ ...j, h: "" }) || "hores" } }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-g]"); if (!b || !viu() || !el.contains(b)) return;
    const k = b.dataset.g, j = b.dataset.gd != null ? g.dias[+b.dataset.gd] : null, r = +b.dataset.gr;
    if (k === "torna") { g = null; return torna() }
    if (k === "pdf") return R.pdf(pdfHTML(), false);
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
  .pgd{max-width:760px;margin:0 auto 34px}.pgt{border-collapse:collapse;width:100%;table-layout:fixed;font-family:Arial,Helvetica,sans-serif;min-width:480px}
  .pgt td{border:1px solid #000;padding:2px 4px;vertical-align:middle;text-align:center}.pgt td.pgc{border:0;text-align:left;padding-left:6px;white-space:nowrap}
  .pgt .pgcap td{border:0}.pgt .pgcap td:first-child{border-bottom:1px solid #000}.pgt .pgcap td:nth-child(2){background:#595959;color:#fff;border:1px solid #000;padding:4px 6px}
  .pgcd{font-weight:700;font-size:14px;min-height:18px}.pgce{display:flex;gap:6px;justify-content:center;align-items:center;margin-top:4px;flex-wrap:wrap}.pgce span{font-size:12px;opacity:.8}
  .pgce input{width:62px;background:rgba(255,255,255,.14);border:0;color:#fff;border-radius:6px;padding:3px 6px;font-size:12px;text-align:center;min-height:0;height:24px;color-scheme:dark}.pgce input[type=date]{width:130px}.pgce input::placeholder{color:rgba(255,255,255,.85)}
  .pgi{display:block;width:100%;resize:none;overflow:hidden;line-height:1.3;border:0;background:transparent;text-align:center;font:inherit;font-size:14px;color:#000;padding:3px 4px;border-radius:5px;min-height:0;box-shadow:none}.pgi:hover{background:#f2f2f7}.pgi:focus{background:#eef4ff;outline:none}
  .pgi::placeholder{color:#b0b0b5}.pgi.pgb{font-weight:700}.pgi.pgit{font-style:italic}.pge .pgx .pgi+.pgi{margin-top:6px}.pgf .pgx .pgi{padding:9px 4px}.pgh .pgi{font-size:13px}
  .pgc button{border:0;background:none;color:#8e8e93;font-size:15px;width:24px;height:26px;cursor:pointer;border-radius:6px;opacity:0;transition:opacity .15s}.pgt tr:hover .pgc button,.pgc button:focus{opacity:1}.pgc button:hover{background:#f2f2f7;color:#000}
  @media(hover:none){.pgc button{opacity:1}}.pgad{margin:10px 84px 0 0}.pgad .b2{font-size:13px}
  @media(max-width:700px){.pgpap{padding:14px 6px}.pgt{min-width:0}.pgt col:first-child{width:62px!important}.pgt col:last-child{width:38px!important}.pgh .pgi{font-size:12px;padding:3px 1px;white-space:normal}.pgt td.pgc{padding-left:2px}.pgc button{display:block;width:36px;height:36px;font-size:17px}.pgce{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px}.pgce input{height:32px;width:100%;min-width:0;box-sizing:border-box}.pgce input[type=date],.pgce [data-gj=h]{grid-column:1/-1;width:auto!important}.pgad{flex-wrap:wrap;margin-right:38px}}`;
  document.head.appendChild(st);
  return { obre };
})();
