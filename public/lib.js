// Herramientas comunes para las secciones del hub (todo dentro de window.H para no chocar con contactos.js).
// Una sección nueva normalmente solo necesita H.coleccion({...}) con su lista de campos.
window.H = (() => {
  const E = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  // Pujades grans (arxius o JSON de més de 300 KB): amb XMLHttpRequest per veure el progrés a la barra de baix (PUJ)
  const api = (m, p, b) => {
    const blob = b instanceof Blob, cos = b === undefined ? undefined : blob ? b : JSON.stringify(b), mida = cos == null ? 0 : blob ? cos.size : cos.length, ct = blob ? (b.type || "application/octet-stream") : "application/json";
    const pr = mida > 300 * 1024 && m !== "GET" ? apiXHR(m, p, cos, ct, mida, blob ? decodeURIComponent((p.match(/[?&]nombre=([^&]*)/) || [])[1] || b.name || "") : (b && (b.nom || b.nombre)) || "")
      : fetch("/api/" + p, { method: m, headers: { "content-type": ct }, body: cos }).then(async r => { if (r.status === 401) { location.reload(); throw 0 } const d = await r.json().catch(() => ({})); if (!r.ok) throw d; return d });
    // un arxiu triat per Pablo (input, arrossegat o enganxat) dins d'un projecte queda també a la pestanya Arxius
    if (m === "POST" && /^archivo\?/.test(p) && blob && USR.has(b)) pr.then(a => registraArxiu(a, { nombre: b.name })).catch(() => { });
    return pr;
  };
  // ---------- arxius de Pablo → Arxius del projecte (16 des. 2026) ----------
  const USR = new WeakSet();
  const marca = fs => { for (const f of fs || []) try { USR.add(f) } catch (e) { } };
  document.addEventListener("change", e => { const t = e.target; if (t && t.type === "file" && t.files) marca(t.files) }, true);
  document.addEventListener("drop", e => { if (e.dataTransfer && e.dataTransfer.files) marca(e.dataTransfer.files) }, true);
  document.addEventListener("paste", e => { if (e.clipboardData && e.clipboardData.files) marca(e.clipboardData.files) }, true);
  const esUsuari = f => !!f && USR.has(f);
  // o = {nombre, de}; només amb un projecte obert (no «Sense projecte») i fora de la mateixa pestanya Arxius (ja ho fa ella)
  async function registraArxiu(a, o = {}) {
    try {
      const pj = pj0(); if (!a || !a.id || !pj || pj === "-" || (window.HUB && HUB.mode && HUB.mode() === "arxius")) return;
      const p = (await col("proyecto")).find(x => x.id === pj); if (!p) return;
      const l = p.archivos || []; if (l.some(x => x.id === a.id)) return;
      const de = o.de || ((document.querySelector("#subnav .ptabs .on") || {}).textContent || "").trim();
      p.archivos = l.concat({ id: a.id, nombre: o.nombre || a.nombre || "Arxiu", tipo: a.tipo || "", size: a.size || 0, data: today(), de, auto: 1 });
      await put(p, 1);
    } catch (e) { }
  }
  const PUJ = (() => {
    const l = new Map(); let el = null, tAmaga = 0;
    const fmt = n => n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
    const temps = s => s < 60 ? Math.max(1, Math.round(s)) + " s" : Math.floor(s / 60) + " min " + String(Math.round(s % 60)).padStart(2, "0") + " s";
    function pinta() {
      const vius = [...l.values()].filter(x => !x.fet);
      if (!vius.length) { clearTimeout(tAmaga); tAmaga = setTimeout(() => { if (el && ![...l.values()].some(x => !x.fet)) { el.classList.remove("on"); l.clear() } }, 700); if (el) { el.querySelector("i").style.width = "100%"; el.querySelector("span").textContent = "Pujat" } return }
      if (!vius.some(x => Date.now() - x.t0 > 350)) return; // les ràpides no la mostren
      if (!el) { el = document.createElement("div"); el.id = "hpuj"; el.setAttribute("role", "status"); el.innerHTML = `<span></span><b><i></i></b>`; document.body.appendChild(el) }
      clearTimeout(tAmaga);
      const tot = vius.reduce((a, x) => a + x.tot, 0), fet = vius.reduce((a, x) => a + x.fet0, 0), pc = tot ? fet / tot : 0, t = Math.min(...vius.map(x => x.t0)), seg = (Date.now() - t) / 1000, vel = fet / Math.max(.3, seg), queda = vel > 0 ? (tot - fet) / vel : 0;
      const nom = vius.length > 1 ? vius.length + " arxius" : "«" + (vius[0].nom || "arxiu").replace(/^(.{28}).+(\.\w+)$/, "$1…$2") + "»";
      el.querySelector("span").textContent = `Pujant ${nom} · ${Math.floor(pc * 100)} % · ${fmt(fet)} de ${fmt(tot)}${pc < .99 && seg > 1.5 && fet > 0 ? " · queden " + temps(queda) : pc >= .99 ? " · acabant…" : ""}`;
      el.querySelector("i").style.width = (pc * 100).toFixed(1) + "%"; el.classList.add("on");
    }
    return { nou(nom, tot) { const k = Symbol(); l.set(k, { nom, tot, fet0: 0, t0: Date.now() }); setTimeout(pinta, 360); return { prog(n) { const x = l.get(k); if (x) { x.fet0 = n; pinta() } }, fi() { const x = l.get(k); if (x) { x.fet = 1; x.fet0 = x.tot } pinta() } } } };
  })();
  function apiXHR(m, p, cos, ct, mida, nom) {
    return new Promise((ok, ko) => {
      const x = new XMLHttpRequest(), pr = PUJ.nou(nom, mida);
      x.open(m, "/api/" + p); x.setRequestHeader("content-type", ct);
      x.upload.onprogress = e => pr.prog(e.loaded);
      x.onload = () => { pr.fi(); if (x.status === 401) { location.reload(); return ko(0) } let d = {}; try { d = JSON.parse(x.responseText || "{}") } catch (e) { } (x.status >= 200 && x.status < 300 ? ok : ko)(d) };
      x.onerror = () => { pr.fi(); ko({ error: "Sense connexió", offline: 1 }) };
      x.onabort = () => { pr.fi(); ko({ error: "Cancel·lat" }) };
      x.send(cos);
    });
  }
  const pujCss = document.createElement("style");
  pujCss.textContent = `#hpuj{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translate(-50%,12px);opacity:0;pointer-events:none;z-index:9500;min-width:240px;max-width:min(460px,calc(100vw - 32px));padding:9px 14px 10px;border-radius:14px;background:var(--lgBgT,rgba(30,30,32,.86));color:var(--ink,#fff);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);box-shadow:var(--lgSh,0 0 0 .5px rgba(255,255,255,.2)),0 8px 28px rgba(0,0,0,.18);font-size:12px;font-weight:500;transition:opacity .25s,transform .3s cubic-bezier(.2,.9,.3,1)}
  #hpuj.on{opacity:1;transform:translate(-50%,0)}#hpuj span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
  #hpuj b{display:block;height:4px;border-radius:2px;background:var(--fill,rgba(127,127,127,.25));margin-top:7px;overflow:hidden}#hpuj i{display:block;height:100%;width:0;border-radius:2px;background:var(--tint,#007aff);transition:width .2s}
  @media(max-width:760px){#hpuj{bottom:calc(96px + env(safe-area-inset-bottom))}}`;
  document.head.appendChild(pujCss);
  const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = new Date(s + "T12:00"); d.setDate(d.getDate() + n); return iso(d) };
  const fecha = (s, largo) => s ? new Date(s + "T12:00").toLocaleDateString("ca-ES", largo ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" }) : "";
  const uid = t => t + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const valors = o => o == null ? "" : typeof o === "object" ? Object.entries(o).filter(([k]) => !["id", "img", "thumb", "url", "ord"].includes(k) && k[0] !== "_").map(([, v]) => valors(v)).join(" ") : String(o);
  const url = u => u ? (/^https?:/.test(u) ? u : "https://" + u) : "";

  // ---------- datos ----------
  const cache = {}, subs = [];
  const pend = {};
  // Valors antics en castellà → català (es tradueixen un sol cop i es desen)
  const MIG = {"Pendiente":"Pendent","Contactado":"Contactat","Respondió":"Ha respost","Reunión":"Reunió","Descartado":"Descartat","Manager":"Mànager","Publicidad":"Publicitat","Largometraje: Días de Sal":"Llargmetratge: Días de Sal","Largometraje: La Última Noche":"Llargmetratge: La Última Noche","Distribución de cortos":"Distribució de curts","Largo":"Llarg","Corto":"Curt","Desarrollo":"Desenvolupament","Financiación":"Finançament","Preproducción":"Preproducció","Rodaje":"Rodatge","Postproducción":"Postproducció","Distribución":"Distribució","Terminado":"Acabat","Por presentar":"Per presentar","Presentado":"Presentat","Seleccionado":"Seleccionat","Rechazado":"Rebutjat","Lab / residencia":"Lab / residència","Historia":"Història","Personaje":"Personatge","Imagen":"Imatge","Negocio":"Negoci","Otra":"Altres","En curso":"En curs","Hecho":"Fet","Guion":"Guió","Producción":"Producció","Casting":"Càsting","Localizaciones":"Localitzacions","Arte":"Art","Vestuario y maquillaje":"Vestuari i maquillatge","Fotografía":"Fotografia","Sonido":"So","Montaje":"Muntatge","Grafismo":"Grafisme","Entregas":"Lliuraments"};
  function migra(d) { let c = 0; for (const f of ["categoria", "estado", "tipo", "etiqueta", "cat", "rol"]) if (typeof d[f] === "string" && MIG[d[f]]) { d[f] = MIG[d[f]]; c = 1 } if (c) put(d) }
  const col = async (t, force) => {
    if (cache[t] && !force) return cache[t];
    return pend[t] || (pend[t] = api("GET", "col/" + t).then(l => { delete pend[t]; l.forEach(migra); return cache[t] = l }, e => { delete pend[t]; throw e }));
  };
  const tipo = d => d.id.split(":")[0];
  let tSave = {};
  function put(d, ya) {
    const l = cache[tipo(d)] || (cache[tipo(d)] = []); if (!l.includes(d)) { const i = l.findIndex(x => x.id === d.id); i >= 0 ? l[i] = d : l.push(d) }
    clearTimeout(tSave[d.id]);
    const go = () => { const { id, ...o } = d; return api("PUT", "doc/" + encodeURIComponent(id), o).then(changed).catch(() => toast("No s'ha pogut desar")) };
    if (ya) { delete pendD[d.id]; return go() } pendD[d.id] = go; tSave[d.id] = setTimeout(() => { delete pendD[d.id]; go() }, 500);
  }
  // en tancar o amagar la pàgina (bloquejar el mòbil, canviar d'app), es desa al moment el que estava esperant
  const pendD = {};
  const buida = () => { for (const id in pendD) { clearTimeout(tSave[id]); const go = pendD[id]; delete pendD[id]; go() } };
  addEventListener("pagehide", buida); document.addEventListener("visibilitychange", () => { if (document.hidden) buida() });
  function del(d) { if (tipo(d) === "convocatoria") (d.carpeta || []).concat(d.poster || []).forEach(x => api("DELETE", "archivo/" + x.id).catch(() => {})); // carpetes de Laboratoris i residències
    const l = cache[tipo(d)] || []; const i = l.indexOf(d); if (i >= 0) l.splice(i, 1); clearTimeout(tSave[d.id]); delete pendD[d.id]; return api("DELETE", "doc/" + encodeURIComponent(d.id)).then(changed) }
  // cada secció es repinta per separat: si una falla, les altres (i feeSync, llorers…) continuen (12 des. 2026)
  const fallo = e => (window.HUB && HUB.fallo ? HUB.fallo(e) : console.error(e));
  const crida = l => l.forEach(f => { try { const r = f(); if (r && typeof r.catch === "function") r.catch(fallo) } catch (e) { fallo(e) } });
  function changed() { crida(subs); crida(fons) }
  // fons = feines de segon pla (comptadors, llorers, tasques automàtiques…): en canviar de secció no es fan al moment sinó quan s'acaba l'animació (13 des. 2026)
  const fons = [];
  const onChange = (f, deFons) => (deFons ? fons : subs).push(f);
  const refrescaContactes = () => { cT = 0; changed() };
  let cT = 0, cC = [];
  async function contactos() { if (Date.now() - cT > 30000) { try { cC = (await api("GET", "all")).contacts; cT = Date.now() } catch (e) { } } return cC }

  // ---------- llistes editables (p. ex. tipus de projecte) ----------
  let LL = null;
  async function llistes() { if (!LL) { const a = await col("ajust"); LL = a.find(x => x.id === "ajust:llistes") || { id: "ajust:llistes" } } return LL }
  const opsDe = c => (c.llista && LL && LL[c.llista]) || c.op;
  function desaLlista(k, l) { LL[k] = l; put(LL, 1) }

  // ---------- interfaz ----------
  const ov = document.createElement("div"); ov.id = "hsh"; ov.hidden = true; ov.innerHTML = '<div class="sheet" id="hshc"></div>'; document.body.appendChild(ov);
  const tst = document.createElement("div"); tst.id = "htoast"; tst.hidden = true; document.body.appendChild(tst);
  let tt, alCerrar;
  function toast(t) { tst.textContent = t; tst.hidden = false; clearTimeout(tt); tt = setTimeout(() => tst.hidden = true, 2600) }
  function sheet(html, onClose) { const c = document.getElementById("hshc"), nova = ov.hidden; c.innerHTML = '<div class="top"><button class="t" data-k="cerrar">Tancar</button></div>' + html; ov.hidden = false; if (nova) { c.scrollTop = 0; ov.scrollTop = 0; requestAnimationFrame(() => { c.scrollTop = 0 }) } alCerrar = onClose; document.body.style.overflow = "hidden" }
  function cerrar() { document.getElementById("hshc").scrollTop = 0; ov.hidden = true; document.body.style.overflow = ""; ed = null; const f = alCerrar; alCerrar = null; f && f() }
  ["input", "change", "click"].forEach(t => ov.addEventListener(t, e => e.stopPropagation())); // que contactos.js no reciba estos eventos
  ov.addEventListener("click", e => { if (e.target === ov || e.target.closest('[data-k="cerrar"]')) cerrar() });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !ov.hidden) cerrar() });

  // ---------- editor de un documento ----------
  // Opció `si: d => bool`: el camp només surt quan torna cert.
  // Tipos de campo: titulo, text, textarea, date, time, number, url, check, pills (opciones), contactos, proyecto, links
  let ed = null; // {campos, doc, extra}
  async function editar(campos, doc, opt = {}) {
    const cs = campos.some(c => c.tipo === "contactos") ? await contactos() : [];
    const ps = campos.some(c => c.tipo === "proyecto") ? await col("proyecto") : [];
    await llistes();
    ed = { campos, doc, opt, editL: ed && ed.doc === doc ? ed.editL : null, nouL: ed && ed.doc === doc ? ed.nouL : null };
    const capH = opt.cap ? await opt.cap(doc) : "";
    const h = campos.map((c, i) => campo(c, doc, cs, ps) + (i === 0 && capH ? capH : "")).join("") +
      (opt.acciones || []).map((a, i) => `<button class="b" style="margin-top:18px" data-k="acc" data-i="${i}">${E(a.l)}</button> `).join("") +
      (opt.extra ? `<div id="hextra">${await opt.extra(doc)}</div>` : "") +
      `<div class="sfoot"><button class="del" data-k="borrar">Eliminar</button><button class="b" data-k="desar">Desar</button></div>`;
    sheet(h, opt.alCerrar);
  }
  function campo(c, d, cs, ps) {
    if (c.si && !c.si(d)) return ""; // camp només per a alguns documents (p. ex. només videoclips)
    const v = d[c.f] ?? "", lb = c.l ? `<label>${E(c.l)}</label>` : "";
    switch (c.tipo) {
      case "titulo": return `<input class="big" data-f="${c.f}" value="${E(v)}" placeholder="${E(c.ph || "Títol")}">`;
      case "textarea": return lb + `<textarea data-f="${c.f}" rows="${c.rows || 5}" placeholder="${E(c.ph || "")}">${E(v)}</textarea>`;
      case "nota": return lb + NOTA.html(c.f, v, c.ph); // editor amb llistes com Notes de l'iPhone (nota.js)
      case "check": return `<label class="ck"><input type="checkbox" data-f="${c.f}" ${v ? "checked" : ""}> ${E(c.l)}</label>`;
      case "pills": {
        if (c.opsDoc && !c.opsDoc(d).length) return c.buit ? lb + `<small style="display:block">${E(c.buit)}</small>` : "";
        const ops = c.opsDoc ? c.opsDoc(d) : opsDe(c), edita = c.llista && ed && ed.editL === c.llista;
        if (edita) return lb + `<div class="seg">${ops.map((o, i) => `<span class="chip">${E(o)} <button data-k="lldel" data-l="${c.llista}" data-i="${i}" title="Eliminar de la llista">×</button></span>`).join("")}</div><div class="row"><input class="pnou" data-l="${c.llista}" data-f="${c.f}" placeholder="Nova opció… (Retorn)"><button class="b2" data-k="llfet">Fet</button></div><small>Treure una opció de la llista no la treu d'on ja estigui posada.</small>`;
        const sel = c.multi ? (Array.isArray(v) ? v : v ? [v] : []) : [v], es = o => sel.includes(o);
        return lb + `<div class="seg">${ops.concat(sel.filter(x => x && !ops.includes(x))).map(o => `<button class="t ${es(o) ? "on" : ""}" data-k="pill" data-f="${c.f}" data-v="${E(o)}"${c.col && c.col[o] && !/^#(8e8e93|c7c7cc)$/i.test(c.col[o]) ? ` style="${es(o) ? `background:${c.col[o]};color:#fff` : ""}"` : ""}>${E(o)}</button>`).join("")}${c.llista ? `<button class="t" data-k="llnou" data-l="${c.llista}" style="background:#fff;border:1px dashed #c7c7cc">+ Altres</button><button class="t" data-k="lled" data-l="${c.llista}" style="background:none;color:#8e8e93">Editar llista</button>` : ""}</div>${c.llista && ed && ed.nouL === c.llista ? `<input class="pnou" data-l="${c.llista}" data-f="${c.f}" placeholder="Nova opció i Retorn" autofocus>` : ""}` + (c.ajuda ? `<small style="display:block;margin-top:6px">${E(c.ajuda)}</small>` : "");
      }
      case "url": return lb + `<div class="row"><input data-f="${c.f}" value="${E(v)}" placeholder="https://"><a class="ln" target="_blank" rel="noopener" href="${E(url(v))}" ${v ? "" : "hidden"}>Obrir</a></div>`;
      case "links": return lb + `<textarea data-f="${c.f}" rows="2" placeholder="Un enllaç per línia">${E(v)}</textarea><div class="ls">${String(v).split("\n").filter(x => x.trim()).map(x => `<a class="ln" target="_blank" rel="noopener" href="${E(url(x.trim()))}">${E(x.trim().replace(/^https?:\/\/(www\.)?/, "").slice(0, 40))}</a>`).join("")}</div>`;
      case "proyecto": return lb + `<select data-f="${c.f}"><option value="">—</option>${ps.filter(p => c.tots || meu(p) || p.id === v).sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "")).map(p => `<option value="${p.id}" ${v === p.id ? "selected" : ""}>${E(p.titulo || "Sense títol")}</option>`).join("")}</select>`;
      case "contactos": {
        const sel = Array.isArray(v) ? v : [], nom = id => (cs.find(x => x.id === id) || {}).nombre || "?";
        return lb + `<div class="ls">${sel.map(id => `<span class="chip">${E(nom(id))} <button data-k="quita" data-f="${c.f}" data-v="${id}">×</button></span>`).join("")}</div>
        <input data-k="pon" data-f="${c.f}" list="hdl-c" placeholder="Afegir contacte…"><datalist id="hdl-c">${cs.map(x => `<option value="${E(x.nombre + (x.persona ? " · " + x.persona : ""))}">`).join("")}</datalist>`;
      }
      case "archivos": {
        const fs = Array.isArray(v) ? v : [], src = a => "/api/archivo/" + a.id;
        const ver = a => /^image\//.test(a.tipo) ? `<a href="${src(a)}" target="_blank"><img src="${src(a)}" alt="" style="max-width:100%;max-height:220px;border-radius:8px;display:block"></a>`
          : /^audio\//.test(a.tipo) ? `<audio controls preload="none" src="${src(a)}" style="width:100%"></audio>`
          : /^video\//.test(a.tipo) ? `<video controls preload="metadata" src="${src(a)}" style="width:100%;max-height:300px;border-radius:8px;background:#000"></video>` : "";
        if (c.unic) { const a = fs[0]; return lb + (a ? `<div class="arch"><img src="${src(a)}" alt="" style="width:auto;height:auto;max-width:100%;max-height:360px;border-radius:8px;display:block"><div class="row"><span class="g"></span><button class="t" data-k="pcanvi">Canviar</button><input type="file" accept="image/*" data-k="sarch" data-f="${c.f}" hidden><button class="t" data-k="qarch" data-f="${c.f}" data-v="${a.id}">Treure</button></div></div>` : `<label class="b2" style="display:inline-flex;align-items:center;justify-content:center;font-size:14px;cursor:pointer">+ Pujar imatge<input type="file" accept="image/*" data-k="sarch" data-f="${c.f}" hidden></label><small style="display:block;margin-top:4px">${E(c.ajuda || "JPG o PNG. Màxim 95 MB.")}</small>`) }
        return lb + fs.map(a => `<div class="arch">${ver(a)}<div class="row"><a class="g" href="${src(a)}" target="_blank" style="text-decoration:none"><b style="font-size:14px">${E(a.nombre)}</b><small>${a.size < 1048576 ? Math.max(1, Math.round(a.size / 1024)) + " KB" : (a.size / 1048576).toFixed(1) + " MB"}</small></a><button class="t" data-k="qarch" data-f="${c.f}" data-v="${a.id}">Treure</button></div></div>`).join("") +
          `<label class="b2" style="display:inline-flex;align-items:center;justify-content:center;margin-top:6px;font-size:14px;cursor:pointer">+ Pujar arxius<input type="file" multiple accept="${E(c.accept || "image/*,audio/*,video/*,.pdf")}" data-k="sarch" data-f="${c.f}" hidden></label><small style="display:block;margin-top:4px">Àudio, vídeo, imatge o PDF. Màxim 95 MB cadascun; per a vídeos més grans, enganxa l'enllaç a Enllaços.</small>`;
      }
      default: return lb + `<input type="${c.tipo || "text"}" data-f="${c.f}" value="${E(v)}" placeholder="${E(c.ph || "")}">`;
    }
  }
  const confirma = (m, o) => H.confirma(m, o); // (H.confirma es defineix al final d'aquest arxiu)
  const box = () => document.getElementById("hshc");
  ov.addEventListener("input", e => {
    const t = e.target, f = t.dataset.f; if (!ed || !f || t.dataset.k) return;
    ed.doc[f] = t.type === "checkbox" ? t.checked : t.classList.contains("hne") ? NOTA.text(t) : t.value;
    if (t.type === "url" || t.closest(".row")) { const a = t.parentNode.querySelector("a"); if (a) { a.href = url(t.value); a.hidden = !t.value } }
    put(ed.doc); ed.opt.cambio && ed.opt.cambio();
  });
  ov.addEventListener("change", async e => {
    const t = e.target;
    if (ed && t.dataset.k === "sarch" && t.files.length) {
      const d = ed.doc, f = t.dataset.f, unic = (ed.campos.find(c => c.f === f) || {}).unic;
      let pujats = 0;
      for (const file of unic ? [t.files[0]] : t.files) {
        if (unic && !/^image\//.test(file.type)) { toast("Ha de ser una imatge"); continue }
        if (file.size > 95 * 1024 * 1024) { toast(file.name + " passa de 95 MB"); continue }
        toast("Pujant " + file.name + "…");
        try { pujats++; const a = await api("POST", "archivo?nombre=" + encodeURIComponent(file.name), file); if (unic) (d[f] || []).forEach(x => api("DELETE", "archivo/" + x.id).catch(() => {})); d[f] = unic ? [a] : (d[f] || []).concat(a) } catch (e) { pujats--; toast(e && e.error === "sin-archivos" ? "Falta activar el magatzem d'arxius a Cloudflare" : e && e.offline ? "Sense connexió: per pujar arxius cal internet" : "No s'ha pogut pujar " + file.name) }
      }
      put(d, 1); if (ed && ed.doc === d) editar(ed.campos, d, ed.opt); if (pujats) toast("Pujat"); return;
    }
    if (!ed || t.dataset.k !== "pon") return;
    const cs = await contactos(), c = cs.find(x => (x.nombre + (x.persona ? " · " + x.persona : "")) === t.value || x.nombre === t.value); if (!c) return;
    const l = ed.doc[t.dataset.f] = (ed.doc[t.dataset.f] || []).filter(x => x !== c.id).concat(c.id); put(ed.doc); editar(ed.campos, ed.doc, ed.opt);
  });
  ov.addEventListener("keydown", e => {
    const t = e.target; if (!ed || !t.classList.contains("pnou") || e.key !== "Enter" || !t.value.trim()) return;
    const c = ed.campos.find(x => x.llista === t.dataset.l), v = t.value.trim(), l = opsDe(c).slice();
    if (!l.includes(v)) l.push(v); desaLlista(t.dataset.l, l);
    if (!ed.editL) { const cm = ed.campos.find(x => x.f === t.dataset.f) || {}, cur = ed.doc[t.dataset.f]; ed.doc[t.dataset.f] = cm.multi ? [...new Set((Array.isArray(cur) ? cur : cur ? [cur] : []).concat(v))] : v } ed.nouL = null; put(ed.doc); changed(); editar(ed.campos, ed.doc, ed.opt);
  });
  ov.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b || !ed) return; const k = b.dataset.k, d = ed.doc;
    if (k === "llnou") { ed.nouL = b.dataset.l; ed.editL = null; await editar(ed.campos, d, ed.opt); const i = box().querySelector(".pnou"); i && i.focus(); return }
    if (k === "lled") { ed.editL = b.dataset.l; ed.nouL = null; return editar(ed.campos, d, ed.opt) }
    if (k === "llfet") { ed.editL = null; return editar(ed.campos, d, ed.opt) }
    if (k === "lldel") { const c = ed.campos.find(x => x.llista === b.dataset.l), l = opsDe(c).slice(); l.splice(+b.dataset.i, 1); desaLlista(b.dataset.l, l); changed(); return editar(ed.campos, d, ed.opt) }
    if (k === "desar") { await put(d, 1); cerrar(); toast("Desat"); return }
    if (k === "pill" && (ed.campos.find(c => c.f === b.dataset.f) || {}).multi) { const l = Array.isArray(d[b.dataset.f]) ? d[b.dataset.f] : d[b.dataset.f] ? [d[b.dataset.f]] : []; d[b.dataset.f] = l.includes(b.dataset.v) ? l.filter(x => x !== b.dataset.v) : l.concat(b.dataset.v); put(d); return editar(ed.campos, d, ed.opt) }
    if (k === "pill") { d[b.dataset.f] = d[b.dataset.f] === b.dataset.v ? "" : b.dataset.v; put(d); editar(ed.campos, d, ed.opt) }
    if (k === "pcanvi") return b.nextElementSibling.click();
    if (k === "qarch" && await confirma("Treure aquest arxiu?")) { api("DELETE", "archivo/" + b.dataset.v).catch(() => {}); d[b.dataset.f] = (d[b.dataset.f] || []).filter(x => x.id !== b.dataset.v); put(d); editar(ed.campos, d, ed.opt) }
    if (k === "quita") { d[b.dataset.f] = (d[b.dataset.f] || []).filter(x => x !== b.dataset.v); put(d); editar(ed.campos, d, ed.opt) }
    if (k === "acc") { await ed.opt.acciones[+b.dataset.i].fn(d); }
    if (k === "borrar" && await confirma("Eliminar «" + ((d.titulo || d.nombre || "").trim() || "aquest element") + "»? No es pot desfer.")) { ed.campos.filter(c => c.tipo === "archivos").forEach(c => (d[c.f] || []).forEach(x => api("DELETE", "archivo/" + x.id).catch(() => {}))); await del(d); cerrar(); toast("Eliminat") }
  });

  // ---------- sección tipo lista (proyectos, reuniones, festivales, brainstorm…) ----------
  // cfg: {sec, tipo, nuevo:"Nueva reunión", tabs:{f, op}, campos, fila:d=>({t,s,c}), orden(a,b), defecto:()=>({}), acciones, extra}
  const reg = {};
  const nou = tipo => reg[tipo] && reg[tipo].nou();
  // projecte obert a Projectes (o "-" = sense projecte); serveix per filtrar les seccions d'un projecte
  const pj = () => window.HUBP ? window.HUBP() : "", pj0 = pj;
  const dePj = d => { const p = pj(); return !p || (p === "-" ? !d.proyecto : d.proyecto === p) };
  let tFons = 0;
  const refresca = () => { crida(subs); clearTimeout(tFons); tFons = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => crida(fons)), 700) };
  async function abrir(tipo, id) { const c = reg[tipo], d = (await col(tipo)).find(x => x.id === id); if (c && d) c.abre(d) }
  // Canviar l'ordre a mà (camp «ord»): arrossegant per la nansa ⠿ o amb ↑ ↓
  let OR = null;
  function ordena(l, cfg, despres) {
    OR = { l, cfg, despres };
    const pinta = () => sheet(`<h2 style="margin-top:4px">Canviar l'ordre</h2><p class="em" style="margin-top:0">Arrossega per la nansa ⠿ o fes servir les fletxes. Es desa sol.</p><div id="ordl">${OR.l.map((d, i) => `<div class="r" data-ix="${i}"><span class="arr" title="Arrossega per canviar l'ordre">⠿</span><div class="g"><b>${E(d.titulo || "Sense títol")}</b><small>${E([d.categoria, d.estado].filter(Boolean).join(" · "))}</small></div><button class="t" data-k="osube" data-i="${i}" ${i ? "" : "disabled"}>↑</button><button class="t" data-k="obaja" data-i="${i}" ${i < OR.l.length - 1 ? "" : "disabled"}>↓</button></div>`).join("")}</div>`, () => { OR = null; despres() });
    OR.pinta = pinta; pinta();
  }
  const desaOrdre = () => { OR.l.forEach((d, i) => { if (d.ord !== i) { d.ord = i; put(d) } }); OR.pinta() };
  (() => { const c = document.getElementById("hshc"); if (!c) return;
    c.addEventListener("click", e => { const b = e.target.closest('[data-k="osube"],[data-k="obaja"]'); if (!b || !OR || b.disabled) return; const i = +b.dataset.i, j = b.dataset.k === "osube" ? i - 1 : i + 1;[OR.l[i], OR.l[j]] = [OR.l[j], OR.l[i]]; desaOrdre() });
    c.addEventListener("pointerdown", e => {
      const h = e.target.closest(".arr"); if (!h || !OR || e.button > 0) return;
      const row = h.closest(".r[data-ix]"); if (!row) return;
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      const from = +row.dataset.ix, altres = [...row.parentElement.querySelectorAll(".r[data-ix]")].filter(r => r !== row);
      let y0 = e.clientY, s0 = c.scrollTop, to = from, yA = e.clientY;
      row.classList.add("arrs");
      const marca = () => { row.style.transform = `translateY(${yA - y0 + c.scrollTop - s0}px)`; to = altres.filter(r => { const b = r.getBoundingClientRect(); return yA > b.top + b.height / 2 }).length; altres.forEach((r, n) => { r.classList.toggle("dst", n === to); r.classList.toggle("dsb", to === altres.length && n === altres.length - 1) }) };
      const mou = ev => { yA = ev.clientY; marca() };
      const roda = setInterval(() => { const v = yA < 90 ? -12 : yA > innerHeight - 70 ? 12 : 0; if (v) { c.scrollBy(0, v); marca() } }, 30);
      const fi = () => { clearInterval(roda); h.removeEventListener("pointermove", mou); h.removeEventListener("pointerup", fi); h.removeEventListener("pointercancel", fi);
        row.classList.remove("arrs"); row.style.transform = ""; altres.forEach(r => r.classList.remove("dst", "dsb"));
        if (to !== from) { OR.l.splice(to, 0, OR.l.splice(from, 1)[0]); desaOrdre() } };
      h.addEventListener("pointermove", mou); h.addEventListener("pointerup", fi); h.addEventListener("pointercancel", fi);
    });
  })();
  // Projectes «meus»: els que dirigeixo o escric (o sense rol posat). Els d'ajudant de direcció o script només surten a «Com a equip».
  const rols = p => Array.isArray(p.rol) ? p.rol : p.rol ? [p.rol] : [];
  const meu = p => { const r = rols(p); return !r.length || r.includes("Direcció") || r.includes("Guió") };
  function coleccion(cfg) {
    const el = document.getElementById("s-" + cfg.sec); let VIS = [], tab = "", tab2 = cfg.tabs2 && cfg.tabs2.sense ? cfg.tabs2.op[0] : "", q = "";
    const en2 = (d, v) => !v || (cfg.tabs2.fn ? cfg.tabs2.fn(d, v) : d[cfg.tabs2.f] === v);
    const opt = d => ({ acciones: cfg.acciones, extra: cfg.extra, cap: cfg.cap, alCerrar: () => { if (!d.titulo && !d.texto && !d.apuntes) del(d); pintar() } });
    async function pintar() {
      if (cfg.pinta) return cfg.pinta(); // la secció es pinta ella mateixa (Brainstorm); coleccion només hi posa la fitxa, nou i la cerca global
      const pj = cfg.perProj && window.HUBP ? window.HUBP() : "";
      const l = (await col(cfg.tipo)).filter(d => !pj || (pj === "-" ? !d.proyecto : d.proyecto === pj));
      const vis = l.filter(d => (!tab || d[cfg.tabs.f] === tab) && (!cfg.tabs2 || en2(d, tab2)) && (!q || valors(d).toLowerCase().includes(q))).sort(cfg.ordenable ? ((a, b) => (a.ord ?? -1) - (b.ord ?? -1) || (cfg.orden ? cfg.orden(a, b) : 0)) : cfg.orden || ((a, b) => (a.titulo || "").localeCompare(b.titulo || "")));
      VIS = cfg.ordenable ? l.filter(d => !cfg.tabs2 || en2(d, tab2)).sort((a, b) => (a.ord ?? -1) - (b.ord ?? -1) || (cfg.orden ? cfg.orden(a, b) : 0)) : vis;
      const lista = cfg.grupos ? cfg.grupos(vis) : [["", vis]];
      await llistes();
      if (cfg.tabs) { const ops = opsDe(cfg.tabs); el.querySelector(".tabsw").innerHTML = `<div class="tabs"><button class="t ${tab ? "" : "on"}" data-k="tab" data-v="">Tots<small></small></button>${ops.map(o => `<button class="t ${tab === o ? "on" : ""}" data-k="tab" data-v="${E(o)}">${E(o)} <small></small></button>`).join("")}</div>` }
      el.querySelectorAll('[data-k="tab"] small').forEach(x => { const v = x.parentNode.dataset.v, l2 = cfg.tabs2 ? l.filter(d => en2(d, tab2)) : l, n = v ? l2.filter(d => d[cfg.tabs.f] === v).length : l2.length; x.textContent = n ? n : "" });
      el.querySelector(".hl").classList.toggle("hlc", !!cfg.cartell); el.querySelector(".hl").innerHTML = vis.length ? lista.filter(g => g[1].length).map(([g, ds]) => (g ? `<h2>${E(g)} <span>${ds.length}</span></h2>` : "") + ds.map(d => { const r = cfg.fila(d); if (cfg.cartell) return `<div class="pcar" data-k="abre" data-id="${d.id}"><div class="pcim">${r.img ? `<img src="${r.img}" alt="" loading="lazy">` : cartellGen(r.t, r.etq)}</div><div class="g"><b><i class="dot" style="background:${r.c || "#c7c7cc"}"></i>${E(r.t || "Sense títol")}</b><small>${E(r.s || "")}</small>${r.meta ? `<div class="pcmeta">${r.meta}</div>` : ""}${r.pie ? r.pie : r.bar != null ? `<div class="pcbt"><div class="pbar" title="${E(r.barT || "")}"><i style="width:${Math.round(r.bar * 100)}%;background:${H.progCol(r.bar)}"></i></div><small class="pcfase">${E(r.barT || "")}</small></div>` : ""}</div></div>`; return `<div class="r" data-k="abre" data-id="${d.id}"><i class="dot" style="background:${r.c || "#c7c7cc"}"></i><div class="g"><b>${E(r.t || "Sense títol")}</b><small>${E(r.s || "")}</small></div></div>` }).join("")).join("") : `<p class="em">Encara no hi ha res. Prem «+ ${E(cfg.nuevo)}» per començar.</p>`;
      if (cfg.cartell) ajustaCartells(el);
    }
    el.innerHTML = `<div class="tabsw"></div>` +
      `${cfg.tabs2 ? `<div class="seg" style="margin:0 0 12px">${cfg.tabs2.sense ? "" : `<button class="t on" data-k="tab2" data-v="">Tots</button>`}${cfg.tabs2.op.map(o => `<button class="t ${o === tab2 ? "on" : ""}" data-k="tab2" data-v="${E(o)}">${E(o)}</button>`).join("")}</div>` : ""}<div class="bar"><input class="hq" placeholder="Cerca…"><span style="flex:1"></span>${cfg.ordenable ? `<button class="b2" data-k="ordena">Canviar l'ordre</button>` : ""}<button class="b" data-k="nuevo">+ ${E(cfg.nuevo)}</button></div><div class="hl"><p class="em">Carregant…</p></div>`;
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-k]"); if (!b) return;
      if (b.dataset.k === "tab") { tab = b.dataset.v; pintar() }
      if (b.dataset.k === "tab2") { tab2 = b.dataset.v; el.querySelectorAll('[data-k="tab2"]').forEach(x => x.classList.toggle("on", x === b)); pintar() }
      if (b.dataset.k === "abre") { const d = (await col(cfg.tipo)).find(x => x.id === b.dataset.id); if (cfg.obre) return cfg.obre(d); if (cfg.desvia && cfg.desvia(d)) return; editar(cfg.campos, d, opt(d)) }
      if (b.dataset.k === "nuevo") nou();
      if (b.dataset.k === "ordena") ordena(VIS.slice(), cfg, pintar);
    });
    function nou() { const pj = cfg.perProj && window.HUBP ? window.HUBP() : ""; const d = Object.assign({ id: uid(cfg.tipo) }, cfg.defecto ? cfg.defecto() : {}, cfg.tabs && tab ? { [cfg.tabs.f]: tab } : {}, cfg.tabs2 && tab2 ? (cfg.tabs2.nou ? cfg.tabs2.nou(tab2) : { [cfg.tabs2.f]: tab2 }) : {}, pj && pj !== "-" ? { proyecto: pj } : {}); put(d, 1); if (cfg.nouObre && cfg.desvia && cfg.desvia(d, 1)) return; editar(cfg.campos, d, opt(d)); setTimeout(() => { const i = box().querySelector("input.big"); i && i.focus() }, 50) }
    el.querySelector(".hq").addEventListener("input", e => { q = e.target.value.toLowerCase(); pintar() });
    reg[cfg.tipo] = { abre: d => (cfg.desvia && cfg.desvia(d)) || editar(cfg.campos, d, opt(d)), nou };
    onChange(() => { if (!el.hidden) pintar() });
    pintar().catch(() => el.querySelector(".hl").innerHTML = `<p class="em">No s'ha pogut carregar.</p>`);
    return { pintar, nou, edita: d => editar(cfg.campos, d, opt(d)) };
  }

  // Lista breve de documentos de otras secciones relacionados con un proyecto (para el "extra" del editor)
  async function relacionados(pid) {
    if (!pid) return "";
    const [r, t, f] = await Promise.all([col("reunion"), col("tarea"), col("convocatoria")]);
    const sec = (n, l, fn) => l.length ? `<h2>${n} <span>${l.length}</span></h2>` + l.map(x => `<div class="m">${fn(x)}</div>`).join("") : "";
    return sec("Reunions", r.filter(x => x.proyecto === pid), x => `${E(fecha(x.fecha))} · ${E(x.titulo || "")}`) +
      sec("Tasques", t.filter(x => x.proyecto === pid && !x.hecha), x => `${x.fecha ? E(fecha(x.fecha)) + " · " : ""}${E(x.titulo || "")}`) +
      sec("Festivals", f.filter(x => x.proyecto === pid), x => `${E(x.titulo || "")}${x.estado ? " · " + E(x.estado) : ""}`);
  }

  // Títols d'un projecte: el principal i els alternatius (p. ex. «Rave Hasta Que Acabe» = «Rave To The Grave»)
  const titols = p => [p && p.titulo, ...String((p && p.altres) || "").split(/[,;\n]/)].map(x => String(x || "").trim()).filter(x => x.length > 2);
  // Projecte que surt en un text (el títol més llarg que hi aparegui, en qualsevol dels seus títols)
  const projecteDe = (ps, text) => { const t = String(text || "").toLowerCase(); let o = null, n = 0; ps.forEach(p => titols(p).forEach(x => { if (x.length > n && t.includes(x.toLowerCase())) { o = p; n = x.length } })); return o };
  // color de les barres de progrés: vermell (0) → groc (meitat) → verd (fet)
  // Cartell automàtic (projectes i laboratoris sense cartell pujat, 4 des. 2026): fons blanc, nom en pal sec gruixut a dalt a l'esquerra
  // i una etiqueta a baix (tipus). `ajustaCartells` hi posa la mida més gran que hi cap sense partir paraules, entre el 10 % i el 19 %
  // de l'amplada del cartell, perquè tots pesin semblant. Cal cridar-la després de pintar (i es crida sola en canviar la mida de la finestra).
  const cartellGen = (t, etq) => `<div class="lbgen"><p class="lbgt">${E(t || "Sense títol")}</p>${etq ? `<div class="lbgk">${E(etq)}</div>` : ""}</div>`;
  const ETQ = { Llarg: "Llargmetratge", Curt: "Curtmetratge", Videoclip: "Videoclip", Publicitat: "Publicitat" };
  const etqProj = p => ETQ[p && p.categoria] || (p && p.categoria) || "";
  const cvA = document.createElement("canvas").getContext("2d");
  function ajustaCartells(root) {
    (root || document).querySelectorAll(".lbgen").forEach(g => { const t = g.querySelector(".lbgt"), k = g.querySelector(".lbgk"), W = g.clientWidth; if (!W || !t) return;
      const pd = W * .09; g.style.padding = `${pd}px ${pd}px ${pd * .8}px`; if (k) { k.style.fontSize = Math.max(8, W * .048) + "px"; k.style.paddingTop = W * .035 + "px" }
      const w = W - 2 * pd, mx = W * .19, mn = W * .1, ff = getComputedStyle(t).fontFamily, ws = (t.textContent || "").split(/\s+/).filter(Boolean);
      const ample = m => { cvA.font = `800 ${m}px ${ff}`; return Math.max(0, ...ws.map(x => cvA.measureText(x).width - x.length * m * .045)) };
      let lo = mn, hi = mx; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; t.style.fontSize = m + "px"; (ample(m) <= w && t.scrollHeight <= t.clientHeight + 1) ? lo = m : hi = m }
      t.style.fontSize = lo + "px" });
  }
  { let tm; addEventListener("resize", () => { clearTimeout(tm); tm = setTimeout(() => ajustaCartells(), 120) }) }
  // qualsevol cartell automàtic nou que aparegui (Resum del projecte, llistes…) s'ajusta sol al fotograma següent
  { let rq = 0; new MutationObserver(ms => { if (rq || !ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains("lbgen") || n.querySelector(".lbgen"))))) return;
    rq = requestAnimationFrame(() => { rq = 0; ajustaCartells() }) }).observe(document.documentElement, { childList: true, subtree: true }) }
  const progCol = f => { f = Math.max(0, Math.min(1, +f || 0)); return `hsl(${Math.round(f * 130)} ${f > .45 && f < .7 ? 85 : 70}% ${f > .35 && f < .65 ? 48 : 46}%)` };
  return { esUsuari, registraArxiu, cartellGen, ajustaCartells, etqProj, progCol, meu, rols, pj, dePj, nou, refresca, titols, projecteDe, valors, refrescaContactes, llistes, opsDe, MIG, E, api, today, addDays, fecha, uid, url, col, put, del, contactos, onChange, toast, sheet, cerrar, editar, coleccion, abrir, relacionados };
})();

