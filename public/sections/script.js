// Part de script (10 des. 2026): pestanya «Part de script» dins «Guió i pla» de qualsevol projecte (també dels que fas
// com a script o ajudant de direcció). Es fa sobre un pla de rodatge del projecte (doc pdr:) i funciona sense connexió:
// tot el que s'hi escriu es desa a la cua del service worker i se sincronitza quan torna la xarxa (offline.js, tipus «script»).
// Doc "script:<id del pla sense «pdr:»>" {pdr, proyecto,
//  plans:{<clau del pla>: {takes:[{id, n, clip, tc, dur, v ("bona" | "ng" | "seg" | ""), nota}], optica, notes}},
//  dias:{<clau de la jornada>: {primer, dinar, dinarFi, wrap, notes, extra:[{id, num, esc, escala, desc, takes, optica, notes, rodado}]}}}.
// Clau del pla = id del pla del guió tècnic (fila.ref) o, si no en té, id de la fila: així les preses no es perden si es mou
// el pla a una altra jornada o es torna a generar el pla des del guió tècnic. Clau de la jornada = data (o id, o «i»+índex).
// Les preses de plans que ja no són al pla de rodatge surten a sota («Ja no són al pla de rodatge»), no es perden.
// El doc no es crea fins que s'hi escriu alguna cosa.
// «Rodat» és el mateix camp del pla de rodatge (fila.rodado) i del guió tècnic (pla.ok): marcar-lo aquí el marca allà.
// Una presa marcada «Bona» marca el pla com a rodat si encara no ho estava.
// Exportar: PDF i Excel de la jornada en català, castellà o anglès (R.selLang).
(() => {
  const { E } = H, el = document.getElementById("s-script");
  const V = [["bona", "Bona", "#30b27a"], ["ng", "NG", "#ff3b30"], ["seg", "Seguretat", "#0a84ff"]];
  const T = {
    ca: { tit: "Part de script", jor: "Jornada", pl: "Pl.", esc: "Esc.", escala: "Escala", desc: "Descripció", pr: "Presa", clip: "Clip", tc: "TC", dur: "Durada", ver: "Veredicte", notes: "Notes", opt: "Òptica", primer: "Primera presa", dinar: "Dinar", wrap: "Wrap", rodats: "plans rodats", preses: "preses", bona: "Bona", ng: "NG", seg: "Seguretat", extra: "No previst", nj: "Notes de la jornada" },
    es: { tit: "Parte de script", jor: "Jornada", pl: "Pl.", esc: "Esc.", escala: "Escala", desc: "Descripción", pr: "Toma", clip: "Clip", tc: "TC", dur: "Duración", ver: "Veredicto", notes: "Notas", opt: "Óptica", primer: "Primera toma", dinar: "Comida", wrap: "Wrap", rodats: "planos rodados", preses: "tomas", bona: "Buena", ng: "NG", seg: "Seguridad", extra: "No previsto", nj: "Notas de la jornada" },
    en: { tit: "Script report", jor: "Day", pl: "Shot", esc: "Sc.", escala: "Size", desc: "Description", pr: "Take", clip: "Clip", tc: "TC", dur: "Duration", ver: "Status", notes: "Notes", opt: "Lens", primer: "First shot", dinar: "Lunch", wrap: "Wrap", rodats: "shots completed", preses: "takes", bona: "Good", ng: "NG", seg: "Safety", extra: "Unscheduled", nj: "Day notes" }
  };
  let pdr = null, doc = null, dia = 0, ver = 0, triat = "", pidAnt = "";
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const save = () => H.put(doc);
  const clauD = (d, i) => d.fecha && pdr.dias.filter(x => x.fecha === d.fecha).length === 1 ? d.fecha : d.id || "i" + i; // dues jornades el mateix dia: per id
  const clauP = f => f.ref || f.id;
  const J = () => { const d = pdr.dias[dia]; const k = clauD(d, dia), o = doc.dias = doc.dias || {}; return o[k] = o[k] || { extra: [] } };
  const plansDe = d => (d.filas || []).filter(f => f.tipo === "plano");
  const pl = k => { const o = doc.plans = doc.plans || {}; return o[k] = o[k] || { takes: [] } };
  const teDades = o => o && ((o.takes || []).length || String(o.optica || "").trim() || String(o.notes || "").trim());
  // un pla del parte: pla no previst (extra) o pla del pla de rodatge (per la seva clau)
  const troba = (j, k) => (j.extra || []).find(x => x.id === k) || pl(k);

  async function pinta() {
    if (el.hidden) return;
    const v = ++ver, pid = H.pj(); if (pid !== pidAnt) { pidAnt = pid; dia = -1; triat = "" }
    if (!pid || pid === "-") { el.innerHTML = `<p class="em">El part de script es fa dins de cada projecte: obre un projecte i ves a «Guió i pla» → «Part de script».</p>`; return }
    const [pdrs, scs] = await Promise.all([H.col("pdr"), H.col("script")]); if (v !== ver) return;
    const ls = pdrs.filter(x => x.proyecto === pid && (x.dias || []).length);
    if (!ls.length) { el.innerHTML = `<div class="card" style="max-width:620px"><h3>Primer cal un pla de rodatge</h3><p class="em" style="margin-top:0">El part de script segueix els plans de cada jornada. Fes el pla a «Pla de rodatge» (des del guió tècnic, en blanc o important el PDF o l'Excel del pla que t'hagin passat) i tornaràs a trobar aquí cada jornada amb els seus plans.</p><button class="b" data-k="apla">Anar al pla de rodatge</button></div>`; return }
    pdr = ls.find(x => x.id === triat) || ls.slice().sort((a, b) => (b.dias[0]?.fecha || "").localeCompare(a.dias[0]?.fecha || ""))[0]; triat = pdr.id;
    const id = "script:" + pdr.id.split(":")[1];
    doc = scs.find(x => x.id === id) || (doc && doc.id === id ? doc : { id, pdr: pdr.id, proyecto: pid, plans: {}, dias: {} }); // es desa en escriure-hi
    if (dia >= pdr.dias.length || dia < 0) { const i = pdr.dias.findIndex(d => d.fecha === H.today()); dia = i >= 0 ? i : 0 }
    const d = pdr.dias[dia], j = J(), ps = plansDe(d), rod = ps.filter(f => f.rodado).length + (j.extra || []).filter(x => x.rodado).length, tot = ps.length + (j.extra || []).length;
    const tk = ps.map(f => pl(clauP(f))).concat(j.extra || []).flatMap(x => x.takes || []);
    const vius = new Set(pdr.dias.flatMap(plansDe).map(clauP)), orfes = Object.entries(doc.plans || {}).filter(([k, o]) => !vius.has(k) && teDades(o));
    let set = "";
    const files = (d.filas || []).map(f => {
      if (f.tipo === "set") { set = f.texto || ""; return set ? `<h3 class="scset">${E(set)}</h3>` : "" }
      if (f.tipo !== "plano") return "";
      return fila(clauP(f), f, pl(clauP(f)), !!f.rodado);
    }).join("");
    el.innerHTML = `<div class="bar tb scbar" style="flex-wrap:wrap">${ls.length > 1 ? `<select data-k="pdr" style="width:auto;max-width:260px">${ls.map(x => `<option value="${x.id}" ${x.id === pdr.id ? "selected" : ""}>${E(x.titulo || "Pla de rodatge")}</option>`).join("")}</select>` : `<b>${E(pdr.titulo || "Pla de rodatge")}</b>`}<span style="flex:1"></span>${R.selLang()}<button class="b2" data-k="pdf">PDF</button><button class="b2" data-k="xls">Excel</button></div>
      <div class="tabs">${pdr.dias.map((x, i) => `<button class="t ${i === dia ? "on" : ""}" data-k="dia" data-i="${i}">${E(T.ca.jor)} ${i + 1}<small>${x.fecha ? " " + E(H.fecha(x.fecha)) : ""}</small></button>`).join("")}</div>
      <div class="card scj"><div class="ls" style="gap:12px;align-items:flex-end"><div class="ls schs" style="gap:12px;align-items:flex-end;margin:0">
        <div><label>Primera presa</label><input type="time" data-j="primer" value="${E(j.primer || "")}"></div>
        <div><label>Wrap</label><input type="time" data-j="wrap" value="${E(j.wrap || "")}"></div>
        <div class="scdin"><label>Dinar</label><span class="dhor"><input type="time" data-j="dinar" value="${E(j.dinar || "")}">–<input type="time" data-j="dinarFi" value="${E(j.dinarFi || "")}"></span></div></div>
        <span style="flex:1"></span><div class="gtsum sckpi" style="margin:0"><span><b>${rod}/${tot}</b>rodats</span><span class="gtbar"><i style="width:${tot ? Math.round(rod / tot * 100) : 0}%"></i></span><span><b>${tk.length}</b>preses</span><span><b>${tk.filter(t => t.v === "bona").length}</b>bones</span></div></div>
        <label>Notes de la jornada</label><textarea data-j="notes" rows="2" placeholder="Retards, canvis de pla, incidències…">${E(j.notes || "")}</textarea></div>
      ${files}${ps.length ? "" : `<p class="em">Aquesta jornada no té plans al pla de rodatge.</p>`}
      ${(j.extra || []).length ? `<h3 class="scset">${E(T.ca.extra)}</h3>` + j.extra.map(x => fila(x.id, x, x, !!x.rodado, 1)).join("") : ""}
      <button class="b2" data-k="extra" style="margin-top:10px">+ Pla no previst</button>
      ${orfes.length ? `<details class="dvpd" style="margin-top:16px"><summary>Ja no són al pla de rodatge (${orfes.length})</summary><p class="em" style="margin:4px 0 8px">Preses de plans que s'han tret del pla de rodatge. Es conserven per si de cas.</p>${orfes.map(([k, o]) => `<div class="card scp" data-p="${E(k)}" data-orf="1"><div class="ls" style="align-items:center;gap:8px"><b class="scn">${E(o.etq || "Pla")}</b><span class="scd">${E((o.takes || []).length + " preses" + (o.optica ? " · " + o.optica : "") + (o.notes ? " · " + o.notes : ""))}</span><span style="flex:1"></span><button class="del" data-k="qorf" style="margin:0">Esborrar</button></div></div>`).join("")}</details>` : ""}
      <p class="em" style="margin-top:14px">Funciona sense connexió: el que escriguis es desa a l'aparell i s'envia quan torni la xarxa.</p>`;
  }
  // targeta d'un pla: capçalera, rodat, òptica, preses i notes de raccord
  function fila(id, f, o, rodat, extra) {
    const tk = o.takes || [];
    const cap = extra ? `<input class="scin" data-x="num" value="${E(f.num || "")}" placeholder="Pl." style="width:52px;font-weight:700"><input class="scin" data-x="esc" value="${E(f.esc || "")}" placeholder="Esc." style="width:52px"><input class="scin" data-x="escala" value="${E(f.escala || "")}" placeholder="Escala" style="width:70px"><input class="scin" data-x="desc" value="${E(f.desc || "")}" placeholder="Descripció" style="flex:1;min-width:140px">`
      : `<b class="scn">${E(T.ca.pl)} ${E(f.num || "—")}</b><span class="em">${E(T.ca.esc)} ${E(f.esc || "—")}</span>${f.escala ? `<span class="scesc" style="--e:${R.escColor(f.escala)}">${E(f.escala)}</span>` : ""}<span class="scd">${E(String(f.desc || "").split("\n")[0])}</span>`;
    return `<div class="card scp${rodat ? " ok" : ""}" data-p="${E(id)}"${extra ? ` data-ex="1"` : ""}>
      <div class="ls" style="align-items:center;gap:8px">${cap}<span style="flex:1"></span><label class="ck scrod" style="margin:0"><input type="checkbox" data-k="rod" ${rodat ? "checked" : ""}> Rodat</label>${extra ? `<button class="x scxs" data-k="qex" title="Treure">×</button>` : `<span class="scxs"></span>`}</div>
      <div class="sctk">${tk.map(t => `<div class="sctr" data-t="${E(t.id)}"><b>${E(T.ca.pr)} ${E(t.n)}</b><input data-t2="clip" value="${E(t.clip || "")}" placeholder="Clip"><input data-t2="tc" value="${E(t.tc || "")}" placeholder="TC"><input data-t2="dur" value="${E(t.dur || "")}" placeholder="Durada"><span class="scv">${V.map(([k, l, c]) => `<button class="t ${t.v === k ? "on" : ""}" data-k="v" data-v="${k}" style="--c:${c}">${l}</button>`).join("")}</span><input data-t2="nota" value="${E(t.nota || "")}" placeholder="Nota" style="flex:1;min-width:120px"><button class="x" data-k="qtk" title="Treure la presa">×</button></div>`).join("")}</div>
      <div class="ls" style="gap:8px;margin-top:8px;align-items:center"><button class="b2" data-k="tk">+ Presa</button><input data-o="optica" value="${E(o.optica || "")}" placeholder="Òptica" style="width:110px"><input data-o="notes" value="${E(o.notes || "")}" placeholder="Raccord: vestuari, atrezzo, posició, mirades…" style="flex:1;min-width:180px"></div></div>`;
  }
  const filaDe = t => { const k = t.closest("[data-p]").dataset.p; return pdr.dias[dia].filas.find(f => f.tipo === "plano" && clauP(f) === k) };
  // etiqueta del pla (per si després el treuen del pla de rodatge)
  const etq = t => { const f = filaDe(t), o = objDe(t); if (f && o && !t.closest("[data-ex]")) o.etq = `Pl. ${f.num || "—"} · Esc. ${f.esc || "—"}${f.desc ? " · " + String(f.desc).split("\n")[0].slice(0, 60) : ""}` };
  const objDe = t => { const c = t.closest("[data-p]"); return c ? troba(J(), c.dataset.p) : null };
  const takeDe = t => { const o = objDe(t), r = t.closest("[data-t]"); return o && r ? (o.takes || []).find(x => x.id === r.dataset.t) : null };
  // rodat: al pla de rodatge (fila.rodado) i al guió tècnic (pla.ok), com fa el pla de rodatge
  async function posaRodat(t, v) {
    const c = t.closest("[data-p]"); if (!c) return;
    if (c.dataset.ex) { const x = objDe(t); x.rodado = v; return save() }
    const f = filaDe(t); if (!f || !!f.rodado === v) return; f.rodado = v; H.put(pdr, 1);
    if (pdr.gt && f.ref) { const g = (await H.col("gt")).find(x => x.id === pdr.gt), p = g && g.escenas.flatMap(e => e.planos).find(x => x.id === f.ref); if (p) { p.ok = v; H.put(g, 1) } }
  }

  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b || b.tagName === "SELECT") return; const k = b.dataset.k;
    if (k === "apla") return window.hubShow && hubShow("planes", { dins: true });
    if (!doc || !pdr) return;
    if (k === "dia") { dia = +b.dataset.i; return pinta() }
    if (k === "pdf") return exportaPDF();
    if (k === "xls") return exportaExcel();
    if (k === "extra") { const j = J(); (j.extra = j.extra || []).push({ id: "x" + uid(), num: "", esc: "", escala: "", desc: "", takes: [] }); save(); await pinta(); const l = el.querySelectorAll('[data-ex] [data-x="num"]'); return l.length && l[l.length - 1].focus() }
    if (k === "qex") { if (!await H.confirma("Treure aquest pla no previst i les seves preses?", { ok: "Treure" })) return; const j = J(), id = b.closest("[data-p]").dataset.p; j.extra = (j.extra || []).filter(x => x.id !== id); save(); return pinta() }
    if (k === "qorf") { if (!await H.confirma("Esborrar les preses i notes d'aquest pla que ja no és al pla de rodatge?", { ok: "Esborrar", perill: 1 })) return; delete doc.plans[b.closest("[data-p]").dataset.p]; save(); return pinta() }
    if (k === "tk") { etq(b); const o = objDe(b), n = (o.takes || []).reduce((a, t) => Math.max(a, +t.n || 0), 0) + 1; (o.takes = o.takes || []).push({ id: uid(), n, clip: "", tc: "", dur: "", v: "", nota: "" }); save(); await pinta(); const r = el.querySelector(`[data-p="${CSS.escape(b.closest("[data-p]").dataset.p)}"] .sctr:last-child input`); return r && r.focus() }
    if (k === "qtk") { const o = objDe(b), t = takeDe(b); if (!t) return; if ((t.clip || t.tc || t.nota || t.v) && !await H.confirma(`Treure la presa ${t.n}?`, { ok: "Treure" })) return; o.takes = o.takes.filter(x => x !== t); save(); return pinta() }
    if (k === "v") { const t = takeDe(b); if (!t) return; t.v = t.v === b.dataset.v ? "" : b.dataset.v; save(); if (t.v === "bona") await posaRodat(b, true); return pinta() }
    if (k === "rod") { await posaRodat(b, b.checked); save(); return pinta() }
  });
  el.addEventListener("input", e => {
    const t = e.target; if (!doc || !pdr) return;
    if (t.dataset.j) { J()[t.dataset.j] = t.value; return save() }
    if (t.dataset.t2) { const x = takeDe(t); if (x) { x[t.dataset.t2] = t.value; save() } return }
    if (t.dataset.o) { const o = objDe(t); if (o) { etq(t); o[t.dataset.o] = t.value; save() } return }
    if (t.dataset.x) { const o = objDe(t); if (o) { o[t.dataset.x] = t.value; save() } }
  });
  el.addEventListener("change", e => { const t = e.target; if (t.dataset.k === "pdr") { triat = t.value; dia = -1; pinta() } });

  // ---------- exportar ----------
  const L = () => T[R.lang()] || T.ca;
  function dades() {
    const d = pdr.dias[dia], j = J(), t = L(), out = []; let set = "";
    (d.filas || []).forEach(f => {
      if (f.tipo === "set") { set = f.texto || ""; if (set) out.push({ banda: set }); return }
      if (f.tipo !== "plano") return; out.push({ f, o: pl(clauP(f)), rod: !!f.rodado });
    });
    if ((j.extra || []).length) { out.push({ banda: t.extra }); j.extra.forEach(x => out.push({ f: x, o: x, rod: !!x.rodado })) }
    return { d, j, t, out };
  }
  const cap = (d, j, t) => [`${(pdr.titulo || t.tit).toUpperCase()} · ${t.jor} ${dia + 1}/${pdr.dias.length}${d.fecha ? " · " + new Date(d.fecha + "T12:00").toLocaleDateString(R.loc()) : ""}`, [j.primer && `${t.primer}: ${j.primer}`, (j.dinar || j.dinarFi) && `${t.dinar}: ${[j.dinar, j.dinarFi].filter(Boolean).join("–")}`, j.wrap && `${t.wrap}: ${j.wrap}`].filter(Boolean).join(" · ")];
  const vtx = (v, t) => v ? t[v] : "";
  function exportaPDF() {
    const { d, j, t, out } = dades(), [c1, c2] = cap(d, j, t), n = out.filter(x => x.f).length, r = out.filter(x => x.rod).length;
    const rows = out.map(x => {
      if (x.banda) return `<tr><td colspan="10" class="band" style="background:#3b4a5a;color:#fff;text-align:left">${E(x.banda)}</td></tr>`;
      const tk = x.o.takes || [], base = `<td>${E(x.f.num || "")}</td><td>${E(x.f.esc || "")}</td><td>${E(R.escX(x.f.escala || ""))}</td><td style="text-align:left">${E(String(x.f.desc || "").split("\n")[0])}${x.o.optica ? `<br><i>${E(t.opt)}: ${E(x.o.optica)}</i>` : ""}${x.o.notes ? `<br><i>${E(x.o.notes)}</i>` : ""}</td>`;
      if (!tk.length) return `<tr>${base}<td colspan="5"></td><td>${x.rod ? "✓" : ""}</td></tr>`;
      return tk.map((k, i) => `<tr>${i ? `<td colspan="4"></td>` : base}<td>${E(k.n)}</td><td>${E(k.clip || "")}</td><td>${E(k.tc || "")}</td><td>${E(k.dur || "")}</td><td style="text-align:left">${E(vtx(k.v, t))}${k.nota ? " · " + E(k.nota) : ""}</td><td>${!i && x.rod ? "✓" : ""}</td></tr>`).join("");
    }).join("");
    R.pdf(`<div class="pz"><h1>${E(t.tit)}</h1><p>${E(c1)}${c2 ? "<br>" + E(c2) : ""}<br>${r}/${n} ${E(t.rodats)}</p>
      <table><thead><tr>${[t.pl, t.esc, t.escala, t.desc, t.pr, t.clip, t.tc, t.dur, t.ver + " · " + t.notes, "✓"].map(h => `<th>${E(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
      ${j.notes ? `<p style="margin-top:8px"><b>${E(t.nj)}:</b> ${E(j.notes)}</p>` : ""}</div>`);
  }
  function exportaExcel() {
    const { d, j, t, out } = dades(), [c1, c2] = cap(d, j, t), fs = [];
    out.forEach(x => {
      if (x.banda) return fs.push({ banda: x.banda, color: "#3b4a5a", blanco: 1 });
      const tk = x.o.takes || [], desc = [String(x.f.desc || "").split("\n")[0], x.o.optica && `${t.opt}: ${x.o.optica}`, x.o.notes].filter(Boolean).join(" · ");
      if (!tk.length) return fs.push({ celdas: [x.f.num || "", x.f.esc || "", R.escX(x.f.escala || ""), desc, "", "", "", "", "", x.rod ? "✓" : ""] });
      tk.forEach((k, i) => fs.push({ celdas: i ? ["", "", "", "", k.n, k.clip || "", k.tc || "", k.dur || "", [vtx(k.v, t), k.nota].filter(Boolean).join(" · "), ""] : [x.f.num || "", x.f.esc || "", R.escX(x.f.escala || ""), desc, k.n, k.clip || "", k.tc || "", k.dur || "", [vtx(k.v, t), k.nota].filter(Boolean).join(" · "), x.rod ? "✓" : ""], ...(k.v === "bona" ? { colores: { 8: "#d7f5e6" } } : k.v === "ng" ? { colores: { 8: "#ffe0de" } } : {}) }));
    });
    if (j.notes) fs.push({ celdas: [t.nj, "", "", j.notes, "", "", "", "", "", ""] });
    R.excel(t.tit + " " + (pdr.titulo || "") + " " + t.jor + " " + (dia + 1), [{ nombre: t.jor + " " + (dia + 1), titulo: c1, sub: c2 ? [c2] : [], cols: [{ l: t.pl, w: 7 }, { l: t.esc, w: 7 }, { l: t.escala, w: 9 }, { l: t.desc, w: 44, izq: 1 }, { l: t.pr, w: 7 }, { l: t.clip, w: 12 }, { l: t.tc, w: 13 }, { l: t.dur, w: 9 }, { l: t.ver + " · " + t.notes, w: 34, izq: 1 }, { l: "✓", w: 5 }], filas: fs }]);
  }

  window.addEventListener("hub-sec", e => { if (e.detail === "script") pinta() });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pinta() });
})();
