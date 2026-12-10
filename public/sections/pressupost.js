// Pressupost d'un projecte (pestanya «Pressupost» dins el projecte). Un document "pres:<id del projecte>":
// partides per capítols (quantitat × dies/unitats × preu = previst; real gastat; pagat), imprevistos i IVA en %, i finançament.
// A l'exportar, «Només les partides amb import» (localStorage pres-usades, marcat per defecte) deixa fora les partides i fonts a 0 €.
// Videoclips i publicitat: «Pressupost per a l'artista / per al client» (client(), pdfClient(), opcions a d.cli), vegeu més avall.
(() => {
  const { E } = H, el = document.getElementById("s-pressupost");
  const CAP = ["Guió i drets", "Repartiment", "Equip tècnic", "Art i vestuari", "Localitzacions", "Material i lloguers", "Transport i dietes", "Postproducció", "Música i so", "Assegurances i permisos", "Festivals i distribució", "Altres"];
  // Partides de partida segons el tipus de projecte (es poden esborrar o afegir-ne)
  const PLANT = {
    base: { "Repartiment": ["Protagonistes", "Secundaris", "Figuració"], "Equip tècnic": ["Direcció de fotografia", "Ajudant de càmera", "Gaffer / elèctric", "So directe", "Direcció d'art", "Maquillatge i perruqueria", "Ajudant de direcció", "Producció"], "Art i vestuari": ["Atrezzo", "Vestuari"], "Localitzacions": ["Lloguer de localitzacions"], "Material i lloguers": ["Càmera i òptiques", "Llum i maquinària", "So"], "Transport i dietes": ["Furgoneta i benzina", "Càtering i dietes"], "Postproducció": ["Muntatge", "Etalonatge", "Mescla de so"], "Música i so": ["Música original o drets"], "Assegurances i permisos": ["Assegurança de rodatge", "Permisos de rodatge"] },
    curt: { "Guió i drets": ["Guió"], "Festivals i distribució": ["Inscripcions a festivals", "Subtítols i DCP"] },
    videoclip: {}
  };
  const FT = ["Aportació pròpia", "Subvenció", "Patrocini", "Crowdfunding", "Coproducció", "Productora", "Altres"], FE = ["Previst", "Sol·licitat", "Concedit", "Cobrat"];
  const FC = { "Previst": "#8e8e93", "Sol·licitat": "#ff9f0a", "Concedit": "#0a84ff", "Cobrat": "#30b27a" };
  const num = v => { let s = String(v ?? "").replace(/[\s€]/g, ""); if (!s) return 0; if (s.includes(",")) s = s.replace(/\.(?=\d{3}(\D|$))/g, "").replace(/,(?=\d{3}(\D|$))/g, s.indexOf(",") < s.lastIndexOf(".") ? "" : ",").replace(",", "."); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return +s || 0 };
  const eur = n => (Math.round(n * 100) / 100).toLocaleString("ca-ES", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €";
  const uid = () => Math.random().toString(36).slice(2, 9);
  const prev = x => (x.q === "" || x.q == null ? 1 : num(x.q)) * (x.u === "" || x.u == null ? 1 : num(x.u)) * num(x.preu);
  let p = null, d = null, ver = 0;
  const save = () => H.put(d);
  // Previst + imprevistos (% sobre el previst) + IVA (% sobre previst i imprevistos; 21 % per defecte)
  const calc = () => { const pr = d.partides.reduce((a, x) => a + prev(x), 0), im = pr * num(d.impr ?? 10) / 100, iv = (pr + im) * num(d.iva ?? 21) / 100; return { pr, im, iv, tp: pr + im + iv, re: d.partides.reduce((a, x) => a + num(x.real), 0) } };
  const usada = x => prev(x) > 0 || num(x.real) > 0;
  const nomesUsades = () => { try { return localStorage.getItem("pres-usades") !== "0" } catch (e) { return true } };

  function plantilla(cat) {
    const t = Object.assign({}, PLANT.base, ["Llarg", "Curt"].includes(cat) ? PLANT.curt : PLANT.videoclip), l = [];
    CAP.forEach(c => (t[c] || []).forEach(n => l.push({ id: uid(), cap: c, concepte: n })));
    return l;
  }
  window.PRES = { plantilla }; // el fa servir el briefing del videoclip (brief.js)
  async function pinta() {
    const pid = H.pj(); if (el.hidden) return;
    if (!pid || pid === "-") { el.innerHTML = `<p class="em">El pressupost es fa dins de cada projecte: obre un projecte i ves a la pestanya «Pressupost».</p>`; return }
    const v = ++ver, [ps, ds] = await Promise.all([H.col("proyecto"), H.col("pres")]); if (v !== ver) return;
    p = ps.find(x => x.id === pid); if (!p) return;
    const id = "pres:" + pid.split(":")[1]; d = ds.find(x => x.id === id);
    if (!d) { el.innerHTML = `<div class="card" style="max-width:560px"><h3>Encara no hi ha pressupost</h3><p class="em" style="margin-top:0">Començo amb les partides habituals ${({ Llarg: "d'un llargmetratge", Curt: "d'un curtmetratge", Videoclip: "d'un videoclip", Publicitat: "d'una peça de publicitat" })[p.categoria] || "d'un projecte"} (sense imports). Després pots esborrar-ne, afegir-ne i posar-hi els preus.</p><div class="ls"><button class="b" data-k="crea">Crear el pressupost</button><button class="b2" data-k="creabuit">Començar en blanc</button></div></div>`; return }
    const caps = CAP.concat([...new Set(d.partides.map(x => x.cap).concat(d.capsBuits || []))].filter(c => !CAP.includes(c)));
    const fila = x => `<tr class="pr" data-id="${x.id}"><td><input class="cel" data-f="concepte" value="${E(x.concepte || "")}" placeholder="Concepte"></td>
      <td><input class="cel nm" data-f="q" value="${E(x.q ?? "")}" placeholder="1" inputmode="decimal"></td><td><input class="cel nm" data-f="u" value="${E(x.u ?? "")}" placeholder="1" inputmode="decimal"></td>
      <td><input class="cel nm" data-f="preu" value="${E(x.preu ?? "")}" placeholder="—" inputmode="decimal"></td><td class="tot" data-tot="${x.id}">${prev(x) ? eur(prev(x)) : ""}</td>
      <td><input class="cel nm" data-f="real" value="${E(x.real ?? "")}" placeholder="—" inputmode="decimal"></td><td class="pg"><input type="checkbox" data-k="pagat" ${x.pagat ? "checked" : ""} title="Pagat"></td>
      <td><input class="cel" data-f="notes" value="${E(x.notes || "")}" placeholder=""></td><td class="acc"><button data-k="del" title="Esborrar">×</button></td></tr>`;
    el.innerHTML = `<div id="prsum"></div>
      <div class="bar tb" style="flex-wrap:wrap"><button class="b2" data-k="addcap">+ Capítol</button><span style="flex:1"></span><label class="ck" style="margin:0;font-size:13px" title="A l'exportar, deixa fora les partides a 0 € o sense tocar"><input type="checkbox" data-k="usades" ${nomesUsades() ? "checked" : ""}> Només les partides amb import</label>${R.selLang()}<button class="b2" data-k="pdf">PDF</button><button class="b2" data-k="xls">Excel</button>${["Videoclip", "Publicitat"].includes(p.categoria) ? `<button class="b" data-k="cli">${p.categoria === "Videoclip" ? "Pressupost per a l'artista" : "Pressupost per al client"}</button>` : ""}</div>
      <div class="shw" style="max-height:none"><table class="gt pres"><colgroup><col style="width:34%"><col style="width:7%"><col style="width:8%"><col style="width:10%"><col style="width:11%"><col style="width:10%"><col style="width:5%"><col style="width:13%"><col style="width:2%"></colgroup>
      <thead><tr><th>Concepte</th><th class="n">Quant.</th><th class="n">Dies / u.</th><th class="n">Preu</th><th class="n">Previst</th><th class="n">Real</th><th style="text-align:center">Pagat</th><th>Notes</th><th></th></tr></thead><tbody>` +
      caps.filter(c => d.partides.some(x => x.cap === c) || (d.capsBuits || []).includes(c)).map(c => `<tr class="pcap"><td colspan="4"><b>${E(c)}</b></td><td class="tot" data-sc="${E(c)}"></td><td class="tot" data-capr="${E(c)}"></td><td colspan="2"><button class="addrow" data-k="add" data-cap="${E(c)}">+ partida</button></td><td></td></tr>` + d.partides.filter(x => x.cap === c).map(fila).join("")).join("") +
      `</tbody></table></div>
      <div class="ls" style="margin:12px 0 0;gap:12px"><label class="ck" style="margin:0">Imprevistos <input data-d="impr" value="${E(d.impr ?? 10)}" inputmode="decimal" style="width:64px;margin:0 4px"> % sobre el previst</label><label class="ck" style="margin:0">IVA <input data-d="iva" value="${E(d.iva ?? 21)}" inputmode="decimal" style="width:64px;margin:0 4px"> % sobre el previst i els imprevistos</label></div>
      <h2>Finançament</h2>
      <div class="shw" style="max-height:none"><table class="gt pres"><colgroup><col style="width:34%"><col style="width:18%"><col style="width:14%"><col style="width:16%"><col style="width:16%"><col style="width:2%"></colgroup>
      <thead><tr><th>D'on surt</th><th>Tipus</th><th class="n">Import</th><th>Estat</th><th>Notes</th><th></th></tr></thead><tbody>` +
      (d.fin || []).map(f => `<tr class="pr" data-fid="${f.id}"><td><input class="cel" data-g="font" value="${E(f.font || "")}" placeholder="P. ex. ICEC, aportació pròpia…"></td><td><select class="cel" data-g="tipus">${FT.map(o => `<option ${o === f.tipus ? "selected" : ""}>${o}</option>`).join("")}</select></td>
        <td><input class="cel nm" data-g="import" value="${E(f.import ?? "")}" inputmode="decimal" placeholder="0"></td><td><select class="cel" data-g="estat" style="color:${FC[f.estat || "Previst"]};font-weight:600">${FE.map(o => `<option ${o === (f.estat || "Previst") ? "selected" : ""}>${o}</option>`).join("")}</select></td>
        <td><input class="cel" data-g="notes" value="${E(f.notes || "")}"></td><td class="acc"><button data-k="delf" title="Esborrar">×</button></td></tr>`).join("") +
      `<tr><td colspan="6"><button class="addrow" data-k="addf">+ font de finançament</button></td></tr></tbody></table></div>
      <div class="gtfoot"><span class="lg" style="margin:0">Els imports admeten «1.200,50» o «1200.5». Previst = quantitat × dies o unitats × preu.</span><button class="del" data-k="delpres">Eliminar el pressupost</button></div>`;
    sumes();
  }
  // Totals: per capítol, resum de dalt (sense tornar a pintar la taula, per no perdre el cursor)
  function sumes() {
    if (!d) return;
    const { im, iv, tp, re } = calc(), pag = d.partides.filter(x => x.pagat).reduce((a, x) => a + (num(x.real) || prev(x)), 0);
    const fi = (d.fin || []).filter(f => f.estat === "Concedit" || f.estat === "Cobrat").reduce((a, f) => a + num(f.import), 0), fp = (d.fin || []).reduce((a, f) => a + num(f.import), 0);
    const falta = tp - fi;
    el.querySelectorAll("[data-sc]").forEach(t => { const s = d.partides.filter(x => x.cap === t.dataset.sc).reduce((a, x) => a + prev(x), 0); t.textContent = s ? eur(s) : "" });
    el.querySelectorAll("[data-capr]").forEach(t => { const s = d.partides.filter(x => x.cap === t.dataset.capr).reduce((a, x) => a + num(x.real), 0); t.textContent = s ? eur(s) : "" });
    const box = el.querySelector("#prsum"); if (!box) return;
    box.innerHTML = `<div class="kpi" style="grid-template-columns:repeat(4,1fr)"><div><b>${eur(tp)}</b><small>Previst${im || iv ? ` (amb ${[im && eur(im) + " d'imprevistos", iv && eur(iv) + " d'IVA"].filter(Boolean).join(" i ")})` : ""}</small></div>
      <div><b class="${re > tp && tp ? "vm" : ""}">${eur(re)}</b><small>Gastat${tp ? ` · ${Math.round(re / tp * 100)} %` : ""}${pag ? ` · ${eur(pag)} pagat` : ""}</small></div>
      <div><b>${eur(fi)}</b><small>Finançament assegurat${fp > fi ? ` · ${eur(fp - fi)} per confirmar` : ""}</small></div>
      <div><b class="${falta > 0 ? "vm" : "vd"}">${eur(Math.abs(falta))}</b><small>${falta > 0 ? "Falta per finançar" : "Sobra"}</small></div></div>
      ${tp ? `<div class="prbar" title="Gastat sobre previst"><i style="width:${Math.min(100, re / tp * 100)}%;background:${re > tp ? "#ff3b30" : "#34c759"}"></i></div>` : ""}`;
  }
  const fila = t => d.partides.find(x => x.id === t.closest("tr").dataset.id);
  const font = t => (d.fin || []).find(x => x.id === t.closest("tr").dataset.fid);

  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k;
    if (k === "crea" || k === "creabuit") { d = { id: "pres:" + p.id.split(":")[1], proyecto: p.id, titulo: "Pressupost · " + (p.titulo || ""), partides: k === "crea" ? plantilla(p.categoria) : [], fin: [], impr: 10, capsBuits: k === "crea" ? [] : ["Equip tècnic"] }; await H.put(d, 1); return pinta() }
    if (!d) return;
    if (k === "add") { const x = { id: uid(), cap: b.dataset.cap, concepte: "" }; const ul = d.partides.map(y => y.cap).lastIndexOf(b.dataset.cap); d.partides.splice(ul + 1, 0, x); save(); pinta(); setTimeout(() => el.querySelector(`tr[data-id="${x.id}"] input`)?.focus(), 30) }
    if (k === "del") { const x = fila(b); if ((x.concepte || x.preu || x.real) && !await H.confirma("Esborrar aquesta partida?")) return; d.partides = d.partides.filter(y => y !== x); if (!d.partides.some(y => y.cap === x.cap)) d.capsBuits = [...new Set((d.capsBuits || []).concat(x.cap))]; save(); pinta() }
    if (k === "pagat") { fila(b).pagat = b.checked; save(); sumes() }
    if (k === "addcap") { const n = await H.pregunta("Nom del capítol nou (o un dels habituals: " + CAP.join(", ") + ")"); if (!n || !n.trim()) return; d.capsBuits = [...new Set((d.capsBuits || []).concat(n.trim()))]; save(); pinta() }
    if (k === "addf") { d.fin = (d.fin || []).concat({ id: uid(), tipus: "Aportació pròpia", estat: "Previst" }); save(); pinta(); setTimeout(() => el.querySelectorAll("tr[data-fid] input")[(d.fin.length - 1) * 3]?.focus(), 30) }
    if (k === "delf" && await H.confirma("Esborrar aquesta font de finançament?")) { const f = font(b); d.fin = d.fin.filter(y => y !== f); save(); pinta() }
    if (k === "delpres" && await H.confirma("Eliminar tot el pressupost d'aquest projecte? No es pot desfer.")) { await H.del(d); d = null; pinta() }
    if (k === "usades") { try { localStorage.setItem("pres-usades", b.checked ? "1" : "0") } catch (e) { } }
    if (k === "cli") return client();
    if (k === "pdf") exportaPDF();
    if (k === "xls") exportaExcel();
  });
  el.addEventListener("input", e => {
    const t = e.target; if (!d) return;
    if (t.dataset.f) { const x = fila(t); x[t.dataset.f] = t.value; save(); const c = el.querySelector(`[data-tot="${x.id}"]`); if (c) c.textContent = prev(x) ? eur(prev(x)) : ""; sumes() }
    if (t.dataset.g && t.tagName === "INPUT") { font(t)[t.dataset.g] = t.value; save(); sumes() }
    if (t.dataset.d) { d[t.dataset.d] = t.value; save(); sumes() }
  });
  el.addEventListener("change", e => { const t = e.target; if (d && t.dataset.g && t.tagName === "SELECT") { font(t)[t.dataset.g] = t.value; save(); if (t.dataset.g === "estat") t.style.color = FC[t.value]; sumes() } });

  // ---------- exportar ----------
  const files = () => {
    const nu = nomesUsades(), ps = d.partides.filter(x => !nu || usada(x));
    const caps = [...new Set(CAP.concat(ps.map(x => x.cap)))].filter(c => ps.some(x => x.cap === c)), o = [];
    caps.forEach(c => { const l = ps.filter(x => x.cap === c); o.push({ cap: c, prev: l.reduce((a, x) => a + prev(x), 0), real: l.reduce((a, x) => a + num(x.real), 0) }); l.forEach(x => o.push({ x })) });
    return o;
  };
  const tots = calc, fins = () => (d.fin || []).filter(f => !nomesUsades() || num(f.import) > 0);
  const T = { ca: ["Pressupost", "Concepte", "Quant.", "Dies / u.", "Preu", "Previst", "Real", "Notes", "Subtotal", "Imprevistos", "Total", "Finançament", "Font", "Tipus", "Import", "Estat", "IVA"], es: ["Presupuesto", "Concepto", "Cant.", "Días / u.", "Precio", "Previsto", "Real", "Notas", "Subtotal", "Imprevistos", "Total", "Financiación", "Fuente", "Tipo", "Importe", "Estado", "IVA"], en: ["Budget", "Item", "Qty.", "Days / units", "Rate", "Estimated", "Actual", "Notes", "Subtotal", "Contingency", "Total", "Financing", "Source", "Type", "Amount", "Status", "VAT"] };
  const t = i => (T[R.lang()] || T.ca)[i], q = v => v === "" || v == null ? "" : v;
  function exportaPDF() {
    const { pr, im, iv, tp, re } = tots(), th = "background:#f0f0f2;text-align:left";
    R.pdf(`<div class="pz"><h1>${E(t(0))} · ${E(p.titulo || "")}</h1><p>${E(H.fecha(H.today()))}</p><table><thead><tr>${[1, 2, 3, 4, 5, 6, 7].map(i => `<th style="${th}">${t(i)}</th>`).join("")}</tr></thead><tbody>` +
      files().map(f => f.cap ? `<tr><td colspan="4" class="band" style="background:#3b4a5a;color:#fff;text-align:left">${E(R.tv(f.cap))}</td><td class="band" style="background:#3b4a5a;color:#fff">${eur(f.prev)}</td><td class="band" style="background:#3b4a5a;color:#fff">${f.real ? eur(f.real) : ""}</td><td class="band" style="background:#3b4a5a"></td></tr>`
        : `<tr><td style="text-align:left">${E(f.x.concepte || "")}</td><td>${E(q(f.x.q))}</td><td>${E(q(f.x.u))}</td><td>${num(f.x.preu) ? eur(num(f.x.preu)) : ""}</td><td>${prev(f.x) ? eur(prev(f.x)) : ""}</td><td>${num(f.x.real) ? eur(num(f.x.real)) : ""}</td><td style="text-align:left">${E(f.x.notes || "")}</td></tr>`).join("") +
      `<tr><td colspan="4" style="text-align:right;font-weight:700">${t(8)}</td><td style="font-weight:700">${eur(pr)}</td><td style="font-weight:700">${re ? eur(re) : ""}</td><td></td></tr>` +
      (im ? `<tr><td colspan="4" style="text-align:right">${t(9)} (${num(d.impr)} %)</td><td>${eur(im)}</td><td colspan="2"></td></tr>` : "") +
      (iv ? `<tr><td colspan="4" style="text-align:right">${t(16)} (${num(d.iva ?? 21)} %)</td><td>${eur(iv)}</td><td colspan="2"></td></tr>` : "") +
      `<tr><td colspan="4" style="text-align:right;font-weight:700;font-size:9px">${t(10)}</td><td style="font-weight:700;font-size:9px">${eur(tp)}</td><td colspan="2"></td></tr></tbody></table>` +
      (fins().length ? `<h1 style="margin-top:14px;font-size:13px">${t(11)}</h1><table><thead><tr>${[12, 13, 14, 15].map(i => `<th style="${th}">${t(i)}</th>`).join("")}</tr></thead><tbody>${fins().map(f => `<tr><td style="text-align:left">${E(f.font || "")}</td><td>${E(R.tv(f.tipus || ""))}</td><td>${num(f.import) ? eur(num(f.import)) : ""}</td><td>${E(R.tv(f.estat || ""))}</td></tr>`).join("")}</tbody></table>` : "") + `</div>`, false);
  }
  function exportaExcel() {
    const { pr, im, iv, tp } = tots();
    const fs = files().map(f => f.cap ? { banda: `${R.tv(f.cap)} · ${eur(f.prev)}`, color: "#3b4a5a", blanco: 1 } : { celdas: [f.x.concepte || "", q(f.x.q), q(f.x.u), num(f.x.preu) || "", prev(f.x) || "", num(f.x.real) || "", f.x.notes || ""] });
    fs.push({ celdas: [t(8), "", "", "", pr, "", ""] }); if (im) fs.push({ celdas: [`${t(9)} (${num(d.impr)} %)`, "", "", "", im, "", ""] }); if (iv) fs.push({ celdas: [`${t(16)} (${num(d.iva ?? 21)} %)`, "", "", "", iv, "", ""] }); fs.push({ celdas: [t(10), "", "", "", tp, "", ""], color: "#f0f0f2" });
    const fulls = [{ nombre: t(0), titulo: t(0) + " · " + (p.titulo || "").toUpperCase(), cols: [{ l: t(1), w: 40, izq: 1 }, { l: t(2), w: 8 }, { l: t(3), w: 10 }, { l: t(4), w: 12 }, { l: t(5), w: 13 }, { l: t(6), w: 12 }, { l: t(7), w: 30, izq: 1 }], filas: fs }];
    if (fins().length) fulls.push({ nombre: t(11), titulo: t(11) + " · " + (p.titulo || "").toUpperCase(), cols: [{ l: t(12), w: 40, izq: 1 }, { l: t(13), w: 20 }, { l: t(14), w: 14 }, { l: t(15), w: 14 }], filas: fins().map(f => ({ celdas: [f.font || "", R.tv(f.tipus || ""), num(f.import) || "", R.tv(f.estat || "")] })) });
    R.excel(t(0) + " " + (p.titulo || ""), fulls);
  }

  // ---------- pressupost per a l'artista o el client (10 des. 2026) ----------
  // Un PDF net per enviar: capçalera amb les teves dades (El meu perfil i Dades per a les factures), per a qui és, les partides
  // amb import (o només els capítols), el teu fee de direcció si es vol, imprevistos repartits o a part, IVA, validesa i condicions.
  // Mai hi surten el real gastat, el pagat, les notes de les partides ni el finançament. Opcions a d.cli {per, lang, detall, impr, fee, iva, valid, cond}.
  const QT = {
    es: { sense: "IVA no incluido.", tit: "Presupuesto", per: "Para", proj: "Proyecto", data: "Fecha", fins: "Válido hasta", conc: "Concepto", imp: "Importe", sub: "Subtotal", impr: "Imprevistos", iva: "IVA", base: "Base imponible", tot: "Total", cond: "Condiciones", fee: "Dirección y realización", capFee: "Dirección", nif: "NIF", def: d => `Presupuesto válido durante ${d} días.\nForma de pago: 50 % a la confirmación y 50 % a la entrega.\nCualquier cambio de guion, localizaciones o jornadas una vez aprobado puede modificar el importe.` },
    ca: { sense: "IVA no inclòs.", tit: "Pressupost", per: "Per a", proj: "Projecte", data: "Data", fins: "Vàlid fins al", conc: "Concepte", imp: "Import", sub: "Subtotal", impr: "Imprevistos", iva: "IVA", base: "Base imposable", tot: "Total", cond: "Condicions", fee: "Direcció i realització", capFee: "Direcció", nif: "NIF", def: d => `Pressupost vàlid durant ${d} dies.\nForma de pagament: 50 % a la confirmació i 50 % a l'entrega.\nQualsevol canvi de guió, localitzacions o jornades un cop aprovat pot modificar l'import.` },
    en: { sense: "VAT not included.", tit: "Quote", per: "For", proj: "Project", data: "Date", fins: "Valid until", conc: "Item", imp: "Amount", sub: "Subtotal", impr: "Contingency", iva: "VAT", base: "Net amount", tot: "Total", cond: "Terms", fee: "Direction", capFee: "Direction", nif: "Tax ID", def: d => `This quote is valid for ${d} days.\nPayment: 50% on confirmation and 50% on delivery.\nAny change to the script, locations or shooting days after approval may change the amount.` }
  };
  // noms de les partides de la plantilla en castellà i anglès (la resta surt tal com està escrita)
  const PT = { "Protagonistes": ["Protagonistas", "Lead cast"], "Secundaris": ["Secundarios", "Supporting cast"], "Figuració": ["Figuración", "Extras"], "Direcció de fotografia": ["Dirección de fotografía", "Director of photography"], "Ajudant de càmera": ["Ayudante de cámara", "Camera assistant"], "Gaffer / elèctric": ["Gaffer / eléctrico", "Gaffer / electrician"], "So directe": ["Sonido directo", "Location sound"], "Direcció d'art": ["Dirección de arte", "Art direction"], "Maquillatge i perruqueria": ["Maquillaje y peluquería", "Hair and make-up"], "Ajudant de direcció": ["Ayudante de dirección", "Assistant director"], "Producció": ["Producción", "Production"], "Atrezzo": ["Atrezo", "Props"], "Vestuari": ["Vestuario", "Wardrobe"], "Lloguer de localitzacions": ["Alquiler de localizaciones", "Location fees"], "Càmera i òptiques": ["Cámara y ópticas", "Camera and lenses"], "Llum i maquinària": ["Iluminación y maquinaria", "Lighting and grip"], "So": ["Sonido", "Sound"], "Furgoneta i benzina": ["Furgoneta y gasolina", "Van and fuel"], "Càtering i dietes": ["Catering y dietas", "Catering"], "Muntatge": ["Montaje", "Editing"], "Etalonatge": ["Etalonaje", "Colour grading"], "Mescla de so": ["Mezcla de sonido", "Sound mix"], "Música original o drets": ["Música original o derechos", "Original music or rights"], "Assegurança de rodatge": ["Seguro de rodaje", "Production insurance"], "Permisos de rodatge": ["Permisos de rodaje", "Filming permits"], "Guió": ["Guion", "Script"], "Inscripcions a festivals": ["Inscripciones a festivales", "Festival fees"], "Subtítols i DCP": ["Subtítulos y DCP", "Subtitles and DCP"], "Material de l'artista": ["Material del artista", "Artist's equipment"] };
  const CT = { "Localitzacions": ["Localizaciones", "Locations"], "Repartiment": ["Reparto", "Cast"], "Equip tècnic": ["Equipo técnico", "Crew"], "Art i vestuari": ["Arte y vestuario", "Art and wardrobe"], "Material i lloguers": ["Material y alquileres", "Equipment and rentals"], "Transport i dietes": ["Transporte y dietas", "Transport and catering"], "Postproducció": ["Postproducción", "Post-production"], "Música i so": ["Música y sonido", "Music and sound"], "Assegurances i permisos": ["Seguros y permisos", "Insurance and permits"], "Guió i drets": ["Guion y derechos", "Script and rights"], "Festivals i distribució": ["Festivales y distribución", "Festivals and distribution"], "Altres": ["Otros", "Other"] };
  const trd = (dic, v, l) => l === "ca" || !dic[v] ? v : dic[v][l === "es" ? 0 : 1];
  const eurL = (n, l) => (Math.round(n * 100) / 100).toLocaleString(l === "en" ? "en-GB" : "es-ES", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: "always" }) + " €";
  const feeDe = () => p.feeTipus !== "Sense fee" && num(p.fee) > 0 ? num(p.fee) : 0;
  const feeSenseIva = () => ["Alta", "Gangster"].includes(p.feeTipus); // amb Alta o Gangster el fee no porta IVA
  const r2 = n => Math.round(n * 100) / 100;
  const opc = () => { const c = d.cli = d.cli || {}; return { per: c.per ?? ((p.web || {}).artista || ""), lang: c.lang || "es", detall: c.detall || "partides", impr: c.impr || "rep", fee: c.fee ?? true, iva: c.iva ?? (num(d.iva ?? 21) > 0), valid: c.valid || 30, cond: c.cond || "" } };
  // línies del pressupost per al client: [{cap, concepte, imp}] i totals
  function quote(o) {
    const pi = num(d.impr ?? 10) / 100, f = o.impr === "rep" ? 1 + pi : 1, l = [];
    if (o.fee && feeDe()) l.push({ cap: "_fee", concepte: QT[o.lang].fee, imp: feeDe() });
    const caps = [...new Set(CAP.concat(d.partides.map(x => x.cap)))];
    caps.forEach(c => d.partides.filter(x => x.cap === c && prev(x) > 0).forEach(x => l.push({ cap: c, concepte: trd(PT, (x.concepte || "").trim(), o.lang) || "—", imp: r2(prev(x) * f) })));
    const fee = o.fee ? feeDe() : 0, sub = r2(l.reduce((a, x) => a + x.imp, 0)), im = o.impr === "part" ? r2((sub - fee) * pi) : 0, base = r2(sub + im);
    const bIva = feeSenseIva() ? base - fee : base, iv = o.iva ? r2(bIva * num(d.iva ?? 21) / 100) : 0;
    return { l, sub, im, base, bIva, iv, tot: r2(base + iv) };
  }
  async function client() {
    const o = opc(), x = quote(o), es = p.categoria === "Videoclip", seg = (k, ops) => `<div class="seg" style="flex-wrap:wrap;gap:6px;margin:0 0 4px">${ops.map(([v, l]) => `<button class="t ${String(o[k]) === String(v) ? "on" : ""}" data-qk="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
    H.sheet(`<h2 style="margin-top:0;font-size:20px;text-transform:none;letter-spacing:0">${es ? "Pressupost per a l'artista" : "Pressupost per al client"}</h2>
      <p class="em" style="margin-top:0">Un PDF net per enviar: només les partides amb import${feeDe() ? " i el teu fee" : ""}. No hi surten el real gastat, el que ja està pagat, les notes de les partides ni el finançament.</p>
      <label>${es ? "Artista" : "Client o marca"}</label><input data-qf="per" value="${E(o.per)}" placeholder="${es ? "Nom de l'artista" : "Nom del client"}">
      <label>Idioma</label>${seg("lang", [["es", "Castellà"], ["ca", "Català"], ["en", "Anglès"]])}
      <label>Detall</label>${seg("detall", [["partides", "Partida per partida"], ["capitols", "Només els capítols"]])}
      <label>Imprevistos (${num(d.impr ?? 10)} %)</label>${seg("impr", [["rep", "Repartits a les partides"], ["part", "En una línia a part"], ["no", "No incloure'ls"]])}
      ${feeDe() ? `<label class="ck" style="margin-top:12px"><input type="checkbox" data-qc="fee" ${o.fee ? "checked" : ""}> Incloure el meu fee de direcció (${eur(feeDe())}${feeSenseIva() ? `, ${p.feeTipus === "Alta" ? "amb alta" : "en negre"}: sense IVA` : ""})</label>` : `<p class="em" style="margin:12px 0 0">El fee de direcció es posa al Resum del projecte, a la targeta «Valorar» (Fee); si n'hi poses, aquí podràs incloure'l.</p>`}
      <label class="ck"><input type="checkbox" data-qc="iva" ${o.iva ? "checked" : ""}> Afegir l'IVA (${num(d.iva ?? 21)} %)</label>
      <div class="ls" style="gap:12px;align-items:flex-end"><div style="width:140px"><label>Vàlid durant (dies)</label><input type="number" min="1" data-qf="valid" value="${E(o.valid)}"></div></div>
      <label>Condicions</label><textarea data-qf="cond" rows="4" placeholder="${E(QT[o.lang].def(o.valid))}">${E(o.cond)}</textarea>
      <small class="em">Si ho deixes buit, hi van les condicions de la mostra (en l'idioma triat).</small>
      <div class="sfoot" style="align-items:center"><b id="pcqt">${x.l.length ? "Total: " + eur(x.tot) : "Encara no hi ha cap partida amb import"}</b><button class="b" data-qk="pdf">Fer el PDF</button></div>`);
  }
  const hsh = document.getElementById("hsh");
  hsh.addEventListener("click", async e => {
    const b = e.target.closest("[data-qk],[data-qc]"); if (!b || !d || !p) return; const o = opc();
    if (b.dataset.qc) { d.cli[b.dataset.qc] = b.checked; save(); const t = document.getElementById("pcqt"); if (t) { const x = quote(opc()); t.textContent = x.l.length ? "Total: " + eur(x.tot) : "Encara no hi ha cap partida amb import" } return }
    if (b.dataset.qk === "pdf") return pdfClient();
    d.cli[b.dataset.qk] = b.dataset.v; save(); client();
  });
  hsh.addEventListener("input", e => {
    const t = e.target; if (!t.dataset.qf || !d || !p) return; opc(); d.cli[t.dataset.qf] = t.dataset.qf === "valid" ? Math.max(1, Math.round(num(t.value)) || 30) : t.value; save();
    if (t.dataset.qf === "valid") { const c = document.querySelector('#hshc textarea[data-qf="cond"]'); if (c) c.placeholder = QT[opc().lang].def(opc().valid) }
  });
  async function pdfClient() {
    const o = opc(), x = quote(o), T = QT[o.lang]; if (!x.l.length) return H.toast("Posa preus a les partides primer");
    const [pf, fc] = await Promise.all([PERFIL.get(), H.col("ajust").then(l => l.find(y => y.id === "ajust:factura") || {})]);
    const nl = t => E(t || "").replace(/\n/g, "<br>"), dt = v => new Date(v + "T12:00").toLocaleDateString({ es: "es-ES", ca: "ca-ES", en: "en-GB" }[o.lang], { day: "numeric", month: "long", year: "numeric" });
    const nom = fc.nom || pf.nomComplet || pf.nom || "Pablo Anarte", dades = [fc.nif && `${T.nif} ${fc.nif}`, fc.adreca, pf.email || fc.email, pf.tel || fc.tel, (pf.web || "").replace(/^https?:\/\//, "")].filter(Boolean);
    const td = "padding:7px 0;border-bottom:.5pt solid #ddd;vertical-align:top", cap = c => c === "_fee" ? T.capFee : trd(CT, c, o.lang), pc = v => o.lang === "en" ? v + "%" : v + " %";
    const grups = [...new Set(x.l.map(y => y.cap))].map(c => [c, x.l.filter(y => y.cap === c)]);
    const cos = o.detall === "capitols"
      ? grups.map(([c, l]) => `<tr><td style="${td}">${E(c === "_fee" ? l[0].concepte : cap(c))}</td><td style="${td};text-align:right;white-space:nowrap">${eurL(l.reduce((a, y) => a + y.imp, 0), o.lang)}</td></tr>`).join("")
      : grups.map(([c, l]) => (c === "_fee" ? "" : `<tr><td colspan="2" style="padding:14px 0 4px;font-size:8.5pt;letter-spacing:.12em;text-transform:uppercase;color:#777;font-weight:600">${E(cap(c))}</td></tr>`) + l.map(y => `<tr><td style="${td}">${E(y.concepte)}</td><td style="${td};text-align:right;white-space:nowrap">${eurL(y.imp, o.lang)}</td></tr>`).join("")).join("");
    const fila = (t, v, f) => `<tr><td style="padding:5px 0;${f ? "border-top:1.5pt solid #111;font-weight:700;font-size:13pt;padding-top:9px" : ""}">${t}</td><td style="text-align:right;white-space:nowrap;${f ? "border-top:1.5pt solid #111;font-weight:700;font-size:13pt;padding-top:9px" : ""}">${v}</td></tr>`;
    const avui = H.today(), fins = H.addDays(avui, +o.valid || 30);
    R.pdf(`<div style="font-family:-apple-system,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#111;font-size:10.5pt;line-height:1.45;padding:8mm 6mm">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px"><div><div style="font-size:26pt;font-weight:700;letter-spacing:-.02em">${E(T.tit)}</div><div style="color:#666;margin-top:2px">${E(p.titulo || "")}</div></div>
      <div style="text-align:right;font-size:9.5pt;color:#444"><b style="color:#111;font-size:10.5pt">${E(nom)}</b>${dades.length ? "<br>" + dades.map(nl).join("<br>") : ""}</div></div>
      <table style="margin-top:10mm;border-collapse:collapse;font-size:9.5pt"><tr>${o.per.trim() ? `<td style="padding-right:14mm;vertical-align:top"><div style="color:#777">${E(T.per)}</div><b>${nl(o.per.trim())}</b></td>` : ""}<td style="padding-right:14mm;vertical-align:top"><div style="color:#777">${E(T.proj)}</div><b>${E(p.titulo || "")}</b></td><td style="padding-right:14mm;vertical-align:top"><div style="color:#777">${E(T.data)}</div><b>${E(dt(avui))}</b></td><td style="vertical-align:top"><div style="color:#777">${E(T.fins)}</div><b>${E(dt(fins))}</b></td></tr></table>
      <table style="width:100%;border-collapse:collapse;margin-top:8mm"><tr><th style="text-align:left;font-weight:600;padding:6px 0;border-bottom:1.5pt solid #111">${E(T.conc)}</th><th style="text-align:right;font-weight:600;padding:6px 0;border-bottom:1.5pt solid #111">${E(T.imp)}</th></tr>${cos}</table>
      <table style="width:55%;margin-left:45%;border-collapse:collapse;margin-top:6mm">
        ${x.im || x.iv ? fila(E(T.sub), eurL(x.sub, o.lang)) : ""}
        ${x.im ? fila(`${E(T.impr)} (${pc(num(d.impr ?? 10))})`, eurL(x.im, o.lang)) : ""}
        ${x.iv ? (x.im ? fila(E(T.base), eurL(x.base, o.lang)) : "") + fila(`${E(T.iva)} (${pc(num(d.iva ?? 21))}${x.bIva !== x.base ? " · " + eurL(x.bIva, o.lang) : ""})`, eurL(x.iv, o.lang)) : ""}
        ${fila(E(T.tot), eurL(x.tot, o.lang), 1)}</table>
      ${!o.iva ? `<div style="text-align:right;font-size:9pt;color:#666;margin-top:4px">${E(T.sense)}</div>` : ""}
      <div style="margin-top:12mm;font-size:9.5pt;color:#333"><div style="font-size:8.5pt;letter-spacing:.12em;text-transform:uppercase;color:#777;font-weight:600;margin-bottom:4px">${E(T.cond)}</div>${nl(o.cond.trim() || T.def(o.valid))}</div></div>`, false);
  }

  window.addEventListener("hub-sec", e => { if (e.detail === "pressupost") pinta() });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pinta() });
})();