// Departaments de rodatge (ordre de crèdits): els fan servir l'equip del projecte i Gent → Equip i repartiment.
(() => {
  // Ordre de crèdits per departaments: repartiment, direcció (amb guió, ajudantia, script i coach), producció,
  // fotografia (amb càmera, DIT, elèctrics i grip), art, vestuari, maquillatge, so, postproducció, càsting i foto fixa.
  // Cada regla és [rang, departament, patró]; es comproven primer les més concretes.
  const DEPT = [
    [80, "Càsting", /c[aà]sting|direct\w* de reparto|director\w* de repartiment/i],
    [14, "Coach", /coach|entrenador\w*|preparador\w* d|actoral|direcci[oó]n? d['’e ]+a?actor|director\w* d['’e ]+a?actor/i],
    [12, "Ajudants de direcció", /ajudan\w* de direcci|ayudant\w* de direcci|asistent\w* de direcci|assistent\w* de direcci|auxiliar\w* de direcci|ayte\.? (de )?direcci|assistant director|\b[12](st|nd|r|er)?\.?\s?ad\b|\bad\b|meritori\w* de direcci/i],
    [13, "Script", /\bscript|continu[iï]tat|continuidad|continuity|scripta/i],
    [30, "Fotografia", /direcci[oó]n? de fotograf|director\w* de fotograf|\bdop\b|\bd\.o\.p\b|cinematograph|director of photography|director\w* de foto\b|dir\.? (de )?fotograf|\bd\.?f\.?$|\bdf\b/i],
    [72, "Postproducció", /compositing|composicio digital|\bvfx\b|\bsfx\b|efectes|efectos|visual effects/i],
    [40, "Art", /direcci[oó] d['’ ]?art|direcci[oó]n de arte|director\w* (de |d['’])?art|direccion artistica|direcci[oó] art[ií]stica|art director|disseny de producci|dise[ñn]\w* de producci|production design|set design/i],
    [41, "Art", /ajudant\w* d['’ ]?art|ayudante de arte|art assistant|atrezz|attrezz|ambientaci|props|decora/i],
    [74, "Postproducció", /postproducci\w* de so|post-?producci\w* de so|muntatge de so|montaje de sonido|edicio\w* de so|editor\w* de so|editor de sonido|sound editor|di[aà]legs|di[aá]logos|dialog/i],
    [60, "So", /sound mixer/i],
    [75, "Postproducció", /mescla|mezcla|\bmix/i],
    [73, "Postproducció", /supervisi[oó] sonora|sound design|dise[ñn]o de sonido|disseny de so|sound supervisor/i],
    [61, "So", /perchista|\bboom|microfonist/i],
    [60, "So", /so directe|sonido directo|sonidista|sound recordist|location sound|t[eè]cnic de so|t[eé]cnico de sonido|\bso\b|\bsonido\b|\bsound\b/i],
    [76, "Postproducció", /m[uú]sica|banda sonora|composi|composer|\bscore|soundtrack/i],
    [71, "Color", /colou?ri|\bcolou?r\b|etalona|grading/i],
    [72, "Postproducció", /postproducci|post-?producci/i],
    [77, "Postproducció", /grafi|graphics|t[ií]tols|t[ií]tulos|motion/i],
    [70, "Muntatge", /muntat|montaje|montador|\beditor|editing|editat|edicio/i],
    [34, "Fotografia", /\bdit\b|data wrangler|data manager|digital imaging|video ?assist/i],
    [35, "Fotografia", /ronin|steadicam|gimbal|dron/i],
    [32, "Fotografia", /\b1\s?(st|º|ª|o|a|r|er)?\.?\s?ac\b|primer\w* ajudant\w* de c[aà]mera|\b1\w*\.? (ajudant|ayudant|asistent|assistent)\w* de c|primer ayudante de c[aá]mara|foquista|focus puller|first assistant camera/i],
    [33, "Fotografia", /\b2\s?(nd|º|ª|o|a|n)?\.?\s?ac\b|^ac$|(aux|ayte)\.? (de )?c[aá]m|ajudant\w* de c[aà]mera|ayudante de c[aá]mara|auxiliar\w* de c[aà]mera|auxiliar de c[aá]mara|camera assistant|clapper|loader/i],
    [31, "Fotografia", /operador\w* de c[aàá]m|camera operator|c[aà]mera\b|c[aá]mara\b/i],
    [36, "Fotografia", /gaffer|best boy|cap d['’ ]?el[eè]ctrics|jef\w* de el[eé]ctric/i],
    [37, "Fotografia", /el[eéè]ctri|spark|electrician|il·luminaci|iluminaci/i],
    [38, "Fotografia", /\bgrip|maquinista|key grip/i],
    [21, "Producció", /cap de producci|jef\w* de producci|production manager|line producer|director\w* de producci/i],
    [22, "Producció", /ajudant\w* de producci|ayudante de producci|auxiliar\w* de producci|asistent\w* de producci|\bpa\b|production assistant|key set|runner|catering|meritori|localitzaci|localizaci|location|coordinad\w* de producci/i],
    [20, "Producció", /product\w* executi|productor\w* ejecutiv|executive producer|\bproduc|produït|produced|production company/i],
    [50, "Vestuari", /vestuari|vestuario|figurinist|stylist|estilis|fashion|wardrobe|costume|sastr/i],
    [55, "Maquillatge", /maquilla|\bmua\b|muah|make-?up|perruqueri|peluquer|\bhair\b|caracteri[tz]/i],
    [85, "Foto fixa", /foto fixa|foto fija|still|\bphoto\b|fot[oò]graf\w* (de rodatge|fixa|fija|del rodaje)|making.?of|\bbts\b|behind the scenes|^fotograf\w*$|^photograph\w*$/i],
    [11, "Direcció", /gui[oó]n?(?![a-z])|guionista|screenplay|written|writer|escrit|idea original/i],
    [10, "Direcció", /direcci[oó]|direcci[oó]n|director|directora|dirigi|directed|creative direction/i],
    [0, "Repartiment", /repartiment|reparto|\bcast\b|actor|actress|actriu|actriz|int[eè]rpret|talent|protagonist|figuraci|\bextras?\b/i]
  ];
  // un rol com «Director i guionista» es parteix i compta la part més amunt de la llista
  const regla = r => { let m = null; String(r || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+(?:i|y|and)\s+|\s*[&\/,+]\s*/i).filter(Boolean).forEach(t => { const d = DEPT.find(x => x[2].test(t)); if (d && (!m || d[0] < m[0])) m = d }); return m };
  const rangRol = r => { const d = regla(r); return d ? d[0] : 99 };
  const deptDe = r => { const d = regla(r); return d ? d[1] : "Altres" };
  H.rangRol = rangRol; H.deptDe = deptDe;
})();

// ---------- Diàlegs propis (en lloc dels de l'Apple: confirm i prompt) ----------
// H.confirma("Eliminar aquest dossier? No es pot desfer.") → Promise<true|false>
// H.pregunta("Nom de la fase nova", "valor inicial") → Promise<text|null>
// La primera frase (fins a «?» o «.») fa de títol i la resta de detall. El botó porta el verb de la pregunta.
(() => {
  const E = H.E;
  const VERB = { eliminar: "Eliminar", esborrar: "Esborrar", treure: "Treure", desconnectar: "Desconnectar", restaurar: "Restaurar", refer: "Refer", substituir: "Substituir", sortir: "Sortir", "cancel·lar": "Sí, cancel·lar", tornar: "Tornar-hi", actualitzar: "Actualitzar" };
  const PERILL = /^(eliminar|esborrar|treure|desconnectar|sortir sense)/i;
  const parteix = m => { m = String(m || "").trim(); const fr = m.match(/[^?.]+[?.]+|[^?.]+$/g) || [m]; let i = fr.findIndex(x => /\?\s*$/.test(x)); if (i < 0) i = 0; const t = fr[i].trim(), d = fr.filter((_, k) => k !== i).join("").trim(); return [t, d] }; // la pregunta fa de títol
  let obert = null;
  function dialeg(msg, o) {
    if (obert) obert.tanca(o.camp != null ? null : false);
    return new Promise(ok => {
      const [tit, det] = parteix(msg), v = (tit.match(/^[\p{L}·]+/u) || [""])[0].toLowerCase();
      const perill = o.perill ?? PERILL.test(tit), okL = o.ok || (o.camp != null ? "D'acord" : VERB[v] || (/\bvols\b|continuar\?$/i.test(msg) ? "Sí" : "Continuar"));
      const el = document.createElement("div"); el.className = "hdlg"; el.setAttribute("role", "presentation");
      el.innerHTML = `<div class="hdlgc" role="${o.camp != null ? "dialog" : "alertdialog"}" aria-modal="true" aria-labelledby="hdlgt"><b id="hdlgt">${E(tit).replace(/\n/g, "<br>")}</b>${det ? `<p>${E(det).replace(/\n/g, "<br>")}</p>` : ""}
        ${o.camp != null ? `<input class="hdlgi" value="${E(o.camp)}" placeholder="${E(o.ph || "")}" autocomplete="off">` : ""}
        <div class="hdlgb">${o.sol ? "" : `<button class="b2" data-d="no">${E(o.no || (okL === "Sí, cancel·lar" ? "No" : "Cancel·lar"))}</button>`}<button class="b ${perill ? "hdlgx" : ""}" data-d="si">${E(okL)}</button></div></div>`;
      const abans = document.activeElement;
      const tanca = r => { if (!obert || obert.el !== el) return; obert = null; document.removeEventListener("keydown", tecla, true); el.classList.add("fora"); setTimeout(() => el.remove(), 160); try { abans && abans.focus && abans.focus({ preventScroll: true }) } catch (e) { } ok(r) };
      const resultat = si => o.camp != null ? (si ? el.querySelector(".hdlgi").value : null) : !!si;
      const tecla = e => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); tanca(resultat(false)) }
        else if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); tanca(resultat(document.activeElement && document.activeElement.dataset.d === "no" ? false : true)) }
        else if (e.key === "Tab") { const f = [...el.querySelectorAll("input,button")], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus() }
      };
      el.addEventListener("click", e => { e.stopPropagation(); const b = e.target.closest("[data-d]"); if (b) tanca(resultat(b.dataset.d === "si")); else if (e.target === el) tanca(resultat(false)) });
      ["input", "change", "pointerdown", "mousedown"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
      document.body.appendChild(el); obert = { el, tanca };
      document.addEventListener("keydown", tecla, true);
      requestAnimationFrame(() => { const i = el.querySelector(".hdlgi"); if (i) { i.focus(); i.select() } else el.querySelector('[data-d="si"]').focus() });
    });
  }
  H.confirma = (msg, o) => dialeg(msg, o || {});
  H.pregunta = (msg, def, o) => dialeg(msg, Object.assign({ camp: def == null ? "" : def }, o || {}));
  H.avisa = (msg, o) => dialeg(msg, Object.assign({ sol: 1, ok: "D'acord", perill: false }, o || {}));
})();

