// Feina i factura (Diners): pàgina al mig, no una fitxa lateral. A l'esquerra la feina, les línies (amb el preu de «Les meves tarifes»),
// els impostos i les dades de la factura; a la dreta la factura tal com sortirà en PDF, en directe.
// Cada línia: la tarifa (el teu preu real, `p`) i el que els cobres per unitat (`cobr`); el descompte de cada línia surt sol de la diferència.
// El que els cobres pot ser base, el que et queda net (base − IRPF) o el que paga el client (base + IVA) (`mode`); la base es calcula sola.
// Si la base queda per sota de la tarifa, la diferència surt a la factura com a descompte (amb el %), i al peu una nota amb la tarifa habitual.
// Dades a la feina: `fac` {l:[{id, t (id de la tarifa), c (concepte escrit a mà), q, u, p (tarifa per unitat), cobr (el que els cobres per unitat; buit = la tarifa)}], mode: net|rep|cli|base, lang, nota}; cobrT = «Els cobro» és el total de la línia; `total` = base de la factura.
(() => {
  const { E } = H, el = document.getElementById("s-factura");
  const EST = ["Pressupostat", "Confirmat", "Fet", "Facturat", "Cobrat"];
  const ROLS = ["Ajudant de direcció", "Script", "Direcció", "Docència"];
  const MODES = [["net", "El que em queda", "base − IRPF (l'IVA és d'Hisenda)"], ["cli", "El que paga el client", "el que m'arriba: base + IVA − IRPF"], ["base", "Base", "abans d'IVA i IRPF"]];
  // de la base a l'import de cada mode, i el factor aproximat per tornar enrere
  const MOD_CURT = { base: "(en base)", net: "(el que em queda)", cli: "(el que paga el client)" };
  const DEL = { net: (B, k) => r2(B - r2(B * k.irpf / 100)), cli: (B, k) => r2(B + r2(B * k.iva / 100) - r2(B * k.irpf / 100)) }; // el client paga el total de la factura (l'IVA i l'IRPF els gestiona Pablo)
  const FAC_ = { net: k => 1 - k.irpf / 100, cli: k => 1 + k.iva / 100 - k.irpf / 100 };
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
    if (obert && obert !== id && D && nou && buida(D)) H.del(D).catch(() => {}); // se n'obre una altra: la nova que s'havia deixat buida fora
    obert = id; nou = !!esNou; obrint = true; hubShow("factura");
  }
  window.FAC = { obre, feeAFeina };
  const buida = d => !String(d.titulo || "").trim() && !d.productora && !d.client && !d.ini && !d.fin && !d.proyecto && !d.notas && !(d.contactes || []).length && !(d.fac && (d.fac.l || []).some(l => num(l.cobr) > 0));
  async function surt() {
    const d = D, t = torna; obert = null; D = null; torna = null;
    if (d && nou && buida(d)) await H.del(d).catch(() => {}); // feina nova que s'ha deixat buida
    nou = false;
    if (t && t.p && window.HUB) return HUB.obreProjecte(t.p, t.pt || "resum");
    hubShow(t && t.s && t.s !== "factura" ? t.s : "feines");
  }

  // ---------- càlculs ----------
  const impostos = d => { if (d.fac && d.fac.imp === false) return { iva: 0, irpf: 0 }; // sense IVA ni IRPF (opcional, 11 des.)
    const pc = (v, def) => v === "" || v == null ? def : +v; const k = { iva: pc(d.iva, CFG.iva === "" || CFG.iva == null ? 0 : +CFG.iva), irpf: pc(d.irpf, CFG.irpf === "" || CFG.irpf == null ? 15 : +CFG.irpf) };
    return { iva: Math.max(0, Math.min(100, k.iva || 0)), irpf: Math.max(0, Math.min(99, k.irpf || 0)) } }; // IVA 0–100 %, IRPF 0–99 %
  const tarDe = id => TARS.find(t => t.id === id);
  function linDef(d) { // la primera vegada: a partir del que ja tenia la feina, o la tarifa del rol
    const t = tarDe(TAR.PER_ROL[d.rol]);
    if (+d.jornades && +d.tarifa && (!+d.total || cts(+d.jornades * +d.tarifa) === cts(+d.total))) return [{ id: "l1", t: t && t.u === "jornada" ? t.id : "", c: t && t.u === "jornada" ? "" : [d.rol, "jornada"].filter(Boolean).join(" · "), q: +d.jornades, u: "jornada", p: +d.tarifa }];
    if (+d.total) return [{ id: "l1", t: "", c: d.rol || "", q: 1, u: "projecte", p: +d.total }];
    return [{ id: "l1", t: t ? t.id : "", c: t ? "" : d.rol || "", q: 1, u: t ? t.u : "jornada", p: t && +t.p ? +t.p : "" }];
  }
  const fac = d => { if (!d.fac) d.fac = { l: linDef(d), mode: (() => { try { return localStorage.getItem("fac-mode") || "base" } catch (e) { return "base" } })(), lang: (() => { try { return localStorage.getItem("fac-lang") || "ca" } catch (e) { return "ca" } })(), nota: true }; if (!d.fac.l) d.fac.l = [];
    const F = d.fac; if (F.mode === "rep") F.mode = "cli"; // «El que rebo al compte» ara és «El que paga el client»
    if (F.imp === undefined) F.imp = !!d.factura; // IVA i IRPF opcionals: per defecte no (les ja emeses es queden com eren)
    if (F.acord !== undefined || F.pct !== undefined) { const a = num(F.acord), pc = num(F.pct), l0 = F.l[0]; // primera versió: import acordat global
      if (l0 && !F.l.some(l => num(l.cobr) > 0)) {
        if (a > 0) { const ls = F.l.filter(l => (+l.q || 1) * (+l.p || 0) > 0), tot = ls.reduce((x, l) => x + (+l.q || 1) * +l.p, 0); // l'import global, repartit entre les línies segons la tarifa
          if (ls.length) { let rr = a; ls.forEach((l, i) => { const v = i === ls.length - 1 ? r2(rr) : r2(a * (+l.q || 1) * +l.p / tot); rr -= v; l.cobr = v; l.cobrT = "t" }) } else { l0.cobr = a; l0.cobrT = "t" } }
        else if (pc > 0) { F.l.forEach(l => { if (+l.p) l.cobr = r2(+l.p * (1 - Math.min(pc, 100) / 100)) }); F.mode = "base" } }
      if (!F.mode) F.mode = "base"; delete F.acord; delete F.pct }
    return F };
  const nomLin = (l, L) => String(l.c || "").trim() || (tarDe(l.t) ? TAR.nomDe(tarDe(l.t), L) : "");
  // base a partir del que s'escriu a «Els cobro»: la que, arrodonida a cèntims, dona exactament aquell import
  function baseDe(A, mode, k) {
    if (mode === "base") return r2(A);
    if (!DEL[mode]) return r2(A);
    const f = B => DEL[mode](B, k), den = FAC_[mode](k); if (den <= 0) return r2(A);
    const b0 = Math.round(A / den * 100);
    let mi = null; // si cap base no dona l'import exacte (passa amb l'IVA: cada cèntim de base en suma més d'un), la que s'hi acosta més sense passar-se
    for (const dlt of [0, -1, 1, -2, 2, -3, 3]) { const B = (b0 + dlt) / 100, x = cts(f(B)) - cts(A); if (!x) return B; const sc = x > 0 ? 1000 + x : -x; if (!mi || sc < mi.sc) mi = { B, sc } }
    return mi.B;
  }
  function calc(d) {
    const F = fac(d), k = impostos(d), mode = F.imp ? F.mode || "base" : "base";
    const ls = F.l.map(l => { const q = l.q === "" || l.q == null ? 1 : +l.q || 0, p = +l.p || 0, cu = num(l.cobr) > 0 ? num(l.cobr) : p; return { ...l, q, p, tar: r2(q * p), A: num(l.cobr) > 0 && l.cobrT ? r2(num(l.cobr)) : r2(q * cu), cobra: num(l.cobr) > 0 } });
    // només el que escrius a «Els cobro» és en el mode triat; una línia sense res = cobres la tarifa (base)
    const conv = mode !== "base", cv = ls.filter(l => conv && l.cobra && l.A > 0);
    const A = r2(cv.reduce((a, l) => a + l.A, 0)), Bc = A > 0 ? baseDe(A, mode, k) : 0;
    let resta = Bc;
    ls.forEach(l => { const j = cv.indexOf(l); l.base = j < 0 ? l.A : j === cv.length - 1 ? r2(resta) : r2(Bc * l.A / A); if (j >= 0 && j < cv.length - 1) resta -= l.base;
      l.desc = l.tar > 0 && cts(l.base) < cts(l.tar) ? r2(l.tar - l.base) : 0; l.pct = l.desc ? l.desc / l.tar * 100 : 0;
      l.imp = l.desc ? l.tar : l.base; // a la factura: la tarifa i, a sota, el descompte; si cobres la tarifa o més, el que cobres
      l.pu = l.desc || cts(l.base) === cts(l.tar) ? l.p : l.q && cts(r2(r2(l.base / l.q) * l.q)) === cts(l.base) ? r2(l.base / l.q) : 0 }); // sense preu unitari si no quadra al cèntim
    const B = r2(ls.reduce((a, l) => a + l.base, 0));
    const S = r2(ls.reduce((a, l) => a + l.imp, 0)), desc = r2(ls.reduce((a, l) => a + l.desc, 0)), pct = S > 0 ? desc / S * 100 : 0;
    const TR = r2(ls.reduce((a, l) => a + l.tar, 0)), sobre = ls.some(l => l.tar > 0 && cts(l.base) > cts(l.tar)); // tarifa real; alguna línia per sobre de la tarifa
    const qi = r2(B * k.iva / 100), qr = r2(B * k.irpf / 100), cli = r2(B + qi), net = r2(B - qr);
    const fet = A > 0 && DEL[mode] ? DEL[mode](Bc, k) : A, prop = A > 0 && cts(fet) !== cts(A) ? fet : null; // el que escrius no es pot fer exacte
    return { ls, S, TR, sobre, B, desc, pct, k, qi, qr, cli, net, trans: r2(B + qi - qr), err: "", prop, A };
  }
  const numProv = () => (String(CFG.prefix || "").trim() || H.today().slice(0, 4) + "-") + String(+CFG.seguent || 1).padStart(3, "0");

  // ---------- la factura (vista prèvia i PDF: el mateix HTML) ----------
  function htmlFac(d, c) {
    const F = fac(d), L = T[F.lang] ? F.lang : "ca", t = T[L], nl = s => E(s || "").replace(/\n/g, "<br>");
    const td = "padding:7px 0;border-bottom:1px solid #ddd;vertical-align:top", tr = "text-align:right;white-space:nowrap;padding-left:12px";
    const rolL = r => t.rol[r] || r || "";
    const sub = `padding:0 0 7px 14px;border-bottom:1px solid #ddd;color:#555;font-size:9.5pt`;
    const files = c.S > 0 ? c.ls.filter(l => l.imp || nomLin(l, L)).map(l => `<tr><td style="${td}${l.desc ? ";border-bottom:0" : ""}">${E(nomLin(l, L))}</td><td style="${td};${tr}${l.desc ? ";border-bottom:0" : ""}">${l.q ? qS(l.q, L) + " " + TAR.unitat(l.u, l.q, L) : ""}</td><td style="${td};${tr}${l.desc ? ";border-bottom:0" : ""}">${l.pu ? eurF(l.pu, L) : ""}</td><td style="${td};${tr}${l.desc ? ";border-bottom:0" : ""}">${eurF(l.imp, L)}</td></tr>`
      + (l.desc ? `<tr><td style="${sub}" colspan="3">${t.desc} ${pctS(l.pct, L)}</td><td style="${sub};${tr}">−${eurF(l.desc, L)}</td></tr>` : "")).join("")
      : `<tr><td style="${td}">${E([rolL(d.rol), d.titulo].filter(Boolean).join(" · "))}</td><td style="${td}"></td><td style="${td}"></td><td style="${td};${tr}">${eurF(c.B, L)}</td></tr>`;
    const dates = d.ini ? dataL(d.ini, L) + (d.fin && d.fin !== d.ini ? " – " + dataL(d.fin, L) : "") : "";
    const cl = String(d.client || "").trim() || d.productora || "";
    return `<div style="font-family:Helvetica,Arial,sans-serif;color:#000;font-size:10.5pt;line-height:1.4;padding:10mm 6mm">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px"><div><div style="font-size:22pt;font-weight:700;letter-spacing:-.3px">${t.fac}</div><div style="margin-top:4px">${t.num} ${E(d.factura || numProv())}<br>${t.data}: ${E(dataL(d.facturat || H.today(), L))}</div></div>
      <div style="text-align:right">${E(CFG.nom || "")}${CFG.nif ? "<br>NIF " + E(CFG.nif) : ""}${CFG.adreca ? "<br>" + nl(CFG.adreca) : ""}${CFG.email ? "<br>" + E(CFG.email) : ""}${CFG.tel ? "<br>" + E(CFG.tel) : ""}</div></div>
      <div style="margin-top:12mm"><div style="font-size:8.5pt;color:#666;text-transform:uppercase;letter-spacing:.5px">${t.client}</div><div>${nl(cl)}</div></div>
      ${d.titulo || dates ? `<div style="margin-top:7mm"><div style="font-size:8.5pt;color:#666;text-transform:uppercase;letter-spacing:.5px">${t.proj}</div><div>${E(d.titulo || "")}${d.titulo && dates ? " · " : ""}${E(dates)}</div></div>` : ""}
      <table style="width:100%;border-collapse:collapse;margin-top:9mm"><tr><th style="text-align:left;${td};font-weight:600">${t.conc}</th><th style="${td};${tr};font-weight:600">${c.S > 0 ? t.q : ""}</th><th style="${td};${tr};font-weight:600">${c.S > 0 ? t.preu : ""}</th><th style="${td};${tr};font-weight:600">${t.imp}</th></tr>${files}
</table>
      <table style="width:58%;margin-left:42%;border-collapse:collapse;margin-top:6mm">
        ${c.desc ? `<tr><td style="padding:4px 0">${t.sub}</td><td style="text-align:right">${eurF(c.S, L)}</td></tr><tr><td style="padding:4px 0">${t.desc} (${pctS(c.pct, L)})</td><td style="text-align:right">−${eurF(c.desc, L)}</td></tr>` : ""}
        ${c.k.iva || c.k.irpf ? `<tr><td style="padding:4px 0">${t.base}</td><td style="text-align:right">${eurF(c.B, L)}</td></tr>` : ""}
        ${c.k.iva ? `<tr><td style="padding:4px 0">${t.iva} ${pctS(c.k.iva, L)}</td><td style="text-align:right">${eurF(c.qi, L)}</td></tr>` : ""}
        ${c.k.irpf ? `<tr><td style="padding:4px 0">${t.irpf} ${pctS(c.k.irpf, L)}</td><td style="text-align:right">−${eurF(c.qr, L)}</td></tr>` : ""}
        <tr><td style="padding:8px 0;border-top:2px solid #000;font-weight:700">${t.tot}</td><td style="text-align:right;border-top:2px solid #000;font-weight:700">${eurF(c.trans, L)}</td></tr></table>
      ${c.desc && !c.sobre && F.nota !== false ? `<div style="margin-top:10mm;font-size:9.5pt;color:#444">${t.nota(eurF(c.S, L), pctS(c.pct, L), "−" + eurF(c.desc, L))}</div>` : ""}
      ${CFG.iban ? `<div style="margin-top:${c.desc && !c.sobre && F.nota !== false ? 5 : 12}mm">${t.iban} <b>${E(CFG.iban)}</b></div>` : ""}</div>`;
  }

  // ---------- pàgina ----------
  const pill = (k, v, on, txt, sub) => `<button class="t ${on ? "on" : ""}" data-k="${k}" data-v="${E(v)}">${E(txt)}${sub ? `<small>${E(sub)}</small>` : ""}</button>`;
  const linHTML = (l, L) => `<div class="fcln" data-id="${E(l.id)}">
    <div class="fcl1"><select data-l="t"><option value="">Un altre concepte (escriu-lo a sota)</option>${TARS.map(t => `<option value="${E(t.id)}" ${l.t === t.id ? "selected" : ""}>${E(t.nom || "Sense nom")}${+t.p ? " · " + eur(+t.p) : ""}</option>`).join("")}</select><button class="trx" data-k="treu" title="Treure la línia">×</button></div>
    <input data-l="c" value="${E(l.c || "")}" placeholder="${E(nomLin({ t: l.t }, "ca") || "Concepte")}">
    <div class="fcl3"><input data-l="q" inputmode="decimal" value="${vNum(l.q)}" placeholder="1"><select data-l="u">${Object.keys(TAR.UN).map(u => `<option value="${u}" ${l.u === u ? "selected" : ""}>${TAR.UN[u].ca[1]}</option>`).join("")}</select><span>× tarifa</span><input data-l="p" inputmode="decimal" value="${vNum(l.p)}" placeholder="€"><b class="fclt"></b></div>
    <div class="fcl4"><span>Els cobro <small class="fcmo">${D && D.fac && D.fac.imp ? E(MOD_CURT[D.fac.mode || "base"] || "") : ""}</small></span><input data-l="cobr" inputmode="decimal" value="${vNum(l.cobr)}" placeholder="${l.p ? "= tarifa" : "€"}"><select data-l="cobrT" class="fcu"><option value="" ${l.cobrT ? "" : "selected"}>per ${TAR.UN[l.u] ? TAR.UN[l.u].ca[0] : "unitat"}</option><option value="t" ${l.cobrT ? "selected" : ""}>en total</option></select><b class="fcl4r"></b></div></div>`;
  async function pinta() {
    const ds = await H.col("feina"); D = ds.find(x => x.id === obert);
    if (!D) return surt(); // s'ha eliminat (p. ex. des de «Contactes i més dades"): torna on s'era
    const [aj, ps, LL] = await Promise.all([H.col("ajust"), H.col("proyecto"), H.llistes()]);
    CFG = aj.find(x => x.id === "ajust:factura") || {}; TARS = await TAR.llista();
    const d = D, F = fac(d), rols = (LL && LL.feina_rol) || ROLS;
    document.getElementById("stitle").textContent = d.titulo || "Feina nova"; document.getElementById("sdesc").textContent = "Feina i factura";
    el.innerHTML = `<div class="bar fctop" style="margin:0 0 16px"><button class="b2" data-k="torna">← Tornar</button><span style="flex:1"></span><button class="b2" data-k="mes">Contactes i més dades</button><button class="b" data-k="pdf">Descarregar la factura (PDF)</button></div>
    ${!CFG.nom || !CFG.nif ? `<div class="dkav"><span>Encara no hi ha les teves dades fiscals (nom i NIF): la factura sortirà sense.</span><button class="b2" data-k="cfg">Posar-les</button></div>` : ""}
    ${d.deFee && !d.factura ? `<div class="dkav fcesb"><span>Esborrany fet a partir del fee del projecte. Si canvies el fee al projecte, s'actualitza aquí; el que facturis aquí, és el fee del projecte.</span>${d.proyecto && window.HUB ? `<button class="b2" data-k="proj">Obrir el projecte</button>` : ""}</div>` : ""}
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
        <p class="em" style="margin:6px 0 4px">Tria el servei de «Les meves tarifes» (el teu preu real) i, a «Els cobro», el que els cobres (per unitat o en total; què vol dir la xifra es tria a «Impostos»). El descompte surt sol a la factura. Si cobres la tarifa, deixa-ho buit.</p>
        <div id="fcls">${F.l.map(l => linHTML(l)).join("")}</div>
        <div class="bar" style="margin-top:10px"><button class="b2" data-k="lin">+ Línia</button><span style="flex:1"></span><span class="fcsub" id="fcsub"></span></div>
      </div>
      <div class="dkcat"><div class="dkct">${F.imp ? "Impostos" : "Total"}</div>
        <label class="fcck" style="margin-top:8px"><input type="checkbox" data-fac="imp" ${F.imp ? "checked" : ""}> Amb IVA i IRPF</label>
        ${F.imp ? `<p class="em" style="margin:10px 0 4px">El que poses a «Els cobro» és…</p>
        <div class="seg fcmd" style="margin:8px 0 2px">${MODES.map(m => pill("mode", m[0], (F.mode || "base") === m[0], m[1], m[2])).join("")}</div>` : ""}
        <div id="fcres"></div>
        ${F.imp ? `<div class="fc2"><div><label>IVA (%)</label><input data-imp="iva" inputmode="decimal" value="${vNum(d.iva)}" placeholder="El de sempre: ${impostos({}).iva}"></div><div><label>IRPF (%)</label><input data-imp="irpf" inputmode="decimal" value="${vNum(d.irpf)}" placeholder="El de sempre: ${impostos({}).irpf}"></div></div>` : ""}
      </div>
      <div class="dkcat"><div class="dkct">La factura</div>
        <div class="fc2"><div><label>Número</label><input data-f="factura" value="${E(d.factura || "")}" placeholder="${E(numProv())} (es posa en descarregar-la)"></div><div><label>Data</label><input type="date" data-f="facturat" value="${E(d.facturat || "")}"></div></div>
        <label>Dades del client (raó social, NIF, adreça)</label><textarea data-f="client" rows="3" placeholder="${E(d.productora || "")}">${E(d.client || "")}</textarea>
        <label>Idioma</label><div class="seg" style="margin:4px 0">${[["ca", "Català"], ["es", "Castellà"], ["en", "Anglès"]].map(x => pill("lang", x[0], F.lang === x[0], x[1])).join("")}</div>
        <label class="fcck"><input type="checkbox" data-fac="nota" ${F.nota !== false ? "checked" : ""}> Si hi ha descompte, explicar al peu la tarifa habitual i el descompte</label>
      </div>
    </div>
    <div class="dkviu fcviu"><div class="dkvh"><span>Així sortirà</span><b id="fcvt"></b></div><div class="fcpap"><div class="fcz" id="fcz"></div></div></div></div>
    <button class="del" data-k="del">Eliminar la feina</button>`;
    actualitza();
    { RO.disconnect(); RO.observe(el); const v = el.querySelector(".fcpap"); if (v) RO.observe(v) }
    zoom();
  }
  // refà només les xifres i la vista prèvia (no es perd el focus mentre s'escriu)
  function actualitza() {
    const d = D; if (!d) return; const c = calc(d), F = fac(d);
    el.querySelectorAll(".fcln").forEach(r => { const l = c.ls.find(x => x.id === r.dataset.id); const b = r.querySelector(".fclt"); if (b) b.textContent = l && l.tar ? "= " + eur(l.tar) : "";
      const q = r.querySelector(".fcl4r"); if (q) q.innerHTML = !l || !l.base ? "" : l.desc ? `= ${eur(l.base)}${F.mode && F.mode !== "base" ? " de base" : ""} · <span class="fcdsc">descompte del ${pctS(l.pct, "ca")} (−${eur(l.desc)})</span>` : l.cobra ? `= ${eur(l.base)}${F.mode && F.mode !== "base" ? " de base" : ""} · sense descompte` : "";
      const u = r.querySelector(".fcu"); if (u && l && u.options[0]) u.options[0].textContent = "per " + (TAR.UN[l.u] ? TAR.UN[l.u].ca[0] : "unitat") });
    const s = el.querySelector("#fcsub"); if (s) s.innerHTML = c.TR ? `Tarifa: <b>${eur(c.TR)}</b>` : "";
    const res = el.querySelector("#fcres");
    if (res && !F.imp) res.innerHTML = `<div class="fcrs">${c.sobre ? `<div class="fcok"><span>Alguna línia la cobres per sobre de la tarifa (no surt la nota del descompte)</span></div>` : ""}${c.desc ? `<div><span>Tarifa</span><span>${eur(c.TR)}</span></div><div class="fcdsc"><span>Descompte (${pctS(c.pct, "ca")} en total)</span><span>−${eur(c.desc)}</span></div><hr>` : ""}<div class="on"><span>Total de la factura</span><b>${eur(c.B)}</b></div></div>`;
    else if (res) res.innerHTML = c.err ? `<div class="fcerr">${E(c.err)}</div>` : (c.prop != null ? `<div class="fcerr">Amb aquests impostos, el que poses a «Els cobro» (${eur(c.A)}) no surt exacte: el més a prop és ${eur(c.prop)}.</div>` : "") + `<div class="fcrs">
      ${c.sobre ? `<div class="fcok"><span>Alguna línia la cobres per sobre de la tarifa (no surt la nota del descompte)</span></div>` : ""}${c.desc ? `<div><span>Tarifa</span><span>${eur(c.TR)}</span></div><div class="fcdsc"><span>Descompte (${pctS(c.pct, "ca")} en total)</span><span>−${eur(c.desc)}</span></div>` : ""}
      <div><span>Base</span><span>${eur(c.B)}</span></div>
      <div><span>IVA ${pctS(c.k.iva, "ca")}</span><span>${c.qi ? "+" + eur(c.qi) : "0 €"}</span></div>
      <div><span>IRPF ${pctS(c.k.irpf, "ca")}</span><span>${c.qr ? "−" + eur(c.qr) : "0 €"}</span></div>
      <hr><div class="${F.mode === "cli" ? "on" : ""}"><span>Paga el client <small>el total de la factura, el que t'arriba (base + IVA − IRPF)</small></span><b>${eur(c.trans)}</b></div>
      <div class="${F.mode === "net" ? "on" : ""}"><span>Et queda net <small>base − IRPF${c.qi ? "; l'IVA és d'Hisenda" : ""}</small></span><b>${eur(c.net)}</b></div></div>`;
    const z = el.querySelector("#fcz"); if (z) z.innerHTML = htmlFac(d, c);
    const vt = el.querySelector("#fcvt"); if (vt) vt.textContent = c.err ? "" : eur(c.trans);
  }
  function zoom() { const v = el.querySelector(".fcpap"), z = el.querySelector("#fcz"); if (!v || !z) return; const w = v.clientWidth; if (w) z.style.zoom = innerWidth < 700 ? Math.max(.62, Math.min(1, w / 794)) : Math.min(1, w / 794) } // en mòbil no es redueix tant: es llegeix fent lliscar
  const RO = new ResizeObserver(zoom); RO.observe(el);

  const desa = () => { const d = D; if (!d) return; if (d.deFee) d.tocat = 1; if (!fac(d).imp) { d.iva = 0; d.irpf = 0 } const c = calc(d); if (!c.err) d.total = c.B;
    const jor = fac(d).l.filter(l => l.u === "jornada").reduce((a, l) => a + (l.q === "" || l.q == null ? 1 : +l.q || 0), 0); if (jor > 0 || fac(d).l.some(l => l.u === "jornada")) d.jornades = jor || ""; delete d.tarifa; // sense línies en jornades, es queden les que hi hagués // les línies manen // per a les jornades de l'any (Diners)
    H.put(d); actualitza() };
  el.addEventListener("input", e => {
    const t = e.target, d = D; if (!d) return; const F = fac(d);
    if (t.dataset.f) { d[t.dataset.f] = t.value; if (t.dataset.f === "titulo") document.getElementById("stitle").textContent = t.value || "Feina nova"; if (t.dataset.f === "productora") { const a = el.querySelector('[data-f="client"]'); if (a) a.placeholder = t.value } }
    else if (t.dataset.imp) { const n = num(t.value); d[t.dataset.imp] = isNaN(n) ? "" : n }
    else if (t.dataset.fac === "imp") { // IVA i IRPF sí/no: es recorden els que hi havia
      F.imp = t.checked; if (!F.imp) { F.ivaW = d.iva; F.irpfW = d.irpf } else { d.iva = F.ivaW ?? ""; d.irpf = F.irpfW ?? "" }
      desa(); return pinta() }
    else if (t.dataset.fac === "nota") F.nota = t.checked;
    else if (t.dataset.l) {
      const r = t.closest(".fcln"), l = F.l.find(x => x.id === r.dataset.id); if (!l) return;
      if (["q", "p", "cobr"].includes(t.dataset.l)) { const n = num(t.value); l[t.dataset.l] = isNaN(n) ? "" : n; if (t.dataset.l === "p") r.querySelector('[data-l="cobr"]').placeholder = l.p ? "= tarifa" : "€" }
      else l[t.dataset.l] = t.value;
      if (t.dataset.l === "t") { const tf = tarDe(t.value); if (tf) { if (l.u !== tf.u && !l.cobrT && l.cobr !== "") { l.cobr = ""; r.querySelector('[data-l="cobr"]').value = "" } l.c = ""; l.u = tf.u; l.p = +tf.p || ""; r.querySelector('[data-l="c"]').value = ""; r.querySelector('[data-l="p"]').value = vNum(l.p); const us = r.querySelector('[data-l="u"]'); us.value = l.u; r.querySelector('[data-l="cobr"]').placeholder = l.p ? "= tarifa" : "€" } r.querySelector('[data-l="c"]').placeholder = nomLin({ t: l.t }, "ca") || "Concepte" }
    } else return;
    desa();
  });
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"), d = D; if (!b || !d) return; const k = b.dataset.k, F = fac(d);
    if (k === "torna") return surt();
    if (k === "cfg") return hubShow("ajustos");
    if (k === "proj") { const p = (await H.col("proyecto")).find(x => x.id === d.proyecto); obert = null; D = null; torna = null; nou = false; return HUB.obreProjecte(d.proyecto, p && p.categoria === "Llarg" ? "resum" : "passos") }
    if (["rol", "est", "mode", "lang"].includes(k)) {
      const v = b.dataset.v;
      if (k === "rol") d.rol = v; if (k === "est") { d.estado = v; if (v === "Cobrat" && !d.cobrament) d.cobrament = H.today() }
      if (k === "mode") { F.mode = v; el.querySelectorAll(".fcmo").forEach(x => x.textContent = MOD_CURT[v] || ""); try { localStorage.setItem("fac-mode", v) } catch (er) {} } if (k === "lang") { F.lang = v; try { localStorage.setItem("fac-lang", v) } catch (er) {} }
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
    if (!c.B) return H.toast("Posa què factures (una línia amb preu)");
    if (!String(d.client || d.productora || "").trim()) return H.toast("Posa les dades del client (o la productora)");
    if (!d.factura) { const aj = await H.col("ajust"), cfg = aj.find(x => x.id === "ajust:factura") || { id: "ajust:factura" }; CFG = cfg; d.factura = numProv(); cfg.seguent = (+cfg.seguent || 1) + 1; await H.put(cfg, 1); CFG = cfg; const i = el.querySelector('[data-f="factura"]'); if (i) i.value = d.factura }
    if (!d.facturat) { d.facturat = H.today(); const i = el.querySelector('[data-f="facturat"]'); if (i) i.value = d.facturat }
    if (["Pressupostat", "Confirmat", "Fet"].includes(d.estado)) { d.estado = "Facturat"; el.querySelectorAll('[data-k="est"]').forEach(x => x.classList.toggle("on", x.dataset.v === "Facturat")) }
    fac(d).l.forEach(l => { if (!String(l.c || "").trim() && l.t) l.c = nomLin(l, fac(d).lang || "ca") }); // el concepte queda escrit: si després canvies o esborres la tarifa, la factura no canvia
    d.total = c.B; nou = false;
    await H.put(d, 1); actualitza();
    R.pdf(htmlFac(d, calc(d)), false);
  }

  addEventListener("hub-sec", e => {
    if (e.detail === "factura") { obrint = false; if (!obert) return hubShow("feines"); return pinta() }
    if (obert && !obrint) { const d = D; obert = null; D = null; torna = null; if (d && nou && buida(d)) H.del(d).catch(() => {}); nou = false }
  });

  // ---------- fee del projecte <-> feines (Passos → Valorar → Fee) ----------
  // 1) Posar o canviar el fee (modalitat Factura o sense modalitat) d'un projecte sense feines a Diners → esborrany de factura (`deFee`, estat Pressupostat:
  //    no compta com a pendent de cobrar). Si ja hi ha l'esborrany sense facturar, s'hi posa el fee nou. Treure el fee (o passar a Alta, Gangster o Sense fee)
  //    esborra l'esborrany (si s'ha tocat, ho pregunta).
  // 2) Quan canvia el que sumen les feines d'un projecte (una de nova, un import, vincular-ne o desvincular-ne una), el fee passa a ser aquesta suma de bases
  //    (només Factura o sense modalitat, i només si la suma és > 0). Les feines de veritat manen sobre l'esborrany: si n'hi ha, l'esborrany no compta i, si no s'havia tocat, s'esborra.
  //    Només reacciona als canvis (`VIST`, el que sumava cada projecte l'últim cop): els fees que ja hi havia no es toquen.
  const facturat = x => !!x.factura || ["Facturat", "Cobrat"].includes(x.estado);
  const perFactura = p => !p.feeTipus || p.feeTipus === "Factura";
  const delProj = (fs, pid) => fs.filter(x => x.proyecto === pid && (x.deFee || +x.total > 0));
  async function feeAFeina(p) {
    if (!p || !p.id) return;
    const [fs, aj] = await Promise.all([H.col("feina"), H.col("ajust")]); CFG = aj.find(x => x.id === "ajust:factura") || {}; TARS = await TAR.llista();
    const l = delProj(fs, p.id), fee = num(p.fee) > 0 ? num(p.fee) : 0, esb = l.filter(x => x.deFee && !facturat(x));
    if (!fee || !perFactura(p)) {
      if (esb.length && (!esb.some(x => x.tocat || x.client) || await H.confirma("Esborrar també l'esborrany de factura d'aquest projecte? L'havies retocat.", { ok: "Esborrar-lo", perill: true }))) for (const x of esb) await H.del(x);
      return;
    }
    if (esb.length) { const x = esb[0], F = fac(x), li = F.l.find(y => y.cobrT) || F.l[0]; // el fee mana sobre l'esborrany
      if (li) { li.cobr = fee; li.cobrT = "t"; F.mode = "base"; x.total = calc(x).B; await H.put(x, 1); H.toast("Esborrany de factura posat al dia") } return }
    if (l.some(x => !x.deFee)) return; // ja hi ha feines de veritat: el fee és el teu (i canviarà si en canvien els imports)
    const rol = H.rols(p), r = rol.includes("Ajudant de direcció") && !H.meu(p) ? "Ajudant de direcció" : rol.includes("Script") && !H.meu(p) ? "Script" : "Direcció";
    const t = tarDe(r === "Direcció" && p.categoria === "Publicitat" ? "dir-pub" : TAR.PER_ROL[r]);
    const dies = (p.cal || []).filter(c => c.tipus === "Rodatge" && c.data).reduce((a, c) => a + (c.fi && c.fi > c.data ? Math.round((new Date(c.fi + "T12:00") - new Date(c.data + "T12:00")) / 864e5) + 1 : 1), 0);
    const q = t && t.u === "jornada" ? Math.max(1, dies) : 1;
    let lang = "ca"; try { lang = localStorage.getItem("fac-lang") || "ca" } catch (e) {}
    const d = { id: H.uid("feina"), titulo: p.titulo || "", rol: r, estado: "Pressupostat", proyecto: p.id, productora: p.artista || p.productora || "", deFee: 1,
      fac: { l: [{ id: "l1", t: t ? t.id : "", c: t ? "" : r, q, u: t ? t.u : "projecte", p: t && +t.p ? +t.p : "", cobr: fee, cobrT: "t" }], mode: "base", lang, nota: true } };
    d.total = calc(d).B; if (d.fac.l[0].u === "jornada") d.jornades = q;
    await H.put(d, 1); H.toast("Esborrany de factura creat a Diners");
  }
  let tSinc, VIST = null;
  async function feeSync() {
    const [ps, fs] = await Promise.all([H.col("proyecto"), H.col("feina")]), ara = {};
    for (const p of ps) { const l = delProj(fs, p.id), reals = l.filter(x => !x.deFee), compta = reals.length ? reals : l; ara[p.id] = r2(compta.reduce((a, x) => a + (+x.total || 0), 0)) }
    if (!VIST) { VIST = ara; return } // primer cop: només es mira com està
    for (const p of ps) { const s = ara[p.id]; if (cts(s) === cts(VIST[p.id] || 0)) continue; VIST[p.id] = s;
      const l = delProj(fs, p.id), reals = l.filter(x => !x.deFee);
      if (reals.length) for (const x of l.filter(x => x.deFee && !facturat(x) && !x.tocat && x.id !== obert)) H.del(x).catch(() => {}); // la de veritat substitueix l'esborrany
      if (s > 0 && perFactura(p) && cts(s) !== cts(num(p.fee) > 0 ? num(p.fee) : 0)) { p.fee = s; H.put(p) } }
    Object.keys(VIST).forEach(k => { if (!(k in ara)) delete VIST[k] });
  }
  H.onChange(() => { clearTimeout(tSinc); tSinc = setTimeout(() => feeSync().catch(() => {}), 800) }, 1);
  feeSync().catch(() => {});

  const st = document.createElement("style");
  st.textContent = `.fcap .dkct{margin-bottom:2px!important}.fc2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .fcln{border-bottom:1px solid var(--bd);padding:10px 0}.fcln:last-child{border-bottom:0}.fcl1{display:flex;gap:8px;align-items:center}.fcl1 select{flex:1;margin:0}.fcln>input{margin:6px 0}
  .fcl3{display:grid;grid-template-columns:70px 110px auto minmax(0,1fr) auto;gap:8px;align-items:center}.fcl3 input,.fcl3 select{margin:0}.fcl3>span{color:var(--mut)}.fclt{white-space:nowrap;font-weight:600;min-width:70px;text-align:right}
  .fcsub{font-size:14px;color:var(--mut)}.fcsub b{color:var(--ink)}
  .fcl4{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}.fcl4 input{margin:0;width:110px}.fcl4 select{margin:0;width:auto}.fcl4>span{color:var(--mut);font-size:14px}.fcl4r{font-weight:500;font-size:14px}
  .fcmd .t{display:inline-flex;flex-direction:column;align-items:flex-start;line-height:1.2;padding:7px 14px;border-radius:14px}.fcmd .t small{font-size:11px;opacity:.75;color:inherit}
  .fcrs{background:var(--soft);border-radius:12px;padding:10px 14px;margin:12px 0 4px;font-size:14px}.fcrs>div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}.fcrs>div span:last-child,.fcrs b{white-space:nowrap}.fcrs small{display:block;font-size:11px}.fcrs hr{border:0;border-top:1px solid var(--bd);margin:6px 0}.fcrs .on b{color:var(--tint,var(--ink))}.fcdsc{color:#c2410c}.fcok{color:var(--mut);font-size:12px}.fcmo{color:var(--mut);font-size:12px}
  .fcerr{background:#fff5e0;color:#5c4200;border-radius:12px;padding:10px 14px;margin:12px 0 4px;font-size:14px}html[data-tema="fosc"] .fcerr{background:#3a2e12;color:#f5d98c}
  .fcck{display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink);margin-top:14px}.fcck input{width:auto;margin:0}
  .fctop{flex-wrap:wrap}#s-factura>.del{margin-bottom:80px}
  .fc2>div{min-width:0}.fc2 input{min-width:0}
  #s-factura .dkcat .seg .t.on{background:var(--pill,var(--soft));color:var(--tintOn,var(--ink));font-weight:600}
  html[data-tema="fosc"] .fcdsc{color:#ff9f0a}
  .fcpap{background:#fff;border-radius:8px;box-shadow:0 1px 8px rgba(0,0,0,.08);overflow:auto;-webkit-overflow-scrolling:touch}.fcviu{margin-bottom:70px}.fcz{width:794px;color:#000}
  @media(max-width:640px){.fctop .b{flex:1 1 100%;order:3}.fc2{grid-template-columns:1fr 1fr}.fcl3{display:flex;flex-wrap:wrap}.fcl3 [data-l="q"]{width:64px}.fcl3 [data-l="u"]{flex:1 1 120px;width:auto}.fcl3 [data-l="p"]{width:100px}.fcl3 .fclt{flex:1;text-align:right}.fcl4 input{width:96px}}`;
  document.head.appendChild(st);
  if (!el.hidden) hubShow("feines"); // s'ha recarregat estant aquí: sense feina oberta, a la llista
})();
