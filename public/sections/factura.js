// Feina i factura (Diners): pàgina al mig, no una fitxa lateral. A l'esquerra la feina, les línies (amb el preu de «Les meves tarifes»),
// l'import acordat i les dades de la factura; a la dreta la factura tal com sortirà en PDF, en directe.
// Import acordat: es pot posar en base, en el que et queda net (base − IRPF) o en el que paga el client (base + IVA); la base es calcula sola.
// Si la base queda per sota de la tarifa, la diferència surt a la factura com a descompte (amb el %), i al peu una nota amb la tarifa habitual.
// Dades a la feina: `fac` {l:[{id, t (id de la tarifa), c (concepte escrit a mà), q, u, p}], acord, mode: base|net|cli, pct, lang, nota}; `total` = base de la factura.
(() => {
  const { E } = H, el = document.getElementById("s-factura");
  const EST = ["Pressupostat", "Confirmat", "Fet", "Facturat", "Cobrat"];
  const ROLS = ["Ajudant de direcció", "Script", "Direcció", "Docència"];
  const MODES = [["base", "Base", "+ IVA, − IRPF"], ["net", "El que em queda", "net, després de l'IRPF"], ["cli", "El que paga el client", "base + IVA, tot inclòs"]];
  const T = {
    ca: { fac: "Factura", num: "Núm.", data: "Data", client: "Client", proj: "Projecte", conc: "Concepte", q: "Quantitat", preu: "Preu", imp: "Import", sub: "Subtotal", desc: "Descompte", base: "Base imposable", iva: "IVA", irpf: "Retenció IRPF", tot: "Total a pagar", iban: "Pagament per transferència a l'IBAN", loc: "ca-ES",
      nota: (t, p, x) => `La meva tarifa habitual per a aquests serveis és de ${t}. En aquesta factura hi he aplicat un descompte del ${p} (${x}).`, rol: {} },
    es: { fac: "Factura", num: "Nº", data: "Fecha", client: "Cliente", proj: "Proyecto", conc: "Concepto", q: "Cantidad", preu: "Precio", imp: "Importe", sub: "Subtotal", desc: "Descuento", base: "Base imponible", iva: "IVA", irpf: "Retención IRPF", tot: "Total a pagar", iban: "Pago por transferencia al IBAN", loc: "es-ES",
      nota: (t, p, x) => `Mi tarifa habitual para estos servicios es de ${t}. En esta factura he aplicado un descuento del ${p} (${x}).`, rol: { "Direcció": "Dirección", "Ajudant de direcció": "Ayudante de dirección", "Script": "Script", "Docència": "Docencia" } },
    en: { fac: "Invoice", num: "No.", data: "Date", client: "Client", proj: "Project", conc: "Description", q: "Qty", preu: "Unit price", imp: "Amount", sub: "Subtotal", desc: "Discount", base: "Taxable base", iva: "VAT", irpf: "IRPF withholding", tot: "Total due", iban: "Payment by bank transfer to IBAN", loc: "en-GB",
      nota: (t, p, x) => `My standard rate for these services is ${t}. A ${p} discount (${x}) has been applied to this invoice.`, rol: { "Direcció": "Directing", "Ajudant de direcció": "Assistant director", "Script": "Script supervisor", "Docència": "Teaching" } }
  };
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const cts = n => Math.round(n * 100);
  const num = v => { let s = String(v ?? "").replace(/[\s€%]/g, ""); if (!s) return NaN; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return Number(s) };
  const sep = (n, L) => { const [e, c] = Math.abs(n).toFixed(2).split("."), en = L === "en"; return e.replace(/\B(?=(\d{3})+(?!\d))/g, en ? "," : ".") + (en ? "." : ",") + c };
  const eurF = (n, L) => (n < 0 ? "−" : "") + (L === "en" ? "€" + sep(n, L) : sep(n, L) + " €"); // factura: sempre amb cèntims
  const eur = n => { const s = eurF(n, "ca"); return s.replace(",00 €", " €") }; // pantalla
  const pctS = (p, L) => { const v = String(Math.round(p * 100) / 100).replace(".", L === "en" ? "." : ","); return L === "en" ? v + "%" : v + " %" };
  const qS = (q, L) => String(Math.round(q * 100) / 100).replace(".", L === "en" ? "." : ",");
  const dataL = (s, L) => s ? new Date(s + "T12:00").toLocaleDateString(T[L].loc, { day: "numeric", month: "long", year: "numeric" }) : "";
  const vNum = v => v === "" || v == null ? "" : String(v).replace(".", ",");

  let obert = null, nou = false, torna = null, obrint = false, D = null, CFG = {}, TARS = [];
  async function obre(id, esNou) {
    if (!obert || obert !== id) { let s = "feines", p = "", pt = ""; try { s = localStorage.getItem("hub-sec") || "feines"; p = localStorage.getItem("hub-proj") || ""; pt = localStorage.getItem("hub-pt") || "" } catch (e) {} if (s !== "factura") torna = { s, p, pt } }
    obert = id; nou = !!esNou; obrint = true; hubShow("factura");
  }
  window.FAC = { obre };
  async function surt() {
    const d = D, t = torna; obert = null; D = null; torna = null;
    if (d && nou && !String(d.titulo || "").trim() && !d.productora && !(d.fac && (d.fac.acord || d.fac.pct)) && !d.client) await H.del(d).catch(() => {}); // feina nova que s'ha deixat buida
    nou = false;
    if (t && t.p && window.HUB) return HUB.obreProjecte(t.p, t.pt || "resum");
    hubShow(t && t.s && t.s !== "factura" ? t.s : "feines");
  }

  // ---------- càlculs ----------
  const impostos = d => { const pc = (v, def) => v === "" || v == null ? def : +v; return { iva: pc(d.iva, CFG.iva === "" || CFG.iva == null ? 0 : +CFG.iva), irpf: pc(d.irpf, CFG.irpf === "" || CFG.irpf == null ? 15 : +CFG.irpf) } };
  const tarDe = id => TARS.find(t => t.id === id);
  function linDef(d) { // la primera vegada: a partir del que ja tenia la feina, o la tarifa del rol
    const t = tarDe(TAR.PER_ROL[d.rol]);
    if (+d.jornades && +d.tarifa) return [{ id: "l1", t: t && t.u === "jornada" ? t.id : "", c: t && t.u === "jornada" ? "" : [d.rol, "jornada"].filter(Boolean).join(" · "), q: +d.jornades, u: "jornada", p: +d.tarifa }];
    if (+d.total) return [{ id: "l1", t: "", c: d.rol || "", q: 1, u: "projecte", p: +d.total }];
    return [{ id: "l1", t: t ? t.id : "", c: t ? "" : d.rol || "", q: 1, u: t ? t.u : "jornada", p: t && +t.p ? +t.p : "" }];
  }
  const fac = d => { if (!d.fac) d.fac = { l: linDef(d), acord: "", mode: "base", pct: "", lang: (() => { try { return localStorage.getItem("fac-lang") || "ca" } catch (e) { return "ca" } })(), nota: true }; if (!d.fac.l) d.fac.l = []; return d.fac };
  const nomLin = (l, L) => String(l.c || "").trim() || (tarDe(l.t) ? TAR.nomDe(tarDe(l.t), L) : "");
  // base a partir de l'import acordat: la que, arrodonida a cèntims, dona exactament aquell import
  function baseDe(A, mode, k) {
    if (mode === "base") return r2(A);
    const f = mode === "net" ? B => r2(B - r2(B * k.irpf / 100)) : B => r2(B + r2(B * k.iva / 100));
    const den = mode === "net" ? 1 - k.irpf / 100 : 1 + k.iva / 100; if (den <= 0) return r2(A);
    const b0 = Math.round(A / den * 100);
    let mi = null; // si cap base no dona l'import exacte (passa amb l'IVA: cada cèntim de base en suma més d'un), la que s'hi acosta més sense passar-se
    for (const dlt of [0, -1, 1, -2, 2, -3, 3]) { const B = (b0 + dlt) / 100, x = cts(f(B)) - cts(A); if (!x) return B; const sc = Math.abs(x) * 2 + (x > 0 ? 1 : 0); if (!mi || sc < mi.sc) mi = { B, sc } }
    return mi.B;
  }
  function calc(d) {
    const F = fac(d), k = impostos(d);
    const ls = F.l.map(l => ({ ...l, imp: r2((+l.q || 0) * (+l.p || 0)) }));
    const S = r2(ls.reduce((a, l) => a + l.imp, 0));
    let B = S, err = "";
    const A = num(F.acord), P = num(F.pct);
    if (A > 0) B = baseDe(A, F.mode || "base", k);
    else if (P > 0 && S > 0) B = r2(S * (1 - Math.min(P, 100) / 100));
    let desc = 0, pct = 0;
    if (S > 0 && cts(B) < cts(S)) { desc = r2(S - B); pct = desc / S * 100 }
    if (S > 0 && cts(B) > cts(S)) err = `L'import acordat dona una base de ${eur(B)}, més alta que la teva tarifa (${eur(S)}). Puja el preu o la quantitat de les línies, o treu l'import acordat.`;
    const qi = r2(B * k.iva / 100), qr = r2(B * k.irpf / 100), cli = r2(B + qi), net = r2(B - qr);
    const prop = A > 0 && F.mode !== "base" && cts(F.mode === "net" ? net : cli) !== cts(A) ? F.mode === "net" ? net : cli : null; // import que no es pot fer exacte
    return { ls, S, B, desc, pct, k, qi, qr, cli, net, trans: r2(B + qi - qr), err, prop, A };
  }
  const numProv = () => (String(CFG.prefix || "").trim() || H.today().slice(0, 4) + "-") + String(+CFG.seguent || 1).padStart(3, "0");

  // ---------- la factura (vista prèvia i PDF: el mateix HTML) ----------
  function htmlFac(d, c) {
    const F = fac(d), L = T[F.lang] ? F.lang : "ca", t = T[L], nl = s => E(s || "").replace(/\n/g, "<br>");
    const td = "padding:7px 0;border-bottom:1px solid #ddd;vertical-align:top", tr = "text-align:right;white-space:nowrap;padding-left:12px";
    const rolL = r => t.rol[r] || r || "";
    const files = c.S > 0 ? c.ls.filter(l => l.imp || nomLin(l, L)).map(l => `<tr><td style="${td}">${E(nomLin(l, L))}</td><td style="${td};${tr}">${+l.q ? qS(+l.q, L) + " " + TAR.unitat(l.u, +l.q, L) : ""}</td><td style="${td};${tr}">${+l.p ? eurF(+l.p, L) : ""}</td><td style="${td};${tr}">${eurF(l.imp, L)}</td></tr>`).join("")
      : `<tr><td style="${td}">${E([rolL(d.rol), d.titulo].filter(Boolean).join(" · "))}</td><td style="${td}"></td><td style="${td}"></td><td style="${td};${tr}">${eurF(c.B, L)}</td></tr>`;
    const dates = d.ini ? dataL(d.ini, L) + (d.fin && d.fin !== d.ini ? " – " + dataL(d.fin, L) : "") : "";
    const cl = String(d.client || "").trim() || d.productora || "";
    return `<div style="font-family:Helvetica,Arial,sans-serif;color:#000;font-size:10.5pt;line-height:1.4;padding:10mm 6mm">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px"><div><div style="font-size:22pt;font-weight:700;letter-spacing:-.3px">${t.fac}</div><div style="margin-top:4px">${t.num} ${E(d.factura || numProv())}<br>${t.data}: ${E(dataL(d.facturat || H.today(), L))}</div></div>
      <div style="text-align:right">${E(CFG.nom || "")}${CFG.nif ? "<br>NIF " + E(CFG.nif) : ""}${CFG.adreca ? "<br>" + nl(CFG.adreca) : ""}${CFG.email ? "<br>" + E(CFG.email) : ""}${CFG.tel ? "<br>" + E(CFG.tel) : ""}</div></div>
      <div style="margin-top:12mm"><div style="font-size:8.5pt;color:#666;text-transform:uppercase;letter-spacing:.5px">${t.client}</div><div>${nl(cl)}</div></div>
      ${d.titulo || dates ? `<div style="margin-top:7mm"><div style="font-size:8.5pt;color:#666;text-transform:uppercase;letter-spacing:.5px">${t.proj}</div><div>${E(d.titulo || "")}${d.titulo && dates ? " · " : ""}${E(dates)}</div></div>` : ""}
      <table style="width:100%;border-collapse:collapse;margin-top:9mm"><tr><th style="text-align:left;${td};font-weight:600">${t.conc}</th><th style="${td};${tr};font-weight:600">${c.S > 0 ? t.q : ""}</th><th style="${td};${tr};font-weight:600">${c.S > 0 ? t.preu : ""}</th><th style="${td};${tr};font-weight:600">${t.imp}</th></tr>${files}
      ${c.desc ? `<tr><td style="${td}" colspan="3">${t.sub}</td><td style="${td};${tr}">${eurF(c.S, L)}</td></tr><tr><td style="${td}" colspan="3">${t.desc} ${pctS(c.pct, L)}</td><td style="${td};${tr}">−${eurF(c.desc, L)}</td></tr>` : ""}</table>
      <table style="width:58%;margin-left:42%;border-collapse:collapse;margin-top:6mm">
        <tr><td style="padding:4px 0">${t.base}</td><td style="text-align:right">${eurF(c.B, L)}</td></tr>
        ${c.k.iva ? `<tr><td style="padding:4px 0">${t.iva} ${pctS(c.k.iva, L)}</td><td style="text-align:right">${eurF(c.qi, L)}</td></tr>` : ""}
        ${c.k.irpf ? `<tr><td style="padding:4px 0">${t.irpf} ${pctS(c.k.irpf, L)}</td><td style="text-align:right">−${eurF(c.qr, L)}</td></tr>` : ""}
        <tr><td style="padding:8px 0;border-top:2px solid #000;font-weight:700">${t.tot}</td><td style="text-align:right;border-top:2px solid #000;font-weight:700">${eurF(c.trans, L)}</td></tr></table>
      ${c.desc && F.nota !== false ? `<div style="margin-top:10mm;font-size:9.5pt;color:#444">${t.nota(eurF(c.S, L), pctS(c.pct, L), "−" + eurF(c.desc, L))}</div>` : ""}
      ${CFG.iban ? `<div style="margin-top:${c.desc && F.nota !== false ? 5 : 12}mm">${t.iban} <b>${E(CFG.iban)}</b></div>` : ""}</div>`;
  }

  // ---------- pàgina ----------
  const pill = (k, v, on, txt, sub) => `<button class="t ${on ? "on" : ""}" data-k="${k}" data-v="${E(v)}">${E(txt)}${sub ? `<small>${E(sub)}</small>` : ""}</button>`;
  const linHTML = (l, L) => `<div class="fcln" data-id="${E(l.id)}">
    <div class="fcl1"><select data-l="t"><option value="">Un altre concepte (escriu-lo a sota)</option>${TARS.map(t => `<option value="${E(t.id)}" ${l.t === t.id ? "selected" : ""}>${E(t.nom || "Sense nom")}${+t.p ? " · " + eur(+t.p) : ""}</option>`).join("")}</select><button class="trx" data-k="treu" title="Treure la línia">×</button></div>
    <input data-l="c" value="${E(l.c || "")}" placeholder="${E(nomLin({ t: l.t }, "ca") || "Concepte")}">
    <div class="fcl3"><input data-l="q" inputmode="decimal" value="${vNum(l.q)}" placeholder="1"><select data-l="u">${Object.keys(TAR.UN).map(u => `<option value="${u}" ${l.u === u ? "selected" : ""}>${TAR.UN[u].ca[1]}</option>`).join("")}</select><span>×</span><input data-l="p" inputmode="decimal" value="${vNum(l.p)}" placeholder="Preu €"><b class="fclt"></b></div></div>`;
  async function pinta() {
    const ds = await H.col("feina"); D = ds.find(x => x.id === obert);
    if (!D) { obert = null; return hubShow("feines") }
    const [aj, ps, LL] = await Promise.all([H.col("ajust"), H.col("proyecto"), H.llistes()]);
    CFG = aj.find(x => x.id === "ajust:factura") || {}; TARS = await TAR.llista();
    const d = D, F = fac(d), rols = (LL && LL.feina_rol) || ROLS;
    document.getElementById("stitle").textContent = d.titulo || "Feina nova"; document.getElementById("sdesc").textContent = "Feina i factura";
    el.innerHTML = `<div class="bar" style="margin:0 0 16px"><button class="b2" data-k="torna">← Tornar</button><span style="flex:1"></span><button class="b2" data-k="mes">Contactes i més dades</button><button class="b" data-k="pdf">Descarregar la factura (PDF)</button></div>
    ${!CFG.nom || !CFG.nif ? `<div class="dkav"><span>Encara no hi ha les teves dades fiscals (nom i NIF): la factura sortirà sense.</span><button class="b2" data-k="cfg">Posar-les</button></div>` : ""}
    <div class="dkap fcap"><div class="dkfm">
      <div class="dkcat"><div class="dkct">La feina</div>
        <input class="big" data-f="titulo" value="${E(d.titulo || "")}" placeholder="Projecte (p. ex. videoclip de …)">
        <label>Rol</label><div class="seg" style="margin:4px 0">${rols.map(r => pill("rol", r, d.rol === r, r)).join("")}</div>
        <label>Estat</label><div class="seg" style="margin:4px 0">${EST.map(s => pill("est", s, d.estado === s, s)).join("")}</div>
        <label>Productora o client</label><input data-f="productora" value="${E(d.productora || "")}">
        <div class="fc2"><div><label>Inici</label><input type="date" data-f="ini" value="${E(d.ini || "")}"></div><div><label>Fi</label><input type="date" data-f="fin" value="${E(d.fin || "")}"></div></div>
        <label>Projecte del hub</label><select data-f="proyecto"><option value="">Cap</option>${ps.slice().sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "")).map(p => `<option value="${E(p.id)}" ${d.proyecto === p.id ? "selected" : ""}>${E(p.titulo || "Sense títol")}</option>`).join("")}</select>
      </div>
      <div class="dkcat"><div class="dkct">Què factures</div>
        <p class="em" style="margin:6px 0 4px">Tria el servei de «Les meves tarifes»: hi va el teu preu real. Si cobres menys, posa-ho a sota i sortirà com a descompte.</p>
        <div id="fcls">${F.l.map(l => linHTML(l)).join("")}</div>
        <div class="bar" style="margin-top:10px"><button class="b2" data-k="lin">+ Línia</button><span style="flex:1"></span><span class="fcsub" id="fcsub"></span></div>
      </div>
      <div class="dkcat"><div class="dkct">El que heu acordat</div>
        <p class="em" style="margin:6px 0 4px">Deixa-ho buit si cobres la tarifa sencera. Si no, digues quant i de quin tipus és la xifra, i es calculen la base, l'IVA i l'IRPF.</p>
        <div class="fcac"><input data-fac="acord" inputmode="decimal" value="${vNum(F.acord)}" placeholder="Import (€)"><span>o un descompte del</span><input data-fac="pct" inputmode="decimal" value="${vNum(F.pct)}" placeholder="%" style="width:80px"><span>%</span></div>
        <div class="seg fcmd" style="margin:8px 0 2px">${MODES.map(m => pill("mode", m[0], (F.mode || "base") === m[0], m[1], m[2])).join("")}</div>
        <div id="fcres"></div>
        <div class="fc2"><div><label>IVA (%)</label><input data-imp="iva" inputmode="decimal" value="${vNum(d.iva)}" placeholder="El de sempre: ${impostos({}).iva}"></div><div><label>IRPF (%)</label><input data-imp="irpf" inputmode="decimal" value="${vNum(d.irpf)}" placeholder="El de sempre: ${impostos({}).irpf}"></div></div>
      </div>
      <div class="dkcat"><div class="dkct">La factura</div>
        <div class="fc2"><div><label>Número</label><input data-f="factura" value="${E(d.factura || "")}" placeholder="${E(numProv())} (es posa en descarregar-la)"></div><div><label>Data</label><input type="date" data-f="facturat" value="${E(d.facturat || "")}"></div></div>
        <label>Dades del client (raó social, NIF, adreça)</label><textarea data-f="client" rows="3" placeholder="${E(d.productora || "")}">${E(d.client || "")}</textarea>
        <label>Idioma</label><div class="seg" style="margin:4px 0">${[["ca", "Català"], ["es", "Castellà"], ["en", "Anglès"]].map(x => pill("lang", x[0], F.lang === x[0], x[1])).join("")}</div>
        <label class="fcck"><input type="checkbox" data-fac="nota" ${F.nota !== false ? "checked" : ""}> Si hi ha descompte, explicar al peu la tarifa habitual i el descompte</label>
      </div>
      <button class="del" data-k="del">Eliminar la feina</button>
    </div>
    <div class="dkviu fcviu"><div class="dkvh"><span>Així sortirà</span><b id="fcvt"></b></div><div class="fcpap"><div class="fcz" id="fcz"></div></div></div></div>`;
    actualitza();
    zoom();
  }
  // refà només les xifres i la vista prèvia (no es perd el focus mentre s'escriu)
  function actualitza() {
    const d = D; if (!d) return; const c = calc(d), F = fac(d);
    el.querySelectorAll(".fcln").forEach(r => { const l = c.ls.find(x => x.id === r.dataset.id); const b = r.querySelector(".fclt"); if (b) b.textContent = l && l.imp ? "= " + eur(l.imp) : "" });
    const s = el.querySelector("#fcsub"); if (s) s.innerHTML = c.S ? `Tarifa: <b>${eur(c.S)}</b>` : "";
    const res = el.querySelector("#fcres");
    if (res) res.innerHTML = c.err ? `<div class="fcerr">${E(c.err)}</div>` : (c.prop != null ? `<div class="fcerr">Amb aquest IVA no hi ha cap base que doni exactament ${eur(c.A)}: el més a prop és ${eur(c.prop)}.</div>` : "") + `<div class="fcrs">
      ${c.desc ? `<div><span>Tarifa</span><span>${eur(c.S)}</span></div><div class="fcdsc"><span>Descompte ${pctS(c.pct, "ca")}</span><span>−${eur(c.desc)}</span></div>` : ""}
      <div><span>Base</span><span>${eur(c.B)}</span></div>
      <div><span>IVA ${pctS(c.k.iva, "ca")}</span><span>${c.qi ? "+" + eur(c.qi) : "0 €"}</span></div>
      <div><span>IRPF ${pctS(c.k.irpf, "ca")}</span><span>${c.qr ? "−" + eur(c.qr) : "0 €"}</span></div>
      <hr><div class="${F.mode === "cli" ? "on" : ""}"><span>Paga el client <small>base + IVA (l'IRPF l'ingressa ell a Hisenda per tu)</small></span><b>${eur(c.cli)}</b></div>
      <div><span>Rebràs al compte <small>el total de la factura</small></span><b>${eur(c.trans)}</b></div>
      <div class="${F.mode === "net" ? "on" : ""}"><span>Et queda net <small>base − IRPF${c.qi ? "; l'IVA és d'Hisenda" : ""}</small></span><b>${eur(c.net)}</b></div></div>`;
    const z = el.querySelector("#fcz"); if (z) z.innerHTML = htmlFac(d, c);
    const vt = el.querySelector("#fcvt"); if (vt) vt.textContent = c.err ? "" : eur(c.trans);
  }
  function zoom() { const v = el.querySelector(".fcpap"), z = el.querySelector("#fcz"); if (!v || !z) return; const w = v.clientWidth; if (w) z.style.zoom = Math.min(1, w / 794) }
  new ResizeObserver(zoom).observe(el);

  const desa = () => { const d = D; if (!d) return; const c = calc(d); if (!c.err && c.B > 0) d.total = c.B;
    const jor = fac(d).l.filter(l => l.u === "jornada").reduce((a, l) => a + (+l.q || 0), 0); if (jor > 0) d.jornades = jor; // per a les jornades de l'any (Diners)
    H.put(d); actualitza() };
  el.addEventListener("input", e => {
    const t = e.target, d = D; if (!d) return; const F = fac(d);
    if (t.dataset.f) { d[t.dataset.f] = t.value; if (t.dataset.f === "titulo") document.getElementById("stitle").textContent = t.value || "Feina nova"; if (t.dataset.f === "productora") { const a = el.querySelector('[data-f="client"]'); if (a) a.placeholder = t.value } }
    else if (t.dataset.imp) { const n = num(t.value); d[t.dataset.imp] = isNaN(n) ? "" : n }
    else if (t.dataset.fac === "nota") F.nota = t.checked;
    else if (t.dataset.fac) { // import acordat i descompte: un o l'altre
      const n = num(t.value); F[t.dataset.fac] = isNaN(n) || n <= 0 ? "" : n;
      const o = t.dataset.fac === "acord" ? "pct" : "acord"; if (F[t.dataset.fac] !== "" && F[o] !== "") { F[o] = ""; const x = el.querySelector(`[data-fac="${o}"]`); if (x) x.value = "" }
    }
    else if (t.dataset.l) {
      const r = t.closest(".fcln"), l = F.l.find(x => x.id === r.dataset.id); if (!l) return;
      if (t.dataset.l === "q" || t.dataset.l === "p") { const n = num(t.value); l[t.dataset.l] = isNaN(n) ? "" : n }
      else l[t.dataset.l] = t.value;
      if (t.dataset.l === "t") { const tf = tarDe(t.value); if (tf) { l.c = ""; l.u = tf.u; l.p = +tf.p || ""; r.querySelector('[data-l="c"]').value = ""; r.querySelector('[data-l="p"]').value = vNum(l.p); const us = r.querySelector('[data-l="u"]'); us.value = l.u; } r.querySelector('[data-l="c"]').placeholder = nomLin({ t: l.t }, "ca") || "Concepte" }
    } else return;
    desa();
  });
  el.addEventListener("change", e => { if (e.target.type === "checkbox") e.target.dispatchEvent(new Event("input", { bubbles: true })) }); // per si el navegador no envia «input» a les caselles
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"), d = D; if (!b || !d) return; const k = b.dataset.k, F = fac(d);
    if (k === "torna") return surt();
    if (k === "cfg") return hubShow("ajustos");
    if (["rol", "est", "mode", "lang"].includes(k)) {
      const v = b.dataset.v;
      if (k === "rol") d.rol = v; if (k === "est") { d.estado = v; if (v === "Cobrat" && !d.cobrament) d.cobrament = H.today() }
      if (k === "mode") F.mode = v; if (k === "lang") { F.lang = v; try { localStorage.setItem("fac-lang", v) } catch (er) {} }
      b.parentElement.querySelectorAll(".t").forEach(x => x.classList.toggle("on", x === b)); return desa();
    }
    if (k === "lin") { const t = tarDe(TAR.PER_ROL[d.rol]); F.l.push({ id: "l" + Date.now().toString(36), t: t ? t.id : "", c: "", q: 1, u: t ? t.u : "jornada", p: t && +t.p ? +t.p : "" }); el.querySelector("#fcls").insertAdjacentHTML("beforeend", linHTML(F.l.at(-1))); return desa() }
    if (k === "treu") { const r = b.closest(".fcln"); F.l = F.l.filter(x => x.id !== r.dataset.id); r.remove(); return desa() }
    if (k === "mes") { const c = window.FEINES_CAMPS; if (!c) return; return H.editar(c, d, { alCerrar: () => { if (obert === d.id) pinta() } }) }
    if (k === "del") { if (!await H.confirma("Eliminar aquesta feina i la seva factura? No es pot desfer.", { ok: "Eliminar", perill: true })) return; const x = d; nou = false; D = null; await H.del(x); obert = null; return surt() }
    if (k === "pdf") return pdf();
  });
  async function pdf() {
    const d = D, c = calc(d);
    if (c.err) return H.avisa(c.err);
    if (!c.B) return H.toast("Posa què factures (una línia amb preu) o l'import acordat");
    if (!String(d.client || d.productora || "").trim()) return H.toast("Posa les dades del client (o la productora)");
    if (!d.factura) { const aj = await H.col("ajust"), cfg = aj.find(x => x.id === "ajust:factura") || { id: "ajust:factura" }; d.factura = numProv(); cfg.seguent = (+cfg.seguent || 1) + 1; await H.put(cfg, 1); CFG = cfg; const i = el.querySelector('[data-f="factura"]'); if (i) i.value = d.factura }
    if (!d.facturat) { d.facturat = H.today(); const i = el.querySelector('[data-f="facturat"]'); if (i) i.value = d.facturat }
    if (["Pressupostat", "Confirmat", "Fet"].includes(d.estado)) { d.estado = "Facturat"; el.querySelectorAll('[data-k="est"]').forEach(x => x.classList.toggle("on", x.dataset.v === "Facturat")) }
    d.total = c.B; nou = false;
    await H.put(d, 1); actualitza();
    R.pdf(htmlFac(d, calc(d)), false);
  }

  addEventListener("hub-sec", e => {
    if (e.detail === "factura") { obrint = false; if (!obert) return hubShow("feines"); return pinta() }
    if (obert && !obrint) { const d = D; obert = null; D = null; torna = null; if (d && nou && !String(d.titulo || "").trim() && !d.productora && !d.client) H.del(d).catch(() => {}); nou = false }
  });

  const st = document.createElement("style");
  st.textContent = `.fcap .dkct{margin-bottom:2px!important}.fc2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .fcln{border-bottom:1px solid var(--bd);padding:10px 0}.fcln:last-child{border-bottom:0}.fcl1{display:flex;gap:8px;align-items:center}.fcl1 select{flex:1;margin:0}.fcln>input{margin:6px 0}
  .fcl3{display:grid;grid-template-columns:70px 110px auto minmax(0,1fr) auto;gap:8px;align-items:center}.fcl3 input,.fcl3 select{margin:0}.fcl3>span{color:var(--mut)}.fclt{white-space:nowrap;font-weight:600;min-width:70px;text-align:right}
  .fcsub{font-size:14px;color:var(--mut)}.fcsub b{color:var(--ink)}
  .fcac{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.fcac input{margin:0;width:150px}.fcac span{color:var(--mut);font-size:14px}
  .fcmd .t{display:inline-flex;flex-direction:column;align-items:flex-start;line-height:1.2;padding:7px 14px;border-radius:14px}.fcmd .t small{font-size:11px;opacity:.75;color:inherit}
  .fcrs{background:var(--soft);border-radius:12px;padding:10px 14px;margin:12px 0 4px;font-size:14px}.fcrs>div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}.fcrs>div span:last-child,.fcrs b{white-space:nowrap}.fcrs small{display:block;font-size:11px}.fcrs hr{border:0;border-top:1px solid var(--bd);margin:6px 0}.fcrs .on b{color:var(--tint,var(--ink))}.fcdsc{color:#c2410c}
  .fcerr{background:#fff5e0;color:#5c4200;border-radius:12px;padding:10px 14px;margin:12px 0 4px;font-size:14px}html[data-tema="fosc"] .fcerr{background:#3a2e12;color:#f5d98c}
  .fcck{display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink);margin-top:14px}.fcck input{width:auto;margin:0}
  .fcpap{background:#fff;border-radius:8px;box-shadow:0 1px 8px rgba(0,0,0,.08);overflow:hidden}.fcz{width:794px;color:#000}
  @media(max-width:640px){.fc2{grid-template-columns:1fr 1fr}.fcl3{grid-template-columns:60px minmax(0,1fr) auto minmax(0,1fr)}.fcl3 .fclt{grid-column:1/-1;text-align:right}.fcac input{width:120px}}`;
  document.head.appendChild(st);
})();