// ---------- Desplegable propi ----------
// Tots els <select> del hub (també els que es pinten després) mantenen el seu aspecte, però en obrir-los surt
// una llista pròpia en lloc de la de l'Apple. El <select> continua sent el que guarda el valor: en triar, rep
// «input» i «change» com sempre, i el codi de cada secció no canvia. Un <select data-natiu> fa servir el natiu.
(() => {
  const E = H.E;
  let pop = null, sel = null, act = -1, cerca = "", tCerca = 0, tObre = 0;
  const util = s => s && s.tagName === "SELECT" && !s.multiple && !(s.size > 1) && !s.hasAttribute("data-natiu") && !s.disabled;
  const opcions = () => [...sel.options];
  function tanca(torna) {
    if (!pop) return; const p = pop, s = sel; pop = null; sel = null; act = -1;
    p.classList.add("fora"); setTimeout(() => p.remove(), 120);
    s && s.classList.remove("hselon"); removeEventListener("resize", fora); document.removeEventListener("scroll", foraScroll, true);
    if (torna && s) try { s.focus({ preventScroll: true }) } catch (e) { }
  }
  const fora = () => tanca(false);
  const foraScroll = e => { if (!pop || pop.contains(e.target) || Date.now() - tObre < 250) return; const t = e.target; if (t === document || t === document.documentElement || t === document.body || t.contains && sel && t.contains(sel)) tanca(false) }; // només si es mou el que té el desplegable
  function pinta() {
    const ops = opcions(); let h = "", grup = null;
    ops.forEach((o, i) => {
      const g = o.parentElement && o.parentElement.tagName === "OPTGROUP" ? o.parentElement : null;
      if (g !== grup) { grup = g; if (g) h += `<div class="hselg">${E(g.label)}</div>` }
      if (o.hidden) return;
      const buit = o.value === "" && i === 0 && /…$|^—$|^-+$/.test(o.text.trim());
      h += `<div class="hselo${o.selected && !buit ? " on" : ""}${o.disabled || g && g.disabled ? " off" : ""}${buit ? " buit" : ""}" role="option" data-i="${i}" aria-selected="${o.selected}"${o.style.color ? ` style="--oc:${E(o.style.color)}"` : ""}><i>${o.selected && !buit ? "✓" : ""}</i><span>${E(o.text) || "&nbsp;"}</span></div>`;
    });
    pop.innerHTML = h || `<div class="hselg">Sense opcions</div>`;
  }
  function posa() {
    const r = sel.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, w = Math.max(r.width, 180);
    pop.style.minWidth = w + "px"; pop.style.maxWidth = Math.max(w, Math.min(420, vw - 16)) + "px";
    const ph = Math.min(pop.scrollHeight, 340), sota = vh - r.bottom - 8, sobre = r.top - 8;
    const amunt = sota < Math.min(ph, 220) && sobre > sota;
    pop.style.maxHeight = Math.max(120, Math.min(340, amunt ? sobre : sota)) + "px";
    pop.style.top = (amunt ? Math.max(8, r.top - Math.min(ph, sobre) - 4) : r.bottom + 4) + "px";
    pop.style.left = Math.max(8, Math.min(r.left, vw - pop.offsetWidth - 8)) + "px";
    pop.classList.toggle("amunt", amunt);
  }
  function marca(i, vista) {
    act = i; pop.querySelectorAll(".hselo").forEach(x => x.classList.toggle("act", +x.dataset.i === i));
    const x = pop.querySelector(`.hselo[data-i="${i}"]`); if (x && vista) { const t = x.offsetTop, b = t + x.offsetHeight; if (t < pop.scrollTop) pop.scrollTop = t - 5; else if (b > pop.scrollTop + pop.clientHeight) pop.scrollTop = b - pop.clientHeight + 5 } // sense scrollIntoView, que mouria la pàgina
  }
  function obre(s) {
    if (pop && sel === s) return tanca(true); tanca(false);
    sel = s; tObre = Date.now(); pop = document.createElement("div"); pop.className = "hsel"; pop.setAttribute("role", "listbox");
    if (s.closest(".ehd")) pop.classList.add("fosc");
    pinta(); document.body.appendChild(pop); posa(); s.classList.add("hselon");
    marca(s.selectedIndex, true);
    addEventListener("resize", fora); document.addEventListener("scroll", foraScroll, true);
    const vigila = () => { if (!pop || sel !== s) return; if (!s.isConnected || s.disabled || !s.getClientRects().length) return tanca(false); requestAnimationFrame(vigila) }; requestAnimationFrame(vigila); // si el <select> desapareix (la pàgina es torna a pintar), fora
  }
  addEventListener("hub-sec", () => tanca(false));
  function tria(i) {
    const s = sel, o = s && s.options[i]; if (!o || o.disabled) return;
    const canvi = s.selectedIndex !== i; tanca(true);
    if (canvi) { s.selectedIndex = i; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })) }
  }
  const valids = () => opcions().map((o, i) => [o, i]).filter(([o]) => !o.disabled && !o.hidden).map(x => x[1]);
  // obrir: ratolí (mousedown) i dit (touchend, sense haver arrossegat)
  document.addEventListener("mousedown", e => { const s = e.target.closest && e.target.closest("select"); if (!util(s) || e.button !== 0) return; e.preventDefault(); try { s.focus({ preventScroll: true }) } catch (er) { } obre(s) }, true);
  let tx = 0, ty = 0;
  document.addEventListener("touchstart", e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY }, { capture: true, passive: true });
  document.addEventListener("touchend", e => { const s = e.target.closest && e.target.closest("select"); if (!util(s)) return; const t = e.changedTouches[0]; if (Math.abs(t.clientX - tx) > 10 || Math.abs(t.clientY - ty) > 10) return; e.preventDefault(); obre(s) }, { capture: true, passive: false });
  document.addEventListener("click", e => { if (pop && !pop.contains(e.target) && !(e.target.closest && e.target.closest("select") === sel)) tanca(false) }, true);
  // tocar fora només tanca la llista (com la nativa): el clic que ve després no arriba al que hi ha a sota
  let menja = 0;
  document.addEventListener("pointerdown", e => { if (pop && !pop.contains(e.target) && !(e.target.closest && e.target.closest("select") === sel)) { tanca(false); if (!(e.target.closest && e.target.closest("select"))) menja = Date.now() } }, true);
  document.addEventListener("click", e => { if (menja && Date.now() - menja < 800) { menja = 0; e.preventDefault(); e.stopPropagation() } else menja = 0 }, true);
  // triar a la llista
  const quin = e => e.target.closest && e.target.closest(".hsel .hselo");
  document.addEventListener("mousedown", e => { if (quin(e)) e.preventDefault() }, true); // que el <select> no perdi el focus
  document.addEventListener("click", e => { const o = quin(e); if (!o || !pop) return; e.stopPropagation(); tria(+o.dataset.i) }, true);
  document.addEventListener("mousemove", e => { const o = quin(e); if (o && +o.dataset.i !== act && !o.classList.contains("off")) marca(+o.dataset.i) });
  // teclat: obrir amb Espai, Retorn, Alt+↓ o ↓ (al Mac les fletxes obren la llista); dins, fletxes, Retorn, Esc i lletres
  document.addEventListener("keydown", e => {
    const s = e.target; if (!util(s)) return;
    if (!pop || sel !== s) {
      if ([" ", "Enter", "ArrowDown", "ArrowUp"].includes(e.key) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); obre(s) }
      return;
    }
    const v = valids(), p = v.indexOf(act);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return tanca(true) }
    if (e.key === "Tab") return tanca(false);
    if (e.key === "ArrowDown") { e.preventDefault(); return marca(v[Math.min(v.length - 1, p + 1)] ?? v[0], true) }
    if (e.key === "ArrowUp") { e.preventDefault(); return marca(v[Math.max(0, p - 1)] ?? v[0], true) }
    if (e.key === "Home" || e.key === "PageUp") { e.preventDefault(); return marca(v[0], true) }
    if (e.key === "End" || e.key === "PageDown") { e.preventDefault(); return marca(v[v.length - 1], true) }
    if (e.key === "Enter" || e.key === " " && !cerca) { e.preventDefault(); return act >= 0 ? tria(act) : tanca(true) }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      e.preventDefault(); clearTimeout(tCerca); cerca += e.key.toLowerCase(); tCerca = setTimeout(() => cerca = "", 700);
      const n = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(), q = n(cerca);
      const ops = opcions(), r = v.find(i => i > act && n(ops[i].text).startsWith(q)) ?? v.find(i => n(ops[i].text).startsWith(q)); if (r != null) marca(r, true);
    }
  }, true);
})();

