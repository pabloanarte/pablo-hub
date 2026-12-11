// Diners → «Les meves tarifes»: el preu real de cada servei (base, sense IVA ni IRPF). Doc `ajust:tarifes` {l:[{id, nom, u, p}]}.
// Les factures (sections/factura.js) hi agafen el preu de cada línia; si es cobra menys, la diferència surt com a descompte.
(() => {
  const { E } = H, el = document.getElementById("s-tarifes");
  // Recomanades (des. 2026): director emergent a Barcelona amb curts en festivals; ajudantia i script a preu de mercat de videoclip/curt/publicitat petita.
  const DEF = [
    { id: "dir-rod", nom: "Direcció · jornada de rodatge", u: "jornada", p: 700 },
    { id: "dir-pub", nom: "Direcció · jornada de rodatge de publicitat", u: "jornada", p: 1200 },
    { id: "dir-pre", nom: "Direcció · jornada de preproducció", u: "jornada", p: 300 },
    { id: "dir-post", nom: "Direcció · jornada de postproducció", u: "jornada", p: 250 },
    { id: "dir-trac", nom: "Tractament i proposta creativa", u: "projecte", p: 300 },
    { id: "ad-rod", nom: "Ajudant de direcció · jornada de rodatge", u: "jornada", p: 350 },
    { id: "ad-pre", nom: "Ajudant de direcció · jornada de preproducció", u: "jornada", p: 200 },
    { id: "scr-rod", nom: "Script · jornada de rodatge", u: "jornada", p: 250 },
    { id: "doc-h", nom: "Docència · hora de taller", u: "hora", p: 50 }
  ];
  // noms de les recomanades en castellà i anglès (per a les factures en aquests idiomes; si canvies el nom, surt el teu en tots)
  const TR = {
    "dir-rod": ["Dirección · jornada de rodaje", "Directing · shooting day"], "dir-pub": ["Dirección · jornada de rodaje de publicidad", "Directing · commercial shooting day"],
    "dir-pre": ["Dirección · jornada de preproducción", "Directing · pre-production day"], "dir-post": ["Dirección · jornada de postproducción", "Directing · post-production day"],
    "dir-trac": ["Tratamiento y propuesta creativa", "Treatment and creative proposal"], "ad-rod": ["Ayudante de dirección · jornada de rodaje", "Assistant director · shooting day"],
    "ad-pre": ["Ayudante de dirección · jornada de preproducción", "Assistant director · pre-production day"], "scr-rod": ["Script · jornada de rodaje", "Script supervisor · shooting day"],
    "doc-h": ["Docencia · hora de taller", "Teaching · workshop hour"]
  };
  const UN = { jornada: { ca: ["jornada", "jornades"], es: ["jornada", "jornadas"], en: ["day", "days"] }, hora: { ca: ["hora", "hores"], es: ["hora", "horas"], en: ["hour", "hours"] }, projecte: { ca: ["projecte", "projectes"], es: ["proyecto", "proyectos"], en: ["project", "projects"] } };
  // tarifa més habitual per a cada rol d'una feina
  const PER_ROL = { "Direcció": "dir-rod", "Ajudant de direcció": "ad-rod", "Script": "scr-rod", "Docència": "doc-h" };
  let DOC = null;
  async function doc() {
    if (DOC) return DOC;
    const a = await H.col("ajust"); DOC = a.find(x => x.id === "ajust:tarifes");
    if (!DOC) DOC = { id: "ajust:tarifes", l: DEF.map(x => ({ ...x })) }; // no es desa fins que es toca
    return DOC;
  }
  const llista = async () => (await doc()).l || [];
  const nomDe = (t, lang) => { if (!t) return ""; const d = DEF.find(x => x.id === t.id); return lang !== "ca" && d && d.nom === t.nom && TR[t.id] ? TR[t.id][lang === "en" ? 1 : 0] : t.nom };
  const unitat = (u, q, lang) => { const o = UN[u] || UN.projecte, x = o[lang] || o.ca; return Math.abs(q - 1) < 1e-9 ? x[0] : x[1] };
  window.TAR = { llista, nomDe, unitat, PER_ROL, UN, DEF };

  const num = v => { let s = String(v ?? "").replace(/[\s€]/g, ""); if (!s) return NaN; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return Number(s) };
  const eur = n => { const [e, c] = Math.abs(n).toFixed(2).split("."); return (n < 0 ? "−" : "") + e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (c === "00" ? "" : "," + c) + " €" };
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  async function impostos() { const f = (await H.col("ajust")).find(x => x.id === "ajust:factura") || {}; return { iva: f.iva === "" || f.iva == null ? 0 : +f.iva, irpf: f.irpf === "" || f.irpf == null ? 15 : +f.irpf } }
  const xifres = (p, k) => { const qi = r2(p * k.iva / 100), qr = r2(p * k.irpf / 100); return `net per a tu ${eur(r2(p - qr))} · paga el client ${eur(r2(p + qi))}` };

  async function pinta() {
    const d = await doc(), k = await impostos();
    el.innerHTML = `<div class="card" style="max-width:860px">
      <h3 style="margin:0 0 4px">Les meves tarifes</h3>
      <p class="em" style="margin:0 0 14px">El que cobres per cada servei, en base (sense IVA ni IRPF). A les factures surt com a preu i, si aquella vegada cobres menys, la diferència surt com a descompte. Ara mateix: IVA ${k.iva}&nbsp;% · IRPF ${k.irpf}&nbsp;% (Configuració → Dades per a les factures).</p>
      <div id="trl">${(d.l || []).map(t => `<div class="trr" data-id="${E(t.id)}">
        <input data-f="nom" value="${E(t.nom)}" placeholder="Servei">
        <select data-f="u">${Object.keys(UN).map(u => `<option value="${u}" ${t.u === u ? "selected" : ""}>per ${UN[u].ca[0]}</option>`).join("")}</select>
        <input data-f="p" inputmode="decimal" value="${t.p === "" || t.p == null ? "" : String(t.p).replace(".", ",")}" placeholder="€">
        <button class="trx" data-k="treu" title="Treure">×</button>
        <small class="trs">${+t.p ? xifres(+t.p, k) : ""}</small></div>`).join("")}</div>
      <div class="bar" style="margin-top:12px"><button class="b2" data-k="nova">+ Tarifa</button><span style="flex:1"></span><button class="b2" data-k="def">Tornar a les recomanades</button></div></div>`;
  }
  const desa = d => { H.put(d) };
  el.addEventListener("input", async e => {
    const r = e.target.closest(".trr"); if (!r) return;
    const d = await doc(), t = d.l.find(x => x.id === r.dataset.id); if (!t) return;
    const f = e.target.dataset.f;
    if (f === "p") { const n = num(e.target.value); t.p = isNaN(n) ? "" : n; const k = await impostos(); r.querySelector(".trs").textContent = +t.p ? xifres(+t.p, k) : "" }
    else t[f] = e.target.value;
    desa(d);
  });
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const d = await doc();
    if (b.dataset.k === "nova") { d.l.push({ id: "t" + Date.now().toString(36), nom: "", u: "jornada", p: "" }); desa(d); await pinta(); const i = el.querySelectorAll('#trl [data-f="nom"]'); i[i.length - 1].focus() }
    if (b.dataset.k === "treu") { const id = b.closest(".trr").dataset.id; d.l = d.l.filter(x => x.id !== id); desa(d); pinta() }
    if (b.dataset.k === "def") { if (!await H.confirma("Tornar a les tarifes recomanades? Es perden els canvis que hi hagis fet.", { ok: "Tornar-hi" })) return; d.l = DEF.map(x => ({ ...x })); desa(d); pinta() }
  });
  const st = document.createElement("style");
  st.textContent = `.trr{display:grid;grid-template-columns:minmax(0,1fr) 140px 110px 32px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--bd)}.trr input,.trr select{margin:0}.trr .trs{grid-column:1/-1;margin:-2px 0 2px}.trx{border:0;background:none;color:var(--mut);font-size:20px;cursor:pointer;padding:0}.trx:hover{color:#ff3b30}
  @media(max-width:640px){.trr{grid-template-columns:minmax(0,1fr) 96px 32px}.trr [data-f="nom"]{grid-column:1/-1}}`;
  document.head.appendChild(st);
  addEventListener("hub-sec", e => { if (e.detail === "tarifes") pinta() });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) { DOC = null; pinta() } });
  if (!el.hidden) pinta(); // s'ha recarregat estant aquí
})();
