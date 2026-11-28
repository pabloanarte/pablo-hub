// Calendari de la pàgina d'inici (Avui), amb l'aspecte i l'ús del Calendari d'Apple (vista de mes i setmana):
// títol gran, una línia entre setmanes, avui en un cercle vermell, esdeveniments de diversos dies com a barra
// i la resta com a pastilles amb el color del calendari. Clar i fosc amb les variables del hub.
// Fonts: Google Calendar (tots els calendaris visibles, també el de l'iPhone) pel pont de Gmail (acció «agenda»,
// /api/correu/agenda; còpia a localStorage «ag2:» per veure-ho sense connexió) i el hub (tasques, reunions,
// rodatges, feines, classes, dates límit de festivals, p.cal dels projectes i esdeveniments propis `event:`).
// Ús com a l'Apple (28 nov. 2026):
//  - arrossegar una pastilla a un altre dia la mou (ratolí: de seguida; dit o llapis: mantenir premut). ⌘Z ho desfà.
//    Cada esdeveniment del hub porta `mv` (què s'ha de moure: tarea, reunion, feina, pdr+i, curs+sid, pcal pid+cid, event);
//    els de Google i els límits de festivals no es mouen.
//  - arrossegar per dies buits els selecciona i obre «Nou» amb aquestes dates (de diversos dies = barra).
//  - clicar una pastilla l'obre (en mòbil, el dia); clicar un dia obre la llista del dia amb «Afegir».
//  - «Nou» (AG.fitxa): títol, calendari (Sense projecte, Personal o un projecte; es detecta sol pel títol amb
//    H.projecteDe), tipus (Tasca + AG.TIPUS), dates, hores, lloc i notes. Destí: Tasca → tarea:; Reunió d'un dia →
//    reunion:; amb projecte → p.cal del projecte; sense projecte o Personal → doc `event:` {titulo, tipus, data, fi,
//    hora, horafi, lloc, notes, personal}. Els dies amb un esdeveniment Personal es pinten suaus (`.agcel.pers`).
// AG.nou(cfg) fa un altre calendari igual (el del Resum de cada projecte, calproj.js): cfg = {clau (localStorage de la vista),
// fonts(de, a) → esdeveniments, google:false, peu() → html de sota, cap (html al costat dels botons), clic(k, b, e) → cert si l'ha fet,
// dia(d), nou(d0, d1) → crear amb aquestes dates, obre(ev) → cert si l'ha obert}.
// Tipus de dates dels calendaris de projecte (p.cal) i el seu color: AG.TIPUS.
window.AG = (() => {
 const TIPUS = [["Reunió", "#0a84ff"], ["Recce", "#30b27a"], ["Càsting", "#e5397f"], ["Assaig", "#af52de"], ["Proves", "#5e5ce6"], ["Rodatge", "#ff375f"], ["Muntatge", "#ff9f0a"], ["Color", "#00a3a3"], ["So", "#64748b"], ["VFX", "#8d6e63"], ["Entrega", "#6e3cbc"], ["Estrena", "#c99a00"], ["Altres", "#8e8e93"]];
 const PERS = "#32ade6";
 const colT = t => (TIPUS.find(x => x[0] === t) || TIPUS[TIPUS.length - 1])[1];
 const E = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
 const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
 const dia = s => new Date(s + "T12:00");
 const suma = (s, n) => { const d = dia(s); d.setDate(d.getDate() + n); return iso(d) };
 const dilluns = s => { const d = dia(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d) };
 const dies = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);
 const COL = { tasca: "#8e8e93", reunio: "#0a84ff", rodatge: "#ff375f", feina: "#ff9f0a", classe: "#30b27a", limit: "#bf5af2" };
 const NOMK = { tasca: "Tasca", reunio: "Reunió", rodatge: "Rodatge", feina: "Feina", classe: "Classe", limit: "Festival", proj: "Projecte", ev: "Esdeveniment", pers: "Personal" };
 const MESOS = ["Gener", "Febrer", "Març", "Abril", "Maig", "Juny", "Juliol", "Agost", "Setembre", "Octubre", "Novembre", "Desembre"];
 const uidc = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
 const min = h => +h.slice(0, 2) * 60 + +h.slice(3, 5);

 // ---------- moure (arrossegar) ----------
 let ultim = null; // {mv, n, rep} per desfer amb ⌘Z
 async function mou(mv, n, rep) {
  if (!mv || !n) return false;
  const sd = s => s ? suma(s, n) : s, tip = mv.t === "pcal" ? "proyecto" : mv.t;
  const d = (await H.col(tip)).find(x => x.id === mv.id); if (!d) return false;
  if (mv.t === "tarea" || mv.t === "reunion") d.fecha = sd(d.fecha);
  else if (mv.t === "feina") { d.ini = sd(d.ini); if (d.fin) d.fin = sd(d.fin) }
  else if (mv.t === "pdr") { const x = (d.dias || [])[mv.i]; if (!x) return false; x.fecha = sd(x.fecha) }
  else if (mv.t === "curs") { const x = (d.setmanes || []).find((y, i) => y && String(y.id || i) === String(mv.sid)); if (!x) return false; x.data = sd(x.data) }
  else if (mv.t === "pcal") { const x = (d.cal || []).find(y => y && y.id === mv.cid); if (!x) return false; x.data = sd(x.data); if (x.fi) x.fi = sd(x.fi); d.cal.sort((a, b) => (a.data || "").localeCompare(b.data || "") || (a.hora || "").localeCompare(b.hora || "")) }
  else if (mv.t === "event") { d.data = sd(d.data); if (d.fi) d.fi = sd(d.fi) }
  else return false;
  await H.put(d, 1);
  ultim = { mv, n, rep };
  return true;
 }
 document.addEventListener("keydown", async e => {
  if (!ultim || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
  if (e.target.closest("input,textarea,[contenteditable]") || !document.getElementById("hsh").hidden) return;
  if (![...document.querySelectorAll(".agcal")].some(x => x.offsetParent)) return; // només si hi ha un calendari a la vista
  e.preventDefault(); const u = ultim; ultim = null;
  if (await mou(u.mv, -u.n)) { ultim = null; u.rep && u.rep(); H.toast("Desfet") }
 });

 // ---------- obrir un esdeveniment ----------
 function obreEv(e, fet) {
  const o = e && e.o; if (!o) return false;
  H.cerrar(); const [t, id, x] = o;
  if (t === "pcal") return fitxa({ pid: id, cid: x }, fet), true;
  if (t === "event") return fitxa({ eid: id }, fet), true;
  if (t === "tarea") return H.abrirTarea(id), true;
  if (t === "pdr") { hubShow("planes", { proj: "" }); window.P && window.P.abrir(id); return true }
  if (t === "curs") { hubShow("docencia"); window.DOC && DOC.curs(id); return true }
  H.abrir(t, id); return true;
 }

 // ---------- Nou / editar (com el full d'esdeveniment de l'Apple) ----------
 // src: {d0, d1, tipus, pid, titol} per a un de nou; {pid, cid} per a una data d'un projecte; {eid} per a un esdeveniment propi.
 async function fitxa(src = {}, fet) {
  const ps = (await H.col("proyecto")).filter(p => H.meu(p) || p.id === src.pid).sort((a, b) => (a.titulo || "").localeCompare(b.titulo || ""));
  let ve = null, c;
  if (src.cid) { const p = ps.find(x => x.id === src.pid); ve = p && (p.cal || []).find(x => x.id === src.cid); if (!ve) return H.toast("No l'he trobat"); c = { ...ve, dest: src.pid } }
  else if (src.eid) { ve = (await H.col("event")).find(x => x.id === src.eid); if (!ve) return H.toast("No l'he trobat"); c = { titol: ve.titulo || "", tipus: ve.personal || !TIPUS.some(x => x[0] === ve.tipus) ? "Altres" : ve.tipus, data: ve.data, fi: ve.fi, hora: ve.hora, horafi: ve.horafi, lloc: ve.lloc, notes: ve.notes, dest: ve.personal ? "pers" : "" } }
  else c = { titol: src.titol || "", tipus: src.tipus || (src.d1 > src.d0 ? "Altres" : src.pid ? "Reunió" : "Tasca"), data: src.d0 || H.today(), fi: src.d1 > src.d0 ? src.d1 : "", dest: src.pid || "" };
  const nou = !ve, d0 = c.dest;
  let tocat = !nou || !!src.pid, auto = null, tipTocat = !nou;
  // el tipus s'endevina per la primera paraula del títol («Recce terrat» → Recce), mentre no se'n triï un a mà
  const endevina = inp => { if (tipTocat || c.dest === "pers") return; const tp = ops().find(([x]) => new RegExp("^" + x + "(\\s|$)", "i").test(inp.value.trim())); if (!tp || tp[0] === c.tipus) return; llegeix(); c.tipus = tp[0]; const pos = inp.selectionStart; pinta(); const i = document.getElementById("fxt"); if (i) { i.focus(); i.setSelectionRange(pos, pos) } }; // auto = projecte detectat pel títol
  const ops = () => (nou ? [["Tasca", "#8e8e93"]] : []).concat(TIPUS);
  const detecta = t => { if (tocat) return; const p = H.projecteDe(ps, t); auto = p || null; c.dest = p ? p.id : d0; const s = document.getElementById("fxp"); if (s && s.value !== c.dest) { s.value = c.dest; s.dispatchEvent(new Event("input")) } const h = document.getElementById("fxav"); if (h) h.textContent = p ? `S'afegirà a ${p.titulo}` : ""; nota() };
  const nota = () => { const n = document.getElementById("fxnota"); if (!n) return; const pers = c.dest === "pers", multi = c.fi > c.data; n.textContent = nou && !pers && c.tipus === "Tasca" ? `Es desarà com a tasca${c.dest ? " del projecte" : ""}.` : nou && !pers && c.tipus === "Reunió" && !multi ? `Es desarà com a reunió (Gent → Reunions)${c.dest ? ", vinculada al projecte" : ""}.` : "" };
  const pinta = () => {
   const pers = c.dest === "pers", tsk = nou && !pers && c.tipus === "Tasca";
   H.sheet(`${nou ? `<h2 class="cph">Nou</h2>` : ""}
    <input id="fxt" class="fxt" value="${E(c.titol || "")}" placeholder="${pers ? "Personal (p. ex. vacances, viatge…)" : "Títol"}" autocomplete="off">
    <label>Calendari</label><select id="fxp"><option value="">Sense projecte</option><option value="pers" ${pers ? "selected" : ""}>Personal</option><optgroup label="Projectes">${ps.map(p => `<option value="${E(p.id)}" ${c.dest === p.id ? "selected" : ""}>${E(p.titulo || "Sense títol")}</option>`).join("")}</optgroup></select>
    <small id="fxav" class="fxav">${auto && c.dest === auto.id ? `S'afegirà a ${E(auto.titulo)}` : ""}</small>
    ${pers ? "" : `<label>Tipus</label><div class="seg cpts">${ops().map(([t, col]) => `<button class="t ${c.tipus === t ? "on" : ""}" data-fxt="${E(t)}"><i class="dot" style="background:${col}"></i>${E(t)}</button>`).join("")}</div>`}
    <div class="${tsk ? "" : "cpfl"}"><div><label>${tsk ? "Data" : "Comença"}</label><input type="date" id="fxd" value="${E(c.data || "")}"></div>${tsk ? "" : `<div><label>Acaba (si dura més d'un dia)</label><input type="date" id="fxf" value="${E(c.fi || "")}"></div>`}</div>
    ${tsk ? "" : `<div class="cpfl"><div><label>Hora${c.fi > c.data ? " (només el primer dia)" : ""}</label><input type="time" id="fxh1" value="${E(c.hora || "")}"></div><div><label>Fins a les</label><input type="time" id="fxh2" value="${E(c.horafi || "")}"></div></div>
    <label>Lloc</label><input id="fxl" value="${E(c.lloc || "")}">`}
    <label>Notes</label><textarea id="fxn" rows="3">${E(c.notes || "")}</textarea>
    <p class="em" id="fxnota" style="margin:8px 0 0"></p>
    <div class="sfoot">${ve ? `<button class="del" data-fxk="del">Eliminar</button>` : `<span></span>`}<button class="b" data-fxk="desa">${ve ? "Fet" : "Afegir"}</button></div>`, () => { const b = document.getElementById("hshc"); b.onclick = b.oninput = b.onchange = b.onkeydown = null });
   const box = document.getElementById("hshc");
   box.oninput = e => { if (e.target.id === "fxt") { c.titol = e.target.value; detecta(e.target.value); endevina(e.target) } };
   box.onchange = e => { if (e.target.id === "fxp") { if (e.target.value === c.dest) return; tocat = true; llegeix(); c.dest = e.target.value; pinta() } else if (e.target.id === "fxd" || e.target.id === "fxf") { llegeix(); pinta() } };
   box.onclick = async e => {
    const t = e.target.closest("[data-fxt]"); if (t) { llegeix(); c.tipus = t.dataset.fxt; tipTocat = true; return pinta() }
    const b = e.target.closest("[data-fxk]"); if (!b) return;
    if (b.dataset.fxk === "del") { if (!await H.confirma("Eliminar aquest esdeveniment?")) return; await treu(); H.cerrar(); H.toast("Eliminat"); return fet && fet() }
    llegeix(); if (!/^\d{4}-\d{2}-\d{2}$/.test(c.data || "")) return H.toast("Falta la data");
    await desa(); H.cerrar(); fet && fet();
   };
   box.onkeydown = e => { if (e.key === "Enter" && e.target.tagName === "INPUT") box.querySelector('[data-fxk="desa"]').click() };
   nota();
   if (nou) setTimeout(() => { const i = document.getElementById("fxt"); i && !i.value && innerWidth > 700 && i.focus() }, 30);
  };
  const v = k => { const x = document.getElementById(k); return x ? x.value : null };
  const llegeix = () => { const o = { titol: v("fxt"), data: v("fxd"), fi: v("fxf"), hora: v("fxh1"), horafi: v("fxh2"), lloc: v("fxl"), notes: v("fxn") }; for (const k in o) if (o[k] !== null) c[k] = k === "titol" || k === "lloc" ? o[k].trim() : o[k]; const s = v("fxp"); if (s !== null) c.dest = s };
  // treu l'original del lloc on era
  async function treu() {
   if (src.cid) { const p = (await H.col("proyecto")).find(x => x.id === src.pid); if (p) { p.cal = (p.cal || []).filter(x => x.id !== src.cid); await H.put(p, 1) } }
   else if (src.eid && ve) await H.del(ve);
  }
  async function desa() {
   const pers = c.dest === "pers", pid = pers ? "" : c.dest, multi = c.fi > c.data;
   const net = { titol: c.titol || "", data: c.data, ...(multi ? { fi: c.fi } : {}), ...(c.hora ? { hora: c.hora } : {}), ...(c.hora && c.horafi > c.hora ? { horafi: c.horafi } : {}), ...(c.lloc ? { lloc: c.lloc } : {}), ...(c.notes ? { notes: c.notes } : {}) };
   if (nou && !pers && c.tipus === "Tasca") { await H.put({ id: H.uid("tarea"), titulo: c.titol || "Tasca", fecha: c.data, hecha: false, proyecto: pid, ...(c.notes ? { notas: c.notes } : {}) }, 1); return H.toast("Tasca afegida") }
   if (nou && !pers && c.tipus === "Reunió" && !multi) {
    const pr = ps.find(x => x.id === pid);
    await H.put({ id: H.uid("reunion"), titulo: c.titol || (pr && pr.titulo) || "Reunió", fecha: c.data, hora: c.hora || "", ...(net.horafi ? { durada: min(net.horafi) - min(c.hora) } : {}), ...(c.lloc ? { lugar: c.lloc } : {}), ...(c.notes ? { apuntes: c.notes } : {}), proyecto: pid }, 1);
    return H.toast("Reunió afegida");
   }
   const tipus = TIPUS.some(x => x[0] === c.tipus) ? c.tipus : "Altres";
   if (pid) { // a la llista de dates del projecte
    const mateix = src.cid && src.pid === pid;
    if (!mateix && ve) await treu();
    const p = (await H.col("proyecto")).find(x => x.id === pid); if (!p) return H.toast("No he trobat el projecte");
    // el títol no repeteix el projecte ni el tipus («Rodatge Días de Sal» → Rodatge, sense detall)
    let tt = net.titol; H.titols(p).forEach(t => { if (t) tt = tt.replace(new RegExp("(^|[^\\p{L}\\p{N}])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^\\p{L}\\p{N}])", "giu"), "$1 ") });
    tt = tt.replace(/\s+/g, " ").replace(/^[\s·:–-]+|[\s·:–-]+$/g, "").trim(); if (tt.toLowerCase() === tipus.toLowerCase()) tt = ""; net.titol = tt;
    p.cal = p.cal || []; const id = mateix ? src.cid : uidc(), i = p.cal.findIndex(x => x.id === id), x = { id, tipus, ...net };
    if (!x.titol) delete x.titol;
    if (i >= 0) p.cal[i] = x; else p.cal.push(x);
    p.cal.sort((a, b) => (a.data || "").localeCompare(b.data || "") || (a.hora || "").localeCompare(b.hora || ""));
    await H.put(p, 1);
   } else { // esdeveniment propi (sense projecte o Personal)
    if (src.cid) await treu();
    const d = { id: src.eid || H.uid("event"), titulo: net.titol || (pers ? "Personal" : tipus), tipus: pers ? "Personal" : tipus, data: net.data, ...(net.fi ? { fi: net.fi } : {}), ...(net.hora ? { hora: net.hora } : {}), ...(net.horafi ? { horafi: net.horafi } : {}), ...(net.lloc ? { lloc: net.lloc } : {}), ...(net.notes ? { notes: net.notes } : {}), ...(pers ? { personal: 1 } : {}) };
    await H.put(d, 1);
   }
   H.toast(nou ? "Afegit" : "Desat");
  }
  pinta();
  if (nou && c.titol) detecta(c.titol);
 }

 const mk = (cfg = {}) => {
  let vista = "mes", base = null, ver = 0, EV = [], perdut = false;
  const CL = cfg.clau || "ag-vista2";
  try { vista = localStorage.getItem(CL) || "mes" } catch (e) { }

  function rang() {
    const b = base || H.today(), d = dia(b);
    if (vista === "mes") { const p = iso(new Date(d.getFullYear(), d.getMonth(), 1, 12)), u = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); return { de: dilluns(p), a: suma(dilluns(u), 6), mes: d.getMonth(), any: d.getFullYear() } }
    const de = dilluns(b); return { de, a: suma(de, 6), mes: dia(suma(de, 3)).getMonth(), any: dia(suma(de, 3)).getFullYear() };
  }

  // ---------- esdeveniments: {d0, d1, h, hf, t, k, col, cal, lloc, o, mv, pers} ----------
  async function delHub(de, a) {
    const [t, r, pdr, fe, cu, cv, ps, ev] = await Promise.all(["tarea", "reunion", "pdr", "feina", "curs", "convocatoria", "proyecto", "event"].map(x => H.col(x).catch(() => [])));
    const pn = id => (ps.find(x => x.id === id) || {}).titulo || "", dins = d => d && d >= de && d <= a, out = [], u = (d, o) => out.push({ d0: d, d1: d, ...o });
    t.filter(x => !x.hecha && dins(x.fecha)).forEach(x => u(x.fecha, { t: x.titulo || "Tasca", k: "tasca", o: ["tarea", x.id], mv: { t: "tarea", id: x.id } }));
    r.filter(x => dins(x.fecha)).forEach(x => u(x.fecha, { h: x.hora, t: x.titulo || "Reunió", k: "reunio", lloc: x.lugar, o: ["reunion", x.id], mv: { t: "reunion", id: x.id } }));
    pdr.forEach(x => (x.dias || []).forEach((d, i) => dins(d.fecha) && u(d.fecha, { h: ((String(d.calls || "").match(/\b\d{1,2}:\d{2}\b/) || [""])[0]).padStart(5, "0").replace(/^0+$/, ""), t: `Rodatge ${pn(x.proyecto) || x.titulo || ""} · J${i + 1}`, k: "rodatge", o: ["pdr", x.id], mv: { t: "pdr", id: x.id, i } })));
    fe.forEach(x => { if (!x.ini) return; const f = x.fin && x.fin >= x.ini ? x.fin : x.ini; if (f < de || x.ini > a) return; out.push({ d0: x.ini, d1: f, t: `${x.rol || "Feina"}: ${x.titulo || ""}`, k: "feina", tot: 1, o: ["feina", x.id], mv: { t: "feina", id: x.id } }) });
    cu.forEach(x => (x.setmanes || []).forEach((s, i) => s && dins(s.data) && u(s.data, { h: s.hora, t: `Classe: ${x.titulo || ""}`, k: "classe", lloc: x.centre, o: ["curs", x.id], mv: { t: "curs", id: x.id, sid: s.id || i } })));
    cv.filter(x => (!x.estado || x.estado === "Per presentar") && dins(x.limite)).forEach(x => u(x.limite, { t: "Límit: " + (x.titulo || ""), k: "limit", tot: 1, o: ["convocatoria", x.id] }));
    // dates del calendari del Resum de cada projecte (p.cal)
    ps.forEach(p => (p.cal || []).forEach(c => { if (!c || !c.data) return; const f = c.fi && c.fi > c.data ? c.fi : c.data; if (f < de || c.data > a) return; out.push({ d0: c.data, d1: f, h: f > c.data ? "" : c.hora, hf: c.horafi, t: `${c.titol || c.tipus || "Data"} · ${p.titulo || ""}`, k: "proj", col: colT(c.tipus), tot: f > c.data || !c.hora ? 1 : 0, lloc: c.lloc, o: ["pcal", p.id, c.id], mv: { t: "pcal", id: p.id, cid: c.id } }) }));
    // esdeveniments propis (sense projecte o Personal)
    ev.forEach(x => { if (!x.data) return; const f = x.fi && x.fi > x.data ? x.fi : x.data; if (f < de || x.data > a) return; out.push({ d0: x.data, d1: f, h: f > x.data ? "" : x.hora, hf: x.horafi, t: x.titulo || x.tipus || "Esdeveniment", k: x.personal ? "pers" : "ev", pers: !!x.personal, col: x.personal ? PERS : colT(x.tipus), tot: f > x.data || !x.hora ? 1 : 0, lloc: x.lloc, o: ["event", x.id], mv: { t: "event", id: x.id } }) });
    return out;
  }
  const ck = (de, a) => "ag2:" + de + ":" + a;
  const deCopia = (de, a) => { try { return JSON.parse(localStorage.getItem(ck(de, a)) || "null") } catch (e) { return null } };
  async function deGoogle(de, a) {
    const r = await H.api("GET", `correu/agenda?de=${de}&a=${a}`);
    const l = (r.ev || []).map(e => ({ d0: e.ini.slice(0, 10), d1: (e.fi || e.ini).slice(0, 10), h: e.tot ? "" : e.ini.slice(11, 16), hf: e.tot ? "" : (e.fi || "").slice(11, 16), t: e.t, k: "google", col: e.color, cal: e.cal, lloc: e.lloc, tot: !!e.tot }));
    const g = { l, quan: Date.now() };
    try { localStorage.setItem(ck(de, a), JSON.stringify(g)); Object.keys(localStorage).filter(k => /^ag2?:/.test(k) && k !== ck(de, a)).slice(0, -6).forEach(k => localStorage.removeItem(k)) } catch (e) { }
    return g;
  }

  // ---------- dibuix ----------
  // Una setmana: fila de números i, a sota, carrils. Els de diversos dies van primer, com a barres.
  function setmana(dl, evs, o) {
    const ds = [...Array(7)].map((_, i) => suma(dl, i)), fi = ds[6], avui = H.today();
    const llarg = evs.filter(e => e.d1 > e.d0 && e.d1 >= dl && e.d0 <= fi).sort((x, y) => x.d0.localeCompare(y.d0) || dies(y.d0, y.d1) - dies(x.d0, x.d1));
    const curt = evs.filter(e => e.d1 <= e.d0 && e.d0 >= dl && e.d0 <= fi).sort((x, y) => (x.tot || !x.h ? 0 : 1) - (y.tot || !y.h ? 0 : 1) || (x.h || "").localeCompare(y.h || ""));
    const ocup = [...Array(7)].map(() => []), peces = [], max = o.max;
    llarg.forEach(e => { const c0 = Math.max(0, dies(dl, e.d0)), c1 = Math.min(6, dies(dl, e.d1)); let f = 0; while ([...Array(c1 - c0 + 1)].some((_, i) => ocup[c0 + i][f])) f++; if (f >= max) { for (let c = c0; c <= c1; c++) ocup[c].mes = (ocup[c].mes || 0) + 1; return } for (let c = c0; c <= c1; c++) ocup[c][f] = 1; peces.push({ e, c0, c1, f, talla0: e.d0 < dl || e.tall0, talla1: e.d1 > fi || e.tall1 }) });
    curt.forEach(e => { const c = dies(dl, e.d0); let f = 0; while (ocup[c][f]) f++; if (f >= max) { ocup[c].mes = (ocup[c].mes || 0) + 1; return } ocup[c][f] = 1; peces.push({ e, c0: c, c1: c, f }) });
    const files = Math.max(o.min || 0, ...ocup.map(x => x.length));
    const pers = new Set(); evs.forEach(e => { if (e.pers) for (let d = e.d0; d <= e.d1; d = suma(d, 1)) pers.add(d) });
    const pastilla = p => { const e = p.e, cls = e.k === "tasca" ? "tsk" : e.tot || p.c1 > p.c0 || !e.h ? "tot" : "hr";
      return `<button class="agp ${cls}${p.talla0 ? " t0" : ""}${p.talla1 ? " t1" : ""}${e.mv ? " mv" : ""}" style="grid-column:${p.c0 + 1}/${p.c1 + 2};grid-row:${p.f + 2};--c:${E(e.col || COL[e.k] || "#8e8e93")}" data-ag="ev" data-i="${EV.push(e) - 1}" data-d="${ds[p.c0]}" title="${E([e.h && e.h + (e.hf ? "–" + e.hf : ""), e.t, e.cal || NOMK[e.k]].filter(Boolean).join(" · "))}">${cls === "tsk" ? `<i class="agr"></i>` : ""}<span>${E(e.t)}</span>${cls === "hr" && o.hores ? `<small>${E(e.h)}</small>` : ""}</button>` };
    return `<div class="agw" data-dl="${dl}" style="grid-template-rows:auto repeat(${files},var(--agl)) ${ocup.some(x => x.mes) ? "auto" : ""} 1fr">
      ${ds.map((d, i) => { const fora = o.mes != null && dia(d).getMonth() !== o.mes; return `<button class="agn ${d === avui ? "avui" : ""} ${i > 4 ? "cap" : ""}" ${fora ? "hidden" : ""} style="grid-column:${i + 1};grid-row:1" data-ag="dia" data-d="${d}" aria-label="${E(H.fecha(d, 1))}"><span>${dia(d).getDate()}</span></button>` }).join("")}
      ${peces.map(pastilla).join("")}
      ${ocup.map((x, i) => x.mes ? `<button class="agmes" style="grid-column:${i + 1};grid-row:${files + 2}" data-ag="dia" data-d="${ds[i]}">+${x.mes}</button>` : "").join("")}
      <div class="agfons" style="grid-row:1/-1;grid-column:1/-1" data-ag="fons" data-dl="${dl}"></div>
      ${ds.map((d, i) => `<i class="agcel${pers.has(d) ? " pers" : ""}" ${o.mes != null && dia(d).getMonth() !== o.mes ? "hidden" : ""} style="grid-column:${i + 1};grid-row:1/-1" data-d="${d}"></i>`).join("")}</div>`;
  }

  async function pinta(box) {
    if (!box) return; const v = ++ver, r = rang(), { de, a } = r;
    const [hub, gc] = await Promise.all([(cfg.fonts || delHub)(de, a), cfg.google === false ? {} : H.api("GET", "correu/config").catch(() => ({}))]);
    let g = deCopia(de, a); if (v !== ver) return;
    const mob = innerWidth < 700;
    const dibuixa = (gl, peu) => {
      if (box.querySelector(".agcal.agarr")) { perdut = true; return } // no es repinta mentre s'arrossega (es fa en amollar)
      // a la vista de mes, només els dies del mes (com a l'iPhone): el que en surt es retalla
      const m0 = iso(new Date(r.any, r.mes, 1, 12)), m1 = iso(new Date(r.any, r.mes + 1, 0, 12));
      const evs = hub.concat(gl ? gl.l : []).map(e => ({ ...e, od0: e.d0, od1: e.d1 })).filter(e => vista !== "mes" || (e.d1 >= m0 && e.d0 <= m1)).map(e => vista === "mes" && (e.d0 < m0 || e.d1 > m1) ? { ...e, d0: e.d0 < m0 ? m0 : e.d0, d1: e.d1 > m1 ? m1 : e.d1, tall0: e.d0 < m0, tall1: e.d1 > m1 } : e), setm = []; for (let d = de; d <= a; d = suma(d, 7)) setm.push(d);
      EV = [];
      box.innerHTML = `<div class="card agc"><div class="agh"><h3 class="agt">${MESOS[r.mes]}<small>${r.any}</small></h3><span style="flex:1"></span>${cfg.cap || `<button class="b2 agnou" data-ag="nou" title="Afegir (o arrossega per diversos dies)">+</button>`}
          <div class="agseg"><button class="${vista === "setmana" ? "on" : ""}" data-ag="vista" data-v="setmana">Setmana</button><button class="${vista === "mes" ? "on" : ""}" data-ag="vista" data-v="mes">Mes</button></div>
          <div class="agnav"><button data-ag="ant" aria-label="Anterior">‹</button><button data-ag="avui">Avui</button><button data-ag="seg" aria-label="Següent">›</button></div></div>
        <div class="agdh">${["dl", "dt", "dc", "dj", "dv", "ds", "dg"].map((x, i) => `<span class="${i > 4 ? "cap" : ""}">${x}</span>`).join("")}</div>
        <div class="agcal v-${vista}">${setm.map(dl => setmana(dl, evs, vista === "mes" ? { max: mob ? 3 : 4, min: cfg.min != null ? cfg.min : mob ? 2 : 3, mes: r.mes } : { max: mob ? 6 : 10, min: 5, hores: 1 })).join("")}</div>
        <div class="agpeu">${peu}</div></div>`;
    };
    const fa = q => Date.now() - q < 9e4 ? "ara" : "fa " + Math.round((Date.now() - q) / 6e4) + " min";
    if (cfg.google === false) { const pp = cfg.peu ? await cfg.peu() : ""; if (v === ver) dibuixa(null, pp); return }
    const peu = (gl, err) => !gc.connectat ? `Google Calendar no està connectat: connecta el pont de Google a <a href="#" data-ag="cfg">Configuració</a>.`
      : err ? `No he pogut llegir Google Calendar${gl ? ` (es veu la còpia de ${fa(gl.quan)})` : ""}.${err === "accio" ? " Torna a enganxar pont-gmail.gs a Apps Script i fes una implementació nova." : ""}`
      : `Google Calendar · actualitzat ${gl ? fa(gl.quan) : "…"}`;
    dibuixa(g, peu(g));
    if (!gc.connectat || (g && Date.now() - g.quan < 5 * 60e3)) return;
    try { g = await deGoogle(de, a); if (v === ver) dibuixa(g, peu(g)) } catch (e) { if (v === ver) dibuixa(g, peu(g, e && e.error || "xarxa")) }
  }

  // ---------- interfície ----------
  function connecta(root, repinta) {
    const nouA = (d0, d1) => cfg.nou ? cfg.nou(d0, d1) : fitxa({ d0, d1 }, repinta);
    let sup = 0;
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-ag]"); if (!b) return; if (b.tagName === "A") e.preventDefault();
      if (Date.now() - sup < 400 && b.closest(".agcal")) { e.preventDefault(); return } // acaba d'arrossegar
      const k = b.dataset.ag, { de } = rang();
      if (cfg.clic && cfg.clic(k, b, e)) return;
      if (k === "cfg") return hubShow("ajustos");
      if (k === "nou") return nouA(H.today());
      if (k === "vista") { vista = b.dataset.v; try { localStorage.setItem(CL, vista) } catch (er) { } return repinta() }
      if (k === "avui") { base = null; return repinta() }
      if (k === "ant" || k === "seg") { const s = k === "ant" ? -1 : 1, d = dia(base || H.today()); base = vista === "mes" ? iso(new Date(d.getFullYear(), d.getMonth() + s, 1, 12)) : suma(de, 7 * s); return repinta() }
      if (k === "ev") { const ev = EV[+b.dataset.i]; if (innerWidth >= 700 && ev && ((cfg.obre && cfg.obre(ev)) || obreEv(ev, repinta))) return; return (cfg.dia || obreDia)(b.dataset.d) }
      if (k === "dia") return (cfg.dia || obreDia)(b.dataset.d);
      if (k === "fons") { const r = b.getBoundingClientRect(), c = Math.min(6, Math.max(0, Math.floor((e.clientX - r.left) / (r.width / 7)))); return (cfg.dia || obreDia)(suma(b.dataset.dl, c)) }
    });

    // arrossegar: moure una pastilla o seleccionar dies
    let g = null;
    const diaA = (x, y) => { const el = document.elementFromPoint(x, y), w = el && el.closest(".agw"); if (!w || !root.contains(w) || !w.dataset.dl) return null; const r = w.getBoundingClientRect(), d = suma(w.dataset.dl, Math.min(6, Math.max(0, Math.floor((x - r.left) / (r.width / 7))))), n = w.querySelector(`.agn[data-d="${d}"]`); return n && n.hidden ? null : d }; // els dies d'un altre mes (amagats) no compten
    const marca = (a, b) => root.querySelectorAll(".agcel").forEach(c => c.classList.toggle("sel", !!a && c.dataset.d >= a && c.dataset.d <= b));
    const neteja = () => { if (!g) return; clearTimeout(g.tm); if (g.gh) g.gh.remove(); if (g.p) g.p.classList.remove("agori"); const cal = root.querySelector(".agcal"); cal && cal.classList.remove("agarr"); document.body.classList.remove("agdrg"); marca(null); g = null; if (perdut) { perdut = false; setTimeout(repinta) } removeEventListener("pointermove", mou_); removeEventListener("pointerup", amolla); removeEventListener("pointercancel", cancel) };
    const comença = () => {
      g.on = true; document.body.classList.add("agdrg"); const cal = root.querySelector(".agcal"); cal && cal.classList.add("agarr");
      if (g.ev) { g.p.classList.add("agori"); const r = g.p.getBoundingClientRect(), gh = g.gh = document.createElement("div"); gh.className = "agghost " + g.p.className.replace(/\b(mv|agori|t0|t1)\b/g, ""); gh.style.cssText = `--c:${g.p.style.getPropertyValue("--c")};width:${Math.min(r.width, 220)}px;height:${r.height}px`; gh.innerHTML = g.p.innerHTML; document.body.appendChild(gh) }
      segueix(g.x, g.y);
    };
    const segueix = (x, y) => {
      const d = diaA(x, y) || g.last || g.d; g.last = d;
      if (g.gh) g.gh.style.transform = `translate(${x + 6}px,${y - 12}px)`;
      if (g.ev) { const n = dies(g.d, d); marca(suma(g.ev.od0, n), suma(g.ev.od1, n)) }
      else marca(d < g.d ? d : g.d, d < g.d ? g.d : d);
    };
    function mou_(e) {
      if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, lluny = dx * dx + dy * dy;
      if (!g.on) { if (g.mouse && lluny > 25) comença(); else if (!g.mouse && lluny > 80) return neteja(); else return }
      e.preventDefault(); segueix(e.clientX, e.clientY);
    }
    async function amolla(e) {
      if (!g) return; const s = g; if (!s.on) return neteja();
      sup = Date.now(); const d = s.last || s.d; neteja();
      if (s.ev) { const n = dies(s.d, d); if (!n) return; if (await mou(s.ev.mv, n, repinta)) { repinta(); H.toast(`Mogut al ${H.fecha(suma(s.ev.od0, n), 1)}${innerWidth >= 700 ? " · ⌘Z per desfer" : ""}`) } else H.toast("No s'ha pogut moure") }
      else nouA(d < s.d ? d : s.d, d < s.d ? s.d : d);
    }
    const cancel = () => neteja();
    root.addEventListener("pointerdown", e => {
      if (e.button || g) return;
      const w = e.target.closest(".agw"); if (!w || !root.contains(w)) return;
      const p = e.target.closest(".agp"), ev = p ? EV[+p.dataset.i] : null;
      if (p && !(ev && ev.mv)) return; // Google i límits: només clic
      if (!p && !e.target.closest(".agfons,.agn")) return;
      const d = diaA(e.clientX, e.clientY); if (!d) return;
      g = { x: e.clientX, y: e.clientY, d, ev, p, mouse: e.pointerType === "mouse", on: false };
      if (!g.mouse) g.tm = setTimeout(() => { if (g && !g.on) { comença(); navigator.vibrate && navigator.vibrate(8) } }, 380);
      addEventListener("pointermove", mou_, { passive: false }); addEventListener("pointerup", amolla); addEventListener("pointercancel", cancel);
    });
    // amb el dit: mentre s'arrossega, la pàgina no es desplaça
    root.addEventListener("touchmove", e => { if (g && g.on) e.preventDefault() }, { passive: false });
    root.addEventListener("contextmenu", e => { if (g && e.target.closest(".agcal")) e.preventDefault() });
  }
  async function obreDia(d) {
    const { de, a } = rang(), g = deCopia(de, a), l = (await delHub(d, d)).concat(g ? g.l : []).filter(x => x.d0 <= d && x.d1 >= d).sort((x, y) => (x.h || "").localeCompare(y.h || ""));
    H.sheet(`<h2 style="margin-top:0;font-size:22px;color:var(--ink);text-transform:none;letter-spacing:0">${E(H.fecha(d, 1))}</h2>
      ${l.length ? l.map((x, i) => `<div class="r" ${x.o ? `data-agi="${i}"` : ""}><i class="dot" style="background:${E(x.col || COL[x.k] || "#8e8e93")}"></i><div class="g"><b>${E(x.t)}</b><small>${E([x.h ? x.h + (x.hf ? "–" + x.hf : "") : "Tot el dia", x.d1 > x.d0 ? `${H.fecha(x.d0)} – ${H.fecha(x.d1)}` : "", x.lloc, x.cal || NOMK[x.k]].filter(Boolean).join(" · "))}</small></div></div>`).join("") : `<p class="em">Res aquest dia.</p>`}
      <label>Afegir a aquest dia</label><div class="row"><input id="agt" placeholder="Què hi ha? (es detecta el projecte)"><button class="b" data-agk="nou">Afegir</button></div>`, () => { const b = document.getElementById("hshc"); b.onclick = b.onkeydown = null });
    const box = document.getElementById("hshc"), rep = () => pinta(document.getElementById("agbox"));
    box.onclick = async e => {
      const r = e.target.closest("[data-agi]"); if (r) return obreEv(l[+r.dataset.agi], rep);
      if (e.target.closest('[data-agk="nou"]')) { const t = document.getElementById("agt").value.trim(); H.cerrar(); fitxa({ d0: d, titol: t }, rep) }
    };
    box.onkeydown = e => { if (e.target.id === "agt" && e.key === "Enter") box.querySelector('[data-agk="nou"]').click() };
  }
  return { pinta, connecta };
 };
 const ag = mk(); ag.nou = mk; ag.TIPUS = TIPUS; ag.colT = colT; ag.fitxa = fitxa; ag.mou = mou; ag.PERS = PERS;
 return ag;
})();
