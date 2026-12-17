// Guiones técnicos: tabla editable por escenas, con colores por escala, imágenes, pegar desde Sheets y exportar a PDF/Excel.
(() => {
  const { E, escColor, escNorm, ESC, FILA, BANDA, uid } = R, el = document.getElementById("s-guiones");
  // Columnes base del guió tècnic (l'ordre, les visibles i les columnes pròpies es configuren a "Columnes").
  const BASE = [
    { k: "num", l: "Pl.", w: 46 }, { k: "sujeto", l: "Subjecte", w: 120 }, { k: "escala", l: "Escala", w: 74, t: "escala" },
    { k: "angulo", l: "Ang. vertical", w: 112, dl: "dl-av" }, { k: "posicion", l: "Ang. horitzontal", w: 124, dl: "dl-ah" }, { k: "mov", l: "Moviment", w: 104 },
    { k: "soporte", l: "Suport", w: 90 }, { k: "lente", l: "Òptica", w: 64 }, { k: "sonido", l: "So", w: 74 }, { k: "fps", l: "FPS", w: 50 },
    { k: "desc", l: "Descripció", w: 230 }, { k: "accion", l: "Acció / diàleg", w: 210 }, { k: "notas", l: "Notes", w: 160 },
    { k: "set", l: "Set", w: 110 }, { k: "loc", l: "Localització", w: 150, t: "loc" }, { k: "dur", l: "Min. rodatge", w: 64 }, { k: "img", l: "Imatge", w: 140, t: "img" }
  ];
  const AMB_MIN = ["Videoclip", "Publicitat"]; // tipus de projecte que mostren "Min. rodatge" per defecte
  let doc = null;
  const totes = () => { const o = (doc.cols || []).filter(k => BASE.some(c => c.k === k) || (doc.custom || {})[k]); BASE.forEach((c, i) => { if (o.includes(c.k)) return; const a = i && o.indexOf(BASE[i - 1].k); a >= 0 && i ? o.splice(a + 1, 0, c.k) : o.push(c.k) }); Object.keys(doc.custom || {}).forEach(k => { if (!o.includes(k)) o.push(k) }); return o.map(k => BASE.find(c => c.k === k) || { k, l: doc.custom[k], w: (doc.customW || {})[k] || 150 }) };
  const vis = () => totes().filter(c => !(doc.ocultas || []).includes(c.k));
  // Columnes per defecte: les desades com a predeterminades o, si no, totes menys FPS (i Min. rodatge si el projecte no és videoclip ni publicitat)
  async function perDefecte(d) {
    const aj = (await H.col("ajust")).find(x => x.id === "ajust:gt"), p = (await H.col("proyecto")).find(x => x.id === d.proyecto);
    if (aj) { d.cols = aj.cols.slice(); d.custom = { ...(aj.custom || {}) }; d.ocultas = aj.ocultas.slice(); d.colsAuto = false; return }
    d.cols = BASE.map(c => c.k); d.custom = d.custom || {}; d.ocultas = ["fps"].concat(p && AMB_MIN.includes(p.categoria) ? [] : ["dur"]); d.colsAuto = true;
  }
  const save = () => H.put(doc);
  const planos = () => doc.escenas.flatMap(e => e.planos);
  const minTot = l => l.reduce((a, p) => a + (+p.dur || 0), 0);

  // ---------- lista de guiones ----------
  let ver = 0, sol = null; // sol = id del GT obert directament perquè és l'únic del projecte
  async function lista(totes) {
    doc = null; const v = ++ver;
    const [gs0, ps] = await Promise.all([H.col("gt"), H.col("proyecto")]); const gs = gs0.filter(H.dePj);
    if (v !== ver) return;
    // dins un projecte amb un sol guió tècnic: s'obre directament (la llista surt amb «+ Un altre»)
    if (!totes && H.pj() && H.pj() !== "-" && gs.length === 1) { sol = gs[0].id; return abrir(sol) }
    const pn = id => (ps.find(x => x.id === id) || {}).titulo || "";
    el.innerHTML = `<div class="bar"><span style="flex:1"></span><button class="b2" data-k="importar">Importar PDF, Excel o Google Sheets</button><button class="b" data-k="nuevo">+ Guió tècnic</button></div><div class="hl">` +
      (gs.length ? gs.slice().sort((a, b) => (b.mod || 0) - (a.mod || 0)).map(g => { const pl = g.escenas.flatMap(e => e.planos); return `<div class="r" data-k="abre" data-id="${g.id}"><i class="dot" style="background:#3b4a5a"></i><div class="g"><b>${E(g.titulo || "Sense títol")}</b><small>${E([pn(g.proyecto), g.escenas.length + (g.escenas.length === 1 ? " escena" : " escenes"), pl.length + (pl.length === 1 ? " pla" : " plans"), minTot(pl) ? Math.round(minTot(pl) / 6) / 10 + " h de rodatge" : ""].filter(Boolean).join(" · "))}</small></div></div>` }).join("")
        : `<p class="em">Encara no hi ha guions tècnics. Crea'n un de nou o enganxa'n un des de Google Sheets.</p>`) + `</div>`;
  }

  // ---------- editor ----------
  // «4.3» = escena 4, pla 3: el número del pla sense l'escena davant (si l'escena no té número, agafa el del pla)
  const normGT = g => { let c = 0; g.escenas.forEach(e => e.planos.forEach(p => { const [e2, n] = R.plNorm(e.num, p.num); if (!String(e.num ?? "").trim() && e2) { e.num = e2; c = 1 } if (n !== String(p.num ?? "").trim() && !e.planos.some(q => q !== p && String(q.num ?? "").trim() === n)) { p.num = n; c = 1 } })); return c }; // sense duplicar números
  async function abrir(id) {
    ++ver; doc = (await H.col("gt")).find(x => x.id === id); if (!doc) return;
    // «4.3» = escena 4, pla 3: el número del pla sense l'escena davant
    let canvi = normGT(doc);
    if (!doc.titulo && doc.proyecto) { const t = await R.projTitol(doc.proyecto); if (t) { doc.titulo = t; canvi = 1 } }
    if (canvi) save(); await LOC.carrega().catch(() => { }); if (!doc.ocultas || !doc.cols) { await perDefecte(doc); save() } pintar() }
  function celda(c, p, ei, pi) {
    const d = `data-e="${ei}" data-p="${pi}" data-f="${c.k}"`;
    if (c.t === "img") return `<td class="ci" ${d}>${p.img ? `<div class="thumb"><img src="${R.imgUrl(p.img)}" data-k="ver" alt=""><button data-k="qimg" ${d} title="Treure">×</button></div>` : `<label class="addimg">＋ imatge<input type="file" accept="image/*" data-k="img" ${d} hidden></label>`}</td>`;
    if (c.t === "loc") { const e = doc.escenas[ei]; return `<td class="cloc"><button class="lcbt" data-k="ploc" data-e="${ei}" data-p="${pi}" title="${p.loc ? "Localització d'aquest pla" : e.loc ? "La de l'escena (clica per canviar-la només en aquest pla)" : "Vincular una localització"}">${LOC.chip(p.loc || e.loc, "＋", !p.loc)}</button></td>` }
    if (c.t === "escala") return `<td class="esct"><input class="cel esc" list="dl-esc" value="${E(p.escala || "")}" ${d} style="${pastilla(p.escala)}" placeholder="—"></td>`;
    if (c.dl) return `<td><input class="cel" list="${c.dl}" ${d} value="${E(p[c.k] || "")}"></td>`;
    return `<td><textarea class="cel" rows="1" ${d}>${E(p[c.k] || "")}</textarea></td>`;
  }
  // Avís quan el guió (desglossament) ha canviat després de fer aquest guió tècnic
  async function avis() {
    const box = el.querySelector("#gtav"); if (!box || !doc || !window.DESG || !DESG.diferencies) return;
    const ds = await H.col("desg"), pj = doc.proyecto && (await H.col("proyecto")).find(p => p.id === doc.proyecto);
    let d = doc.desg && ds.find(x => x.id === doc.desg);
    if (!d) { const c = pj && pj.desg && ds.find(x => x.id === pj.desg); box.innerHTML = c ? `<div class="gtav"><span>Aquest guió tècnic no està vinculat al guió del projecte, i no et podrà avisar quan canviï.</span><button class="b2" data-k="gtvincula">Vincular-lo</button></div>` : ""; return }
    const x = DESG.diferencies(doc, d), n = x.nous.length + x.canvis.length + x.fora.length;
    el.querySelectorAll("tr.eh .gtcv").forEach(t => t.remove());
    x.canvis.forEach(e => { const i = doc.escenas.indexOf(e), tr = el.querySelector(`tr.eh[data-e="${i}"] .ehd`); tr && tr.insertAdjacentHTML("beforeend", `<span class="gtcv">Canviada al guió</span>`) });
    x.fora.forEach(e => { const i = doc.escenas.indexOf(e), tr = el.querySelector(`tr.eh[data-e="${i}"] .ehd`); tr && tr.insertAdjacentHTML("beforeend", `<span class="gtcv">Ja no és al guió</span>`) });
    const ll = l => l.map(e => E(e.num || "?")).join(", ");
    box.innerHTML = n ? `<div class="gtav"><span><b>El guió ha canviat.</b> ${[x.nous.length && `${x.nous.length} ${x.nous.length === 1 ? "escena nova" : "escenes noves"} (${ll(x.nous)})`, x.canvis.length && `${x.canvis.length} ${x.canvis.length === 1 ? "escena canviada" : "escenes canviades"} (${ll(x.canvis)})`, x.fora.length && `${x.fora.length} ${x.fora.length === 1 ? "escena que ja no hi és" : "escenes que ja no hi són"} (${ll(x.fora)})`].filter(Boolean).join(" · ")}.</span>
      ${x.nous.length ? `<button class="b2" data-k="gtnous">Afegir les noves</button>` : ""}${x.canvis.length ? `<button class="b2" data-k="gtcap">Actualitzar capçaleres</button>` : ""}<button class="b2" data-k="gtrevisat">Ja ho he revisat</button></div>` : "";
  }
  async function aplicaAvis(k) {
    const d = (await H.col("desg")).find(x => x.id === doc.desg); if (!d) return;
    const x = DESG.diferencies(doc, d), de = s => ({ num: s.num, intext: s.intext, lugar: s.set, momento: s.moment, paginas: s.pag });
    if (k === "gtnous") x.nous.forEach(s => { const j = d.escenes.indexOf(s); let pos = -1; for (let q = j - 1; q >= 0 && pos < 0; q--) pos = doc.escenas.findIndex(e => e.dsg === d.escenes[q].id); const n = { id: uid(), dsg: s.id, pet: DESG.firma(s), ...de(s), sinopsis: [s.pers && "Personatges: " + s.pers, s.atrezzo && "Atrezzo: " + s.atrezzo, s.vestuari && "Vestuari: " + s.vestuari, s.notes].filter(Boolean).join("\n"), planos: [] }; n.planos.push(nuevoPlano(n)); doc.escenas.splice(pos + 1, 0, n) });
    if (k === "gtcap") x.canvis.forEach(e => { const s = d.escenes.find(y => y.id === e.dsg); Object.assign(e, de(s), { pet: DESG.firma(s) }) });
    if (k === "gtrevisat") { x.canvis.forEach(e => { const s = d.escenes.find(y => y.id === e.dsg); e.pet = DESG.firma(s) }); x.fora.forEach(e => e.fora = true); doc.ignora = (doc.ignora || []).concat(x.nous.map(s => s.id)) }
    save(); pintar();
  }
  async function vincula() {
    const pj = (await H.col("proyecto")).find(p => p.id === doc.proyecto), d = pj && (await H.col("desg")).find(x => x.id === pj.desg); if (!d) return;
    doc.desg = d.id; doc.escenas.forEach(e => { const s = d.escenes.find(y => String(y.num) === String(e.num)); if (s) { e.dsg = s.id; e.pet = DESG.firma(s) } });
    save(); pintar(); H.toast("Vinculat al guió del projecte");
  }
  function pintar() {
    setTimeout(avis, 0); R.persTanca();
    const cs = vis(), sets = [...new Set(doc.escenas.map(e => e.lugar).concat(planos().map(p => p.set)).filter(Boolean))];
    H.col("proyecto").then(ps => { const s = el.querySelector("#gt-proy"); if (s) s.innerHTML = `<option value="">Sense projecte</option>` + ps.filter(p => H.meu(p) || p.id === doc.proyecto).map(p => `<option value="${p.id}" ${p.id === doc.proyecto ? "selected" : ""}>${E(p.titulo || "")}</option>`).join("") });
    const pl = planos();
    el.innerHTML = `<div class="bar tb"><button class="b2" data-k="volver"${sol === doc.id && doc.proyecto === H.pj() ? ` title="Importar o crear un altre guió tècnic">+ Un altre` : `>← Guions`}</button><input class="tt" data-d="titulo" value="${E(doc.titulo || "")}" placeholder="Títol del guió" style="max-width:320px;font-weight:700">
      <select id="gt-proy" data-d="proyecto" style="width:auto"></select><input data-d="version" value="${E(doc.version || "")}" placeholder="Versió" style="width:110px"><span style="flex:1"></span>${R.fullBtn()}
      </div>${doc.font ? `<p class="em" style="margin:-4px 0 8px">Importat de ${doc.font.id ? `<a href="#" data-k="fontv">«${E(doc.font.nombre || "arxiu")}»</a>` : doc.font.url ? `<a href="${E(doc.font.url)}" target="_blank" rel="noopener">Google Sheets ↗</a>` : "un arxiu"}${doc.font.data ? " · " + H.fecha(doc.font.data) : ""}</p>` : ""}
      <div class="bar tb"><button class="b2" data-k="pegar">Enganxar des de Sheets</button><button class="b2" data-k="nova" title="Torna a importar el GT des d'una versió nova (PDF, Excel o Sheets) i manté localitzacions, fets i vincles amb el pla">${doc.font ? "Actualitzar amb una versió nova" : "Importar una versió nova"}</button><button class="b2" data-k="cols">Columnes</button><button class="b2" data-k="renum">Renumerar</button><span style="flex:1"></span>
      <button class="b2" data-k="colors">Colors</button>${R.selLang()}<button class="b2" data-k="pdf">PDF</button><button class="b2" data-k="xls">Excel</button><button class="b" data-k="plan">Crear pla de rodatge →</button></div>
      <div id="gtav"></div>
      <div class="gtsum"><span><b>${doc.escenas.length}</b>${doc.escenas.length === 1 ? "escena" : "escenes"}</span><span><b>${pl.length}</b>${pl.length === 1 ? "pla" : "plans"}</span>${minTot(pl) ? `<span><b>${String(Math.round(minTot(pl) / 6) / 10).replace(".", ",")} h</b>de rodatge</span>` : ""}<span><b>${pl.filter(p => p.ok).length}/${pl.length}</b>fets</span><span class="gtbar"><i style="width:${pl.length ? Math.round(pl.filter(p => p.ok).length / pl.length * 100) : 0}%"></i></span>
        <span class="lg" style="margin:0 0 0 auto">${ESC.filter(x => x[1]).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</span></div>
      <div class="shw"><table class="gt" style="table-layout:fixed;width:${70 + cs.reduce((a, c) => a + c.w, 0) + 64}px"><colgroup><col style="width:70px">${cs.map(c => `<col style="width:${c.w}px">`).join("")}<col style="width:64px"></colgroup><thead><tr><th></th>${cs.map(c => `<th>${E(c.l)}</th>`).join("")}<th></th></tr></thead><tbody>` +
      doc.escenas.map((e, ei) => `<tr class="eh" data-e="${ei}" style="--c:${e.color || BANDA.escena}"><td colspan="${cs.length + 2}"><div class="ehd">
        <span class="hd" draggable="true" data-dragesc="${ei}">⋮⋮</span><i class="scol" data-k="cesc" data-e="${ei}" title="Canviar el color de l'escena"></i><b class="num">ESC</b><input data-se="${ei}" data-f="num" value="${E(e.num || "")}" style="width:46px;font-weight:700">
        <select data-se="${ei}" data-f="intext">${["", "INT", "EXT", "INT/EXT"].map(o => `<option ${o === (e.intext || "") ? "selected" : ""}>${o}</option>`).join("")}</select>
        <input data-se="${ei}" data-f="lugar" value="${E(e.lugar || "")}" placeholder="Lloc / set" style="width:200px">${(() => { const sg = !e.loc && LOC.suggereix(e.lugar, doc.proyecto); return sg ? `<button class="lcbt" data-k="eloc" data-e="${ei}" data-sug="${sg.id}" title="Clica per vincular-la (té el mateix nom que el set)"><span class="lcchip sug">📍 ${E(sg.nom)}?</span></button>` : `<button class="lcbt" data-k="eloc" data-e="${ei}" title="Localització de l'escena (base de dades de Localitzacions)">${LOC.chip(e.loc, "📍 Localització")}</button>` })()}<input data-se="${ei}" data-f="momento" list="dl-mom" value="${E(e.momento || "")}" placeholder="Dia / nit" style="width:110px">
        <input data-se="${ei}" data-f="paginas" value="${E(e.paginas || "")}" placeholder="Pàg." style="width:64px"><input data-se="${ei}" data-f="sinopsis" value="${E(e.sinopsis || "")}" placeholder="Sinopsi de l'escena" style="flex:1;min-width:160px">
        <small class="meta">${e.planos.filter(p => p.ok).length ? e.planos.filter(p => p.ok).length + "/" : ""}${e.planos.length} ${e.planos.length === 1 ? "pla" : "plans"}${minTot(e.planos) ? " · " + minTot(e.planos) + " min" : ""}</small>
        <button class="x" data-k="delesc" data-e="${ei}" title="Esborrar escena">×</button></div></td></tr>` +
        e.planos.map((p, pi) => `<tr class="pr" draggable="false" data-e="${ei}" data-p="${pi}" style="${p.color ? "background:" + FILA[p.color] : ""}${p.ok ? ";opacity:.55" : ""}">
          <td class="hdc"><span class="hd" draggable="true" data-drag="${ei},${pi}">⋮⋮</span><input type="checkbox" data-k="ok" data-e="${ei}" data-p="${pi}" ${p.ok ? "checked" : ""} title="Fet"><i class="cdot${p.color ? " on" : ""}" data-k="color" data-e="${ei}" data-p="${pi}" style="background:${FILA[p.color] || "#fff"}" title="Color de fila"></i></td>` +
          cs.map(c => celda(c, p, ei, pi)).join("") + `<td class="acc"><button data-k="dup" data-e="${ei}" data-p="${pi}" title="Duplicar">⧉</button><button data-k="del" data-e="${ei}" data-p="${pi}" title="Esborrar">×</button></td></tr>`).join("") +
        `<tr><td></td><td colspan="${cs.length + 1}"><button class="addrow" data-k="addp" data-e="${ei}">+ pla</button></td></tr>`).join("") +
      `</tbody></table></div><div class="gtfoot"><button class="b2" data-k="addesc">+ Escena</button><span class="lg" style="margin:0 0 0 8px">Arrossega ⋮⋮ per reordenar · deixa anar una imatge sobre una fila per afegir-la</span><button class="del" data-k="delgt">Eliminar guió</button></div>
      <datalist id="dl-av">${["Normal", "Picat", "Contrapicat", "Zenital", "Nadir", "Holandès"].map(x => `<option value="${x}">`).join("")}</datalist><datalist id="dl-ah">${["Frontal", "3/4", "Perfil", "Dorsal", "POV"].map(x => `<option value="${x}">`).join("")}</datalist><datalist id="dl-esc">${ESC.map(x => `<option value="${x[0]}">`).join("")}</datalist><datalist id="dl-set">${sets.map(s => `<option value="${E(s)}">`).join("")}</datalist>
      <datalist id="dl-mom">${["DIA", "NIT", "MATINADA", "CAPVESPRE", "HORA MÀGICA"].map(x => `<option value="${x}">`).join("")}</datalist>`;
    R.ajusta(el);
  }
  const pastilla = v => R.escStyle(v);
  const nuevoPlano = e => ({ id: uid(), num: String((e.planos.length ? +e.planos.at(-1).num || e.planos.length : 0) + 1), set: e.lugar || "" });

  // ---------- eventos ----------
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k, ei = +b.dataset.e, pi = +b.dataset.p;
    if (k === "nuevo") { const d = { id: H.uid("gt"), titulo: await R.projTitol(H.pj() === "-" ? "" : H.pj()), proyecto: H.pj() === "-" ? "" : H.pj(), escenas: [{ id: uid(), num: "1", intext: "INT", lugar: "", planos: [] }] }; d.escenas[0].planos.push(nuevoPlano(d.escenas[0])); await perDefecte(d); await H.put(d, 1); doc = d; pintar(); el.querySelector(".tt").focus(); return }
    if (k === "abre") return abrir(b.dataset.id);
    if (k === "eloc" && doc) {
      const es = doc.escenas[ei], v = b.dataset.sug || await LOC.tria({ actual: es.loc, proj: doc.proyecto, sug: es.lugar, titol: `Localització de l'escena ${es.num || ""}` }); if (v === null) return;
      if (b.dataset.sug && doc.proyecto) { const l = LOC.get(v); if (l && !(l.proyectos || []).includes(doc.proyecto)) { l.proyectos = (l.proyectos || []).concat(doc.proyecto); H.put(l, 1) } }
      v ? es.loc = v : delete es.loc;
      // les altres escenes del mateix set sense localització: totes d'un cop
      const n = LOC.norm(es.lugar), alt = v && n ? doc.escenas.filter(x => x !== es && !x.loc && LOC.norm(x.lugar) === n) : [];
      if (alt.length && await H.confirma(`Posar «${LOC.nom(v)}» també a les altres ${alt.length} ${alt.length === 1 ? "escena" : "escenes"} de «${es.lugar}»?`, { ok: "Posar-la" })) alt.forEach(x => x.loc = v);
      save(); return pintar();
    }
    if (k === "ploc" && doc) { const es = doc.escenas[ei], p = es.planos[pi], v = await LOC.tria({ actual: p.loc, proj: doc.proyecto, hered: es.loc && LOC.nom(es.loc), titol: `Localització del pla ${p.num || ""}` }); if (v === null) return; v && v !== es.loc ? p.loc = v : delete p.loc; save(); return pintar() }
    if (k === "fontv" && doc && doc.font) { e.preventDefault(); return window.PDFV && /\.pdf$/i.test(doc.font.nombre || "") ? PDFV.obre(doc.font.id, doc.font.nombre) : window.open("/api/archivo/" + doc.font.id, "_blank") }
    if (k === "nova" && doc) return IMP.dialeg("gt", async (escenes, font) => {
      // versió nova: el contingut nou, però els plans amb el mateix número (de la mateixa escena) conserven id (vincles amb el pla de rodatge, storyboard i script), localització, «fet» i la imatge si la nova no en porta
      const vellE = new Map(doc.escenas.map(e => [String(e.num), e])); let mant = 0;
      for (const e of escenes) {
        const v = vellE.get(String(e.num)); if (!v) continue; if (v.loc && !e.loc) e.loc = v.loc; if (v.color && !e.color) e.color = v.color;
        const vp = new Map((v.planos || []).map(p => [String(p.num), p]));
        for (const p of e.planos) { const q = vp.get(String(p.num)); if (!q) continue; p.id = q.id; mant++; ["loc", "ok", "storyboard"].forEach(k => { if (q[k] != null && p[k] == null) p[k] = q[k] }); if (!p.img && q.img) p.img = q.img }
      }
      doc.escenas = escenes; if (font) doc.font = { ...font, data: H.today() }; doc.versions = (doc.versions || 0) + 1;
      if (escenes.some(e => e.planos.some(p => p.img))) doc.ocultas = (doc.ocultas || []).filter(x => x !== "img");
      await H.put(doc, 1); pintar(); H.toast(`Actualitzat: ${escenes.reduce((a, e) => a + e.planos.length, 0)} plans (${mant} ja hi eren i mantenen els vincles)`);
    }, { titol: "Versió nova del guió tècnic", avis: "Substitueix el contingut per la versió nova. Els plans amb el mateix número mantenen la localització, si estan fets i els vincles amb el pla de rodatge, el storyboard i el part de script." });
    if (k === "importar") return IMP.dialeg("gt", async (escenes, font) => { normGT({ escenas: escenes }); const d = { id: H.uid("gt"), titulo: await R.projTitol(H.pj() === "-" ? "" : H.pj()) || "Guió importat", proyecto: H.pj() === "-" ? "" : H.pj(), escenas: escenes, ...(font ? { font: { ...font, data: H.today() } } : {}) }; await perDefecte(d); if (escenes.some(e => e.planos.some(p => p.dur))) d.ocultas = d.ocultas.filter(x => x !== "dur"); if (escenes.some(e => e.planos.some(p => p.img))) d.ocultas = d.ocultas.filter(x => x !== "img"); await H.put(d, 1); doc = d; pintar(); H.toast(escenes.reduce((a, e) => a + e.planos.length, 0) + " plans importats"); const t = el.querySelector(".tt"); t && (t.focus(), t.select()) });
    if (!doc) return;
    if (k === "gtnous" || k === "gtcap" || k === "gtrevisat") return aplicaAvis(k);
    if (k === "gtvincula") return vincula();
    if (k === "volver") { R.full(false); return lista(1) }
    if (k === "full") return R.full();
    if (k === "colors") return R.colorsPanell();
    if (k === "addp") { doc.escenas[ei].planos.push(nuevoPlano(doc.escenas[ei])); save(); pintar(); const t = el.querySelectorAll(`tr.pr[data-e="${ei}"] textarea`); t.length && t[t.length - (vis().length - 2)]?.focus() }
    if (k === "addesc") { const u = doc.escenas.at(-1); const n = { id: uid(), num: String((+(u && u.num) || doc.escenas.length) + 1), intext: "INT", lugar: "", planos: [] }; n.planos.push(nuevoPlano(n)); doc.escenas.push(n); save(); pintar() }
    if (k === "delesc" && await H.confirma("Esborrar l'escena i els seus plans?")) { doc.escenas.splice(ei, 1); save(); pintar() }
    if (k === "cesc") { const C = ["#3b4a5a", "#7a1f2b", "#1f4e79", "#2e6b3a", "#6b3fa0", "#b35c00", "#555"], i = C.indexOf(doc.escenas[ei].color || C[0]); doc.escenas[ei].color = C[(i + 1) % C.length]; save(); pintar() }
    if (k === "dup") { const p = doc.escenas[ei].planos[pi]; doc.escenas[ei].planos.splice(pi + 1, 0, { ...p, id: uid(), ok: false }); save(); pintar() }
    if (k === "del" && await H.confirma("Esborrar aquest pla?")) { doc.escenas[ei].planos.splice(pi, 1); save(); pintar() }
    if (k === "delgt" && await H.confirma("Eliminar aquest guió tècnic sencer? No es pot desfer.")) { await H.del(doc); doc = null; H.toast("Guió eliminat"); return lista() }
    if (k === "ok") { doc.escenas[ei].planos[pi].ok = b.checked; save(); const y = window.scrollY, x = el.querySelector(".shw")?.scrollLeft, sy = el.querySelector(".shw")?.scrollTop; pintar(); window.scrollTo(0, y); const w = el.querySelector(".shw"); if (w) { w.scrollLeft = x || 0; w.scrollTop = sy || 0 } }
    if (k === "color") { const p = doc.escenas[ei].planos[pi]; p.color = ((p.color || 0) + 1) % FILA.length; save(); b.closest("tr").style.background = FILA[p.color]; b.style.background = FILA[p.color] || "#fff"; b.classList.toggle("on", !!p.color) }
    if (k === "qimg") { const p = doc.escenas[ei].planos[pi]; if (!p.imgSb && !p.imgRecce && !p.imgTrt) H.api("DELETE", "archivo/" + p.img).catch(() => { }); delete p.img; delete p.imgSb; delete p.imgRecce; delete p.imgTrt; save(); pintar() }
    if (k === "ver") window.open(b.src, "_blank");
    if (k === "renum") { doc.escenas.forEach((s, i) => { s.num = String(i + 1); s.planos.forEach((p, j) => p.num = String(j + 1)) }); save(); pintar(); H.toast("Escenes i plans renumerats") }
    if (k === "cols") panell();
    if (k === "pegar") H.sheet(`<h2 style="margin-top:0">Enganxar des de Google Sheets o Excel</h2><p class="em" style="margin-top:0">Selecciona al full les files <b>inclosa la fila de capçalera</b> (Esc, Pla, Subjecte, Escala…), copia (Cmd+C) i enganxa-ho aquí. Reconec les columnes pel nom en català, castellà o anglès.</p><textarea id="gt-paste" rows="12" placeholder="Enganxa aquí…"></textarea><button class="b" data-k="gtimport" style="margin-top:10px">Importar</button>`);
    if (k === "pdf") exportarPDF();
    if (k === "xls") exportarExcel();
    if (k === "plan") { if (!planos().length) return H.toast("Afegeix plans primer"); hubShow("planes"); window.P && window.P.generar(doc.id) }
  });
  // ---------- panell de columnes: mostrar/amagar, ordenar, afegir i eliminar columnes pròpies ----------
  function panell() {
    const cs = totes();
    H.sheet(`<h2 style="margin-top:0;font-size:20px;color:#000;text-transform:none;letter-spacing:0">Columnes del guió</h2><p class="em" style="margin-top:0">Marca les que vols veure, ordena-les amb les fletxes o afegeix-ne de noves.</p>` +
      cs.map((c, i) => `<div class="colr"><input type="checkbox" data-gk="vis" data-c="${c.k}" ${(doc.ocultas || []).includes(c.k) ? "" : "checked"}>${BASE.some(b => b.k === c.k) ? `<span>${E(c.l)}</span>` : `<input class="cn" data-gk="nom" data-c="${c.k}" value="${E(c.l)}">`}<button data-gk="up" data-i="${i}" ${i ? "" : "disabled"}>↑</button><button data-gk="down" data-i="${i}" ${i < cs.length - 1 ? "" : "disabled"}>↓</button>${BASE.some(b => b.k === c.k) ? "<i></i>" : `<button data-gk="del" data-c="${c.k}" title="Eliminar columna">×</button>`}</div>`).join("") +
      `<label>Nova columna</label><div class="row"><input id="gt-ncol" placeholder="P. ex. Atrezzo, Vestuari, Música… (Retorn)"><button class="b2" data-gk="add">Afegir</button></div>
      <div class="sfoot"><button class="b2" data-gk="def">Fer servir com a columnes per defecte</button><button class="b" data-gk="ok">Fet</button></div><small>Les columnes per defecte s'apliquen als guions tècnics nous.</small>`, pintar);
  }
  const hsh = document.getElementById("hsh");
  hsh.addEventListener("change", e => { const t = e.target; if (!doc || t.dataset.gk !== "vis") return; const o = new Set(doc.ocultas || []); t.checked ? o.delete(t.dataset.c) : o.add(t.dataset.c); doc.ocultas = [...o]; doc.colsAuto = false; save() });
  hsh.addEventListener("input", e => { const t = e.target; if (!doc || t.dataset.gk !== "nom") return; doc.custom[t.dataset.c] = t.value; save() });
  const afegeix = () => { const i = document.getElementById("gt-ncol"), v = i.value.trim(); if (!v) return; const k = "x_" + uid(); doc.custom = { ...(doc.custom || {}), [k]: v }; doc.cols = totes().map(c => c.k); doc.colsAuto = false; save(); panell(); setTimeout(() => document.getElementById("gt-ncol").focus(), 30) };
  hsh.addEventListener("keydown", e => { if (doc && e.target.id === "gt-ncol" && e.key === "Enter") afegeix() });
  hsh.addEventListener("click", async e => {
    const b = e.target.closest("[data-gk]"); if (!b || !doc || b.dataset.gk === "vis" || b.dataset.gk === "nom") return; const g = b.dataset.gk, ks = totes().map(c => c.k), i = +b.dataset.i;
    if (g === "up" || g === "down") { const j = g === "up" ? i - 1 : i + 1;[ks[i], ks[j]] = [ks[j], ks[i]]; doc.cols = ks; doc.colsAuto = false; save(); panell() }
    if (g === "del" && await H.confirma("Eliminar aquesta columna i el que hi has escrit?")) { delete doc.custom[b.dataset.c]; doc.cols = ks.filter(k => k !== b.dataset.c); planos().forEach(p => delete p[b.dataset.c]); save(); panell() }
    if (g === "add") afegeix();
    if (g === "def") { await H.put({ id: "ajust:gt", cols: ks, ocultas: doc.ocultas || [], custom: doc.custom || {} }, 1); H.toast("Desades com a columnes per defecte") }
    if (g === "ok") H.cerrar();
  });

  document.getElementById("hsh").addEventListener("click", e => {
    if (!e.target.closest('[data-k="gtimport"]') || !doc) return;
    const fs = R.pegar(document.getElementById("gt-paste").value); if (!fs.length) return H.toast("No he reconegut cap fila. Has copiat també la capçalera?");
    if (doc.escenas.length === 1 && doc.escenas[0].planos.length <= 1 && !doc.escenas[0].planos.some(p => p.sujeto || p.desc)) doc.escenas = [];
    let cur = null;
    for (const f of fs) {
      if (!f.esc && f.num) { const [e2, n2] = R.plNorm("", f.num); if (e2) { f.esc = e2; f.num = n2 } } else if (f.esc && f.num) f.num = R.plNorm(f.esc, f.num)[1];
      const n = f.esc || (cur ? cur.num : "1");
      if (!cur || cur.num !== n) { cur = doc.escenas.find(x => x.num === n) || null; if (!cur) { cur = { id: uid(), num: n, intext: (f.intext || "").toUpperCase().replace(/\.$/, "").replace(/\./g, ""), lugar: f.set || "", planos: [] }; doc.escenas.push(cur) } }
      delete f.esc; if (f.escala) f.escala = escNorm(f.escala) || f.escala; if (f.dur) f.dur = String(parseInt(f.dur) || ""); if (!f.set) f.set = cur.lugar || "";
      cur.planos.push(f);
    }
    save(); H.cerrar(); pintar(); H.toast(fs.length + (fs.length === 1 ? " pla importat" : " plans importats"));
  });
  el.addEventListener("focusin", e => { const t = e.target; if (doc && t.dataset.f === "sujeto" && t.dataset.p != null) R.persPick(t, doc.proyecto, () => t.dispatchEvent(new Event("input", { bubbles: true }))) });
  window.addEventListener("hub-colors", () => { if (doc && el.querySelector("table.gt")) pintar() });
  el.addEventListener("input", e => {
    const t = e.target; if (!doc) return;
    if (t.dataset.d) { doc[t.dataset.d] = t.value; return save() }
    if (t.dataset.se != null) { doc.escenas[+t.dataset.se][t.dataset.f] = t.value; return save() }
    if (t.dataset.f && t.dataset.p != null && !t.dataset.k) {
      const p = doc.escenas[+t.dataset.e].planos[+t.dataset.p]; p[t.dataset.f] = t.value; save();
      if (t.dataset.f === "escala") t.style.cssText = pastilla(t.value);
    }
  });
  el.addEventListener("change", async e => {
    const t = e.target; if (!doc) return;
    if (t.dataset.d === "proyecto") { doc.proyecto = t.value; if (doc.colsAuto !== false) await perDefecte(doc); save(); pintar() }
    if (t.dataset.se != null && t.tagName === "SELECT") { doc.escenas[+t.dataset.se][t.dataset.f] = t.value; save() }
    if (t.dataset.k === "img" && t.files[0]) { const id = await R.subirImagen(t.files[0]); if (id) { const pq = doc.escenas[+t.dataset.e].planos[+t.dataset.p]; pq.img = id; delete pq.imgSb; delete pq.imgRecce; delete pq.imgTrt; save(); pintar() } }
  });
  // arrastrar filas / escenas / imágenes
  let drag = null;
  el.addEventListener("dragstart", e => { const h = e.target.closest("[data-drag],[data-dragesc]"); if (!h) return; drag = h.dataset.drag ? { p: h.dataset.drag.split(",").map(Number) } : { e: +h.dataset.dragesc }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "x") });
  el.addEventListener("dragover", e => { const tr = e.target.closest("tr.pr,tr.eh"); if (!tr) return; e.preventDefault(); el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb")); tr.classList.add("dropb") });
  el.addEventListener("drop", async e => {
    const tr = e.target.closest("tr.pr,tr.eh"); if (!tr || !doc) return; e.preventDefault(); el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb"));
    const te = +tr.dataset.e, tp = tr.dataset.p != null ? +tr.dataset.p : 0;
    if (!drag && e.dataTransfer.files.length && tr.dataset.p != null) { const id = await R.subirImagen(e.dataTransfer.files[0]); if (id) { doc.escenas[te].planos[tp].img = id; delete doc.escenas[te].planos[tp].imgSb; delete doc.escenas[te].planos[tp].imgRecce; delete doc.escenas[te].planos[tp].imgTrt; save(); pintar() } return }
    if (!drag) return;
    // se coloca delante de la fila sobre la que se suelta (sobre la cabecera de escena: al principio de esa escena)
    if (drag.e != null) { const [s] = doc.escenas.splice(drag.e, 1); doc.escenas.splice(te > drag.e ? te - 1 : te, 0, s) }
    else { const [se, sp] = drag.p, [p] = doc.escenas[se].planos.splice(sp, 1); let i = tr.dataset.p != null ? tp : 0; if (se === te && tr.dataset.p != null && sp < tp) i--; doc.escenas[te].planos.splice(i, 0, p) }
    drag = null; save(); pintar();
  });
  el.addEventListener("dragend", () => { drag = null; el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb")) });

  // ---------- exportar ----------
  const lb = c => c.k.startsWith("x_") ? c.l : R.t("c_" + c.k, c.l), banda = e => `${R.t("esc")}. ${e.num || ""} · ${[e.intext, e.lugar, R.tv(e.momento)].filter(Boolean).join(" · ")}${e.paginas ? " · " + e.paginas + " " + R.t("pags") : ""}${e.sinopsis ? " — " + e.sinopsis : ""}`;
  async function exportarPDF() {
    const cs = vis().filter(c => c.t === "img" ? planos().some(p => p.img) : c.t === "loc" ? doc.escenas.some(e => e.loc || e.planos.some(p => p.loc)) : c.k === "num" || planos().some(p => String(p[c.k] || "").trim()));
    const W = { num: 6, sujeto: 15, escala: 9, angulo: 11, posicion: 11, mov: 12, soporte: 11, lente: 9, sonido: 9, fps: 6, desc: 34, accion: 30, notas: 24, set: 14, loc: 16, dur: 8, img: 27 };
    const nom = await R.nomArxiu("GT", doc), titol = (await R.projTitol(doc.proyecto) || doc.titulo || "").toUpperCase(), ii = cs.findIndex(c => c.t === "img");
    const files = doc.escenas.flatMap(e => [{ band: { t: banda(e), bg: e.color || BANDA.escena, c: R.txtSobre(e.color || BANDA.escena), b: 1 } }].concat(e.planos.map(p => ({
      bg: FILA[p.color] || "", img: p.img, cel: cs.map(c => { if (c.t === "img") return ""; if (c.t === "loc") return LOC.nom(p.loc || e.loc) || "-"; if (c.t === "escala") { const ec = p.escala ? escColor(p.escala) : ""; return ec ? { t: R.escX(p.escala), bg: ec, c: R.txtSobre(ec), b: 1 } : R.escX(p.escala) || "-" } return String(p[c.k] || "").trim() || (c.k === "num" ? "" : "-") })
    }))));
    R.pdfTaula({ nom, apaisat: cs.length > 9, pagines: [{ cap: [{ t: R.t("gt"), b: 1, mida: 6.5, pad: { top: .9, bottom: .9, left: 2, right: 2 } }, { t: titol || R.t("gt"), bg: "#000", c: "#fff", b: 1, i: 1, mida: 15, pad: { top: 2.2, bottom: 2.2, left: 2, right: 2 } }].concat(doc.version ? [{ t: doc.version, mida: 8 }] : []), cols: cs.map(c => ({ l: lb(c), w: W[c.k] || 14, ...(c.k === "num" ? { b: 1 } : {}) })), files, imgCol: ii >= 0 ? ii : null }] });
  }
  function exportarExcel() {
    const cs = vis(), ie = cs.findIndex(c => c.t === "escala"), ii = cs.findIndex(c => c.t === "img");
    R.nomArxiu("GT", doc).then(nom => R.excel(nom, [{
      nombre: R.t("gt"), titulo: R.t("gt") + " · " + (doc.titulo || "").toUpperCase(), sub: doc.version ? [doc.version] : [],
      cols: cs.map(c => ({ l: lb(c), w: c.t === "img" ? 18 : Math.round(c.w / 7), izq: ["desc", "accion", "notas"].includes(c.k) })),
      sinCab: 1, filas: doc.escenas.flatMap(e => [{ banda: banda(e), color: e.color || BANDA.escena, blanco: 1 }, { cab: 1 }]
        .concat(e.planos.map(p => ({ celdas: cs.map(c => c.t === "img" ? "" : c.t === "loc" ? LOC.nom(p.loc || e.loc) : c.t === "escala" ? R.escX(p.escala) : p[c.k] || ""), color: FILA[p.color] || "", colores: ie >= 0 && p.escala && escColor(p.escala) ? { [ie]: escColor(p.escala) } : {}, img: ii >= 0 ? p.img : null, imgCol: ii }))))
    }]));
  }

  // en tornar a la secció, el guió obert es torna a pintar (pot haver canviat des d'una altra part del hub, p. ex. la cançó del videoclip)
  window.addEventListener("hub-sec", e => { if (e.detail !== "guiones") return; if (!doc || !H.dePj(doc)) lista(); else pintar() });
  // Crea un guió tècnic nou a partir d'unes escenes (p. ex. des del Desglossament)
  // silenci: es crea sense obrir-lo ni avisar (p. ex. el que fa sol la cançó d'un videoclip); torna el document
  async function nou(escenas, titulo, proyecto, desg, extra, silenci, prep) {
    const d = { id: H.uid("gt"), titulo: await R.projTitol(proyecto) || titulo || "Guió tècnic", escenas: escenas.map(e => ({ ...e, sinopsis: e.sinopsis || e.notas || "" })), proyecto: proyecto || "", desg: desg || "", ...(extra || {}) };
    await perDefecte(d); if (prep) prep(d); if (silenci) return d; await H.put(d, 1);
    hubShow("guiones"); doc = d; ++ver; pintar(); H.toast(escenas.length + " escenes passades al guió tècnic"); return d;
  }
  // si aquest guió tècnic és el que està obert, es torna a pintar (l'ha canviat una altra part del hub)
  const repinta = id => { if (doc && doc.id === id && !el.hidden && !el.contains(document.activeElement)) pintar() };
  window.GT = { abrir, nou, repinta };
  lista();
})();