// Enllaç de YouTube o Vimeo → {pl, id, embed, thumb?}; null si no ho és (ho fan servir Referències)
H.video = u => {
  u = String(u || "").trim(); let m;
  if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/))) return { pl: "YouTube", id: m[1], embed: "https://www.youtube-nocookie.com/embed/" + m[1] + "?rel=0&autoplay=1", thumb: "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" };
  if ((m = u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/|showcase\/\d+\/video\/)?(\d+)(?:\/([\da-f]+))?(?:.*[?&]h=([\da-f]+))?/i))) { const h = m[2] || m[3]; return { pl: "Vimeo", id: m[1], embed: "https://player.vimeo.com/video/" + m[1] + "?dnt=1&autoplay=1" + (h ? "&h=" + h : "") } }
  return null;
};

// Menú de clic dret (o ctrl+clic al Mac), 2 des. 2026: a qualsevol fila o targeta d'una llista que porti data-id d'un document
// del hub («tipus:…»): Obrir, Canviar el nom i Eliminar. H.menu(x, y, [{l, fn, perill} | "-"]) el fa servir també el calendari.
(() => {
  let m = null;
  const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tanca = () => { if (m) { m.remove(); m = null } };
  H.menu = (x, y, items) => {
    tanca(); m = document.createElement("div"); m.className = "hmenu"; m.setAttribute("role", "menu");
    m.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : `<button role="menuitem" data-i="${i}" class="${it.perill ? "perill" : ""}">${E(it.l)}</button>`).join("");
    document.body.appendChild(m);
    const r = m.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + "px"; m.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + "px";
    m.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; const it = items[+b.dataset.i]; tanca(); it.fn() });
    const f = m.querySelector("button"); f && f.focus({ preventScroll: true });
  };
  addEventListener("pointerdown", e => { if (m && !m.contains(e.target)) tanca() }, true);
  addEventListener("keydown", e => { if (m && e.key === "Escape") tanca() });
  addEventListener("scroll", tanca, true); addEventListener("blur", tanca);
  const NO = ["ajust", "secret", "fin", "artmsg", "cfg"];
  document.addEventListener("contextmenu", e => {
    if (e.defaultPrevented || e.target.closest("input,textarea,select,[contenteditable],#hsh .hselw")) return;
    // només a les files i targetes de llista que obren el document (no a l'equip d'un projecte ni a les dates del calendari)
    const r = e.target.closest('[data-k="abre"][data-id],[data-k="obre"][data-id]'); if (!r || !/^[a-z]+:./.test(r.dataset.id || "")) return;
    const id = r.dataset.id, t = id.split(":")[0]; if (NO.includes(t)) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY;
    H.col(t).then(l => {
      const d = l.find(z => z.id === id); if (!d) return;
      const nom = (d.titulo || d.titol || d.nombre || "").trim(), items = [{ l: "Obrir", fn: () => r.click() }];
      if ("titulo" in d || nom) items.push({ l: "Canviar el nom", fn: async () => { const v = await H.pregunta("Nom nou", d.titulo || ""); if (v == null || !String(v).trim()) return; d.titulo = String(v).trim(); await H.put(d, 1); H.toast("Fet") } });
      items.push("-", { l: "Eliminar", perill: 1, fn: async () => {
        const avis = t === "proyecto" ? `Eliminar el projecte «${nom || "Sense títol"}»? Els documents que en depenen es queden sense projecte. No es pot desfer.` : `Eliminar «${nom || "aquest element"}»? No es pot desfer.`;
        if (!await H.confirma(avis, { ok: "Eliminar", perill: 1 })) return;
        await H.del(d); r.remove(); H.toast("Eliminat");
      } });
      H.menu(x, y, items);
    }).catch(() => { });
  });
})();
