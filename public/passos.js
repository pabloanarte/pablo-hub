// Fitxa del projecte: valoració (diners, portfolio, contactes, aprenentatge → nota sobre 10), fee amb modalitat,
// i passos per fase amb barra de progrés. Alguns passos es marquen sols quan el hub ja té la cosa feta (auto).
// Dades al projecte: p.val {diners, portfolio, contactes, aprenentatge} (0–5), p.fee (€), p.feeTipus, p.passos [{id, fase, t, ok, auto}].
window.PAS = (() => {
  const E = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const VAL = [["diners", "Diners"], ["portfolio", "Portfolio"], ["contactes", "Contactes"], ["aprenentatge", "Aprenentatge"]];
  const FEE = ["Factura", "Alta", "Gangster", "Sense fee"]; // «Gangster» = cobrat en negre: hi ha fee, però sense factura ni alta (ni IVA ni IRPF)
  const nota = p => { const v = p.val || {}; const s = VAL.reduce((a, [k]) => a + (+v[k] || 0), 0); return s / 2 }; // 4 × 5 = 20 → /10
  const valorat = p => VAL.some(([k]) => +(p.val || {})[k]);
  const fmtNota = n => String(Math.round(n * 10) / 10).replace(".", ",") + "/10";
  // «1.200,50», «1.000», «1200.5», «200» → número
  const num = v => { let t = String(v || "").replace(/[€\s]/g, ""); if (!t) return NaN; if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); return parseFloat(t) };
  const eur = n => (+n).toLocaleString("ca-ES", { maximumFractionDigits: 2 }) + " €";
  const feeTxt = p => (fixaFee(p), p.feeTipus === "Sense fee" ? "Sense fee" : +p.fee ? eur(p.fee) : "");

  // ---------- plantilles de passos ----------
  // [fase, text, auto]
  const DIR_CURT = [
    ["Desenvolupament", "Guió", "guio"], ["Desenvolupament", "Dossier", "dossier"], ["Desenvolupament", "Referències", "refs"], ["Desenvolupament", "Pressupost", "pres"], ["Desenvolupament", "Finançament i convocatòries", "conv"],
    ["Preproducció", "Desglossament", "desg"], ["Preproducció", "Càsting"], ["Preproducció", "Recce", "recce"], ["Preproducció", "Equip tècnic", "equip"], ["Preproducció", "Guió tècnic", "gt"], ["Preproducció", "Pla de rodatge", "pdr"],
    ["Rodatge", "Fulls de citació", "citacio"], ["Rodatge", "Rodatge fet", "rodat"],
    ["Postproducció", "Muntatge"], ["Postproducció", "Color"], ["Postproducció", "So i mescla"], ["Postproducció", "Música"], ["Postproducció", "Crèdits"], ["Postproducció", "Còpia final"],
    ["Distribució", "Festivals", "festivals"], ["Distribució", "Estrena"]
  ];
  const DIR_VC = [
    ["Preproducció", "Briefing amb l'artista", "brief"], ["Preproducció", "Concepte i tractament"], ["Preproducció", "Referències", "refs"], ["Preproducció", "Dossier", "dossier"], ["Preproducció", "Pressupost", "pres"], ["Preproducció", "Recce", "recce"], ["Preproducció", "Equip tècnic", "equip"], ["Preproducció", "Guió tècnic", "gt"], ["Preproducció", "Pla de rodatge", "pdr"],
    ["Rodatge", "Material confirmat"], ["Rodatge", "Fulls de citació", "citacio"], ["Rodatge", "Rodatge fet", "rodat"],
    ["Postproducció", "Muntatge"], ["Postproducció", "Color"], ["Postproducció", "So i mescla"], ["Postproducció", "Grafisme i crèdits"], ["Postproducció", "Lliurament"],
    ["Finances", "Fee acordat", "fee"], ["Finances", "Factura", "facturat"], ["Finances", "Cobrat", "cobrat"]
  ];
  const EQUIP = [
    ["Preproducció", "Llegir el guió"], ["Preproducció", "Desglossament", "desg"], ["Preproducció", "Pla de rodatge", "pdr"], ["Preproducció", "Reunions de preproducció"],
    ["Rodatge", "Fulls de citació", "citacio"], ["Rodatge", "Rodatge fet", "rodat"],
    ["Finances", "Fee acordat", "fee"], ["Finances", "Factura", "facturat"], ["Finances", "Cobrat", "cobrat"]
  ];
  // les fases anteriors a l'estat del projecte surten fetes (un projecte en postproducció ja ha rodat)
  const ORD = ["Desenvolupament", "Preproducció", "Rodatge", "Postproducció", "Distribució"], ORDE = { "Idea": 0, "Desenvolupament": 0, "Finançament": 0, "Preproducció": 1, "Rodatge": 2, "Postproducció": 3, "Distribució": 4, "Acabat": 5 };
  // ids fixos (t0, t1…): el que es marca abans de desar la plantilla es troba igual en desar-la
  const plantilla = p => (!H.meu(p) ? EQUIP : ["Videoclip", "Publicitat"].includes(p.categoria) ? DIR_VC.filter(x => p.categoria === "Videoclip" || x[2] !== "brief") : DIR_CURT).map(([fase, t, auto], i) => ({ id: "t" + i, fase, t, ...(auto ? { auto } : {}) }));
  const perEstat = (x, p) => p.estado === "Acabat" || ORD.includes(x.fase) && ORD.indexOf(x.fase) < (ORDE[p.estado] ?? 0); // fase ja passada segons l'estat del projecte
  const fixaFee = p => p; // (abans convertia «Gangster» en «Sense fee»; ara Gangster és una modalitat pròpia)
  const llista = p => Array.isArray(p.passos) ? p.passos : plantilla(p);
  const fases = l => [...new Set(l.map(x => x.fase))];

  // ---------- el que el hub ja sap (per als passos automàtics) ----------
  let CTX = null, cT = 0;
  async function ctx(force) {
    if (CTX && !force && Date.now() - cT < 4000) return CTX;
    const T = ["gt", "pdr", "deck", "desg", "ref", "recce", "pres", "feina", "convocatoria", "dev"], ls = await Promise.all(T.map(t => H.col(t).catch(() => [])));
    CTX = Object.fromEntries(T.map((t, i) => [t, ls[i]])); cT = Date.now(); return CTX;
  }
  const suf = p => p.id.split(":")[1];
  const AUTO = {
    guio: (p, c) => ((c.dev.find(x => x.id === "dev:" + suf(p)) || {}).versions || []).some(v => (v.tipus || "Guió") === "Guió" && v.arxiu),
    dossier: (p, c) => c.deck.some(x => x.proyecto === p.id && (x.slides || []).length),
    refs: (p, c) => c.ref.some(x => (x.proyectos || []).includes(p.id)),
    pres: (p, c) => c.pres.some(x => x.id === "pres:" + suf(p) && (x.partides || []).length),
    conv: (p, c) => c.convocatoria.some(x => x.proyecto === p.id && x.estado && x.estado !== "Per presentar" && x.estado !== "Descartat"),
    festivals: (p, c) => c.convocatoria.some(x => x.proyecto === p.id && ["Presentat", "Seleccionat", "Premiat", "Rebutjat"].includes(x.estado)),
    desg: (p, c) => !!p.desg || c.desg.some(x => x.proyecto === p.id),
    recce: (p, c) => c.recce.some(x => x.id === "recce:" + suf(p) && (x.llocs || []).some(l => (l.items || []).length)),
    equip: p => (p.equip || []).length > 0,
    gt: (p, c) => c.gt.some(x => x.proyecto === p.id),
    pdr: (p, c) => c.pdr.some(x => x.proyecto === p.id && (x.dias || []).length),
    citacio: (p, c) => c.pdr.some(x => x.proyecto === p.id && (x.dias || []).some(d => d.citacio)),
    rodat: (p, c) => { const ds = c.pdr.filter(x => x.proyecto === p.id).flatMap(x => (x.dias || []).map(d => d.fecha)).filter(Boolean); return ds.length > 0 && ds.every(d => d < H.today()) },
    brief: p => (p.notes || []).some(n => String(n.text || "").trim().length > 40) || Object.values(p.brief || {}).filter(x => String(x || "").trim()).length >= 3, // ara: alguna nota escrita (pestanya Notes)
    fee: p => !!(p.feeTipus && (p.feeTipus === "Sense fee" || +p.fee)),
    facturat: (p, c) => p.feeTipus === "Sense fee" ? false : c.feina.some(x => x.proyecto === p.id && ["Facturat", "Cobrat"].includes(x.estado)),
    cobrat: (p, c) => p.feeTipus === "Sense fee" ? false : c.feina.some(x => x.proyecto === p.id && x.estado === "Cobrat")
  };
  const fet = (x, p, c) => !!x.ok || perEstat(x, p) || !!(x.auto && c && AUTO[x.auto] && (() => { try { return AUTO[x.auto](p, c) } catch (e) { return false } })());
  // passos que no toquen (p. ex. factura i cobrament si és «Sense fee»)
  const compta = (x, p) => !(p.feeTipus === "Sense fee" && ["facturat", "cobrat"].includes(x.auto)) && !(x.auto === "facturat" && ["Alta", "Gangster"].includes(p.feeTipus));
  function progres(p, c) { fixaFee(p); const l = llista(p).filter(x => compta(x, p)), n = l.filter(x => fet(x, p, c)).length; return { n, tot: l.length, f: l.length ? n / l.length : 0 } }
  // fase on és ara: la primera que no està acabada
  function faseActual(p, c) { const l = llista(p).filter(x => compta(x, p)); return fases(l).find(f => l.filter(x => x.fase === f).some(x => !fet(x, p, c))) || "Acabat" }

  // ---------- targetes (Resum del projecte) ----------
  const obert = {}; // fases plegades/desplegades (per projecte, només en aquesta sessió)
  function cardValora(p, feines) { fixaFee(p);
    const v = p.val || {}, n = nota(p);
    const cob = feines.filter(x => x.proyecto === p.id);
    return `<div class="card pfx"><h3>Valorar<span class="pnota">${valorat(p) ? fmtNota(n) : "—"}</span></h3>
      <div class="pval">${VAL.map(([k, l]) => `<div class="pvr"><span>${l}</span><div class="pvq">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= (+v[k] || 0) ? "on" : ""}" data-pas="val" data-v="${k}" data-i="${i}" aria-label="${l} ${i} de 5" title="${i} de 5"></button>`).join("")}</div></div>`).join("")}</div>
      <h3 style="margin-top:18px">Fee</h3>
      <div class="pfee ${p.feeTipus === "Sense fee" ? "sense" : ""}">${p.feeTipus === "Sense fee" ? "" : `<div class="pfin"><input id="pfee" inputmode="decimal" placeholder="Fee" value="${E(p.fee ? String(p.fee).replace(".", ",") : "")}"><span>€</span></div>`}
        <select id="pfeet" aria-label="Modalitat">${["", ...FEE].map(o => `<option value="${o}" ${o === (p.feeTipus || "") ? "selected" : ""}>${o || "Modalitat…"}</option>`).join("")}</select></div>
      ${p.feeTipus === "Gangster" ? `<small class="em" style="display:block;margin-top:6px;font-size:12px">En negre: sense factura, ni IVA ni IRPF</small>` : ""}
      ${cob.map(x => `<div class="r" data-pas="feina" data-id="${x.id}"><i class="dot" style="background:${{ "Pressupostat": "#8e8e93", "Confirmat": "#0a84ff", "Fet": "#ff9f0a", "Facturat": "#af52de", "Cobrat": "#30b27a" }[x.estado] || "#c7c7cc"}"></i><div class="g"><b>${E(x.titulo || "Cobrament")}</b><small>${E([x.estado, (+x.total || (+x.tarifa || 0) * (+x.jornades || 0)) ? eur(+x.total || (+x.tarifa || 0) * (+x.jornades || 0)) : "", x.factura && "Factura " + x.factura].filter(Boolean).join(" · "))}</small></div></div>`).join("")}
      ${p.feeTipus === "Sense fee" ? "" : `<button class="b2" data-pas="cobra" style="margin-top:10px">+ Cobrament</button>`}</div>`;
  }
  function cardPassos(p, c) { fixaFee(p);
    const l = llista(p), pr = progres(p, c), fs = fases(l), act = faseActual(p, c);
    const oberta = f => obert[p.id + f] ?? f === act;
    return `<div class="card pps" style="grid-column:1/-1"><h3>Passos<span class="ppn">${pr.n}/${pr.tot}</span></h3>
      <div class="pbar big"><i style="width:${Math.round(pr.f * 100)}%;background:${H.progCol(pr.f)}"></i></div>
      ${fs.map(f => { const lf = l.filter(x => x.fase === f), cl = lf.filter(x => compta(x, p)), n = cl.filter(x => fet(x, p, c)).length, ob = oberta(f);
        return `<div class="pfs ${ob ? "ob" : ""}"><button class="pfh" data-pas="fase" data-v="${E(f)}" aria-expanded="${ob}"><span class="pchev">›</span><b>${E(f)}</b><span class="pbar"><i style="width:${cl.length ? Math.round(n / cl.length * 100) : 0}%;background:${H.progCol(cl.length ? n / cl.length : 0)}"></i></span><span class="ppn">${n}/${cl.length}</span></button>
        ${ob ? `<div class="pfb">${lf.length > 1 ? `<label class="ck pall"><input type="checkbox" data-pas="tots" data-v="${E(f)}" ${cl.every(x => fet(x, p, c)) ? "checked" : ""}> Completar tots</label>` : ""}
          ${lf.map(x => { const a = !x.ok && (perEstat(x, p) || x.auto && fet(x, p, c)), no = !compta(x, p); return `<div class="pst ${fet(x, p, c) ? "ok" : ""} ${no ? "no" : ""}"><input type="checkbox" data-pas="ok" data-id="${x.id}" ${fet(x, p, c) ? "checked" : ""} ${a ? "disabled" : ""}><span>${E(x.t)}${a ? ` <small class="pau">${perEstat(x, p) && !x.ok ? (p.estado === "Acabat" ? "projecte acabat" : "fase passada") : "fet al hub"}</small>` : no ? ` <small class="pau">no cal (${E(p.feeTipus === "Sense fee" ? "sense fee" : p.feeTipus)})</small>` : ""}</span><button class="x" data-pas="treu" data-id="${x.id}" title="Treure aquest pas" aria-label="Treure">×</button></div>` }).join("")}
          <div class="row pnou"><input placeholder="Afegir un pas…" data-pas="nou" data-v="${E(f)}"><button class="b2" data-pas="afegeix" data-v="${E(f)}" aria-label="Afegir">+</button></div></div>` : ""}</div>` }).join("")}
      <div class="ls" style="margin-top:10px"><button class="t" data-pas="fasenova">+ Fase</button>${Array.isArray(p.passos) ? `<button class="t" data-pas="reset" style="background:none;color:var(--mut)">Tornar a la plantilla</button>` : ""}</div></div>`;
  }

  // ---------- esdeveniments (dins el Resum) ----------
  function connecta(el, doc, repinta) {
    const fixa = p => { if (!Array.isArray(p.passos)) p.passos = plantilla(p) };
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-pas]"); if (!b || b.tagName === "INPUT" && b.type !== "checkbox") return;
      const k = b.dataset.pas; if (["ok", "tots", "nou"].includes(k)) return; // els checkbox van per «change»
      const p = await doc(); if (!p) return;
      if (k === "val") { const v = p.val = p.val || {}, i = +b.dataset.i; v[b.dataset.v] = v[b.dataset.v] === i ? i - 1 : i; await H.put(p, 1); return repinta() }
      if (k === "fase") { const f = b.dataset.v, c = await ctx(), act = faseActual(p, c); obert[p.id + f] = !(obert[p.id + f] ?? f === act); return repinta() }
      if (k === "treu") { fixa(p); const x = p.passos.find(y => y.id === b.dataset.id); if (x && x.auto && !await H.confirma("Treure aquest pas? Es marca sol quan el fas al hub.")) return; p.passos = p.passos.filter(y => y.id !== b.dataset.id); await H.put(p, 1); return repinta() }
      if (k === "afegeix") { const i = b.parentNode.querySelector("input"), t = i.value.trim(); if (!t) return i.focus(); fixa(p); const f = b.dataset.v, ult = p.passos.map(x => x.fase).lastIndexOf(f); p.passos.splice(ult + 1, 0, { id: uid(), fase: f, t }); await H.put(p, 1); await repinta(); const ni = el.querySelector(`input[data-pas="nou"][data-v="${CSS.escape(f)}"]`); ni && ni.focus(); return }
      if (k === "fasenova") { const f = (await H.pregunta("Nom de la fase nova") || "").trim(); if (!f) return; fixa(p); const t = (await H.pregunta("Primer pas de «" + f + "»") || "").trim() || "Pas"; p.passos.push({ id: uid(), fase: f, t }); obert[p.id + f] = true; await H.put(p, 1); return repinta() }
      if (k === "reset") { if (!await H.confirma("Tornar als passos de la plantilla? Es perdran els passos afegits i el que hagis marcat a mà.")) return; delete p.passos; await H.put(p, 1); return repinta() }
      if (k === "feina") return H.abrir("feina", b.dataset.id);
      if (k === "cobra") {
        const rol = H.rols(p), r = rol.includes("Ajudant de direcció") && !H.meu(p) ? "Ajudant de direcció" : rol.includes("Script") && !H.meu(p) ? "Script" : "Direcció";
        const ja = (await H.col("feina")).filter(x => x.proyecto === p.id), esb = ja.find(x => x.deFee && !x.factura && !["Facturat", "Cobrat"].includes(x.estado));
        if (esb && ja.length === 1) return H.abrir("feina", esb.id); // ja hi ha l'esborrany del fee: s'obre aquest
        const falta = Math.round(((+p.fee || 0) - ja.reduce((a, x) => a + (+x.total || 0), 0)) * 100) / 100; // un cobrament més: només el que falta del fee (si no, el fee es doblaria)
        const d = { id: H.uid("feina"), titulo: p.titulo || "", rol: r, estado: "Confirmat", proyecto: p.id, ...(falta > 0 ? { total: falta } : {}), ...(p.feeTipus ? { notas: "Modalitat: " + p.feeTipus } : {}), ...(p.feeTipus === "Gangster" ? { iva: 0, irpf: 0 } : {}) };
        await H.put(d, 1); H.toast("Cobrament creat a Diners"); repinta(); return H.abrir("feina", d.id);
      }
    });
    el.addEventListener("change", async e => {
      const t = e.target; if (!t.dataset.pas && t.id !== "pfee" && t.id !== "pfeet") return;
      const p = await doc(); if (!p) return;
      if (t.id === "pfee") { const n = num(t.value); p.fee = isNaN(n) ? "" : n; await H.put(p, 1); if (window.FAC) await FAC.feeAFeina(p); return repinta() } // esborrany de factura a Diners (factura.js)
      if (t.id === "pfeet") { p.feeTipus = t.value; await H.put(p, 1); if (window.FAC) await FAC.feeAFeina(p); return repinta() }
      if (t.dataset.pas === "ok") { fixa(p); const x = p.passos.find(y => y.id === t.dataset.id); if (x) x.ok = t.checked; await H.put(p, 1); return repinta() }
      if (t.dataset.pas === "tots") { fixa(p); const c = await ctx(); p.passos.filter(x => x.fase === t.dataset.v).forEach(x => { if (t.checked) x.ok = true; else if (!(x.auto && fet({ auto: x.auto }, p, c))) x.ok = false }); await H.put(p, 1); return repinta() }
    });
    el.addEventListener("keydown", e => { const t = e.target; if (t.dataset && t.dataset.pas === "nou" && e.key === "Enter") { e.preventDefault(); t.parentNode.querySelector('[data-pas="afegeix"]').click() } });
  }
  return { VAL, FEE, nota, valorat, fmtNota, feeTxt, eur, llista, plantilla, progres, faseActual, ctx, fet, cardValora, cardPassos, connecta };
})();
