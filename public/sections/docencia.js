// Docència: per a qualsevol tipus de classe.
//  · Cursos (doc "curs:"): dades del curs i, setmana a setmana, el tema, els PDF d'aquella sessió, els visionats i notes.
//  · Visionats (doc "visionat:"): enllaços de Vimeo o YouTube amb miniatura, classificats per exercici, amb anotacions.
//  (10 des. 2026) A cada sessió, els visionats afegits (x.vis) es poden marcar com a posats (x.posats): així queda apuntat què
//  s'ha posat a cada taller. La fitxa del visionat diu a quins cursos i sessions s'ha posat; la graella, quantes vegades; el
//  desplegable avisa si ja s'ha posat en aquell curs. Cada curs suma les hores (hora d'inici i d'acabar de cada sessió) i té
//  «Cobrament»: tarifa per hora (c.tarifaH) o total (c.total) i «+ Cobrament», que crea una feina de Docència (feina.curs = id del curs).
//  «CV docent»: els cursos agrupats per centre, en castellà, català o anglès (copiar o PDF).
window.DOC = (() => {
  const { E } = H, el = document.getElementById("s-docencia");
  const EXS = ["Presentació de personatge", "Persecució", "Conversa", "Línia de Guió", "Curts"];
  const NIV = ["Primària", "ESO", "Batxillerat", "Grau", "Màster", "Adults"];
  const CEX = { llista: "doc_ex", op: EXS };
  let vista = "cursos", curs = null, ex = "", q = "", qtx = "", ver = 0;
  try { vista = localStorage.getItem("doc-vista") || vista } catch (e) { }

  // ---------- vídeos: identificar, miniatura i reproductor ----------
  function video(u) {
    u = String(u || "").trim(); let m;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/))) return { pl: "YouTube", id: m[1], embed: "https://www.youtube-nocookie.com/embed/" + m[1] + "?rel=0", thumb: "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" };
    if ((m = u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/|showcase\/\d+\/video\/)?(\d+)(?:\/([\da-f]+))?(?:.*[?&]h=([\da-f]+))?/i))) { const h = m[2] || m[3]; return { pl: "Vimeo", id: m[1], embed: "https://player.vimeo.com/video/" + m[1] + "?dnt=1" + (h ? "&h=" + h : "") } }
    return null;
  }
  async function meta(u) {
    const v = video(u) || {}; let o = {};
    try { o = await H.api("GET", "oembed?url=" + encodeURIComponent(u)) } catch (e) {
      if (v.pl === "Vimeo") try { const r = await (await fetch("https://vimeo.com/api/oembed.json?url=" + encodeURIComponent(u))).json(); o = { titol: r.title, autor: r.author_name, thumb: r.thumbnail_url, durada: r.duration } } catch (er) { }
    }
    return { titulo: o.titol || "", autor: o.autor || "", thumb: o.thumb || v.thumb || "", durada: o.durada || 0 };
  }
  const durada = s => s ? Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0") : "";
  const PLAY = `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="#fff"/></svg>`;

  // ---------- capçalera ----------
  function cap() {
    return `<div class="seg" style="margin-bottom:14px"><button class="t ${vista === "cursos" ? "on" : ""}" data-k="vista" data-v="cursos">Cursos</button><button class="t ${vista === "visionats" ? "on" : ""}" data-k="vista" data-v="visionats">Visionats</button></div>`;
  }
  async function pintar() {
    const v = ++ver;
    if (vista === "visionats") return visionats(v);
    if (curs) return fitxa(v);
    return cursos(v);
  }

  // ---------- cursos ----------
  const ses = c => (c.setmanes || []).slice().sort((a, b) => (a.data || "").localeCompare(b.data || ""));
  // hores d'una sessió (hora d'inici i d'acabar) i del curs
  const mins = h => { const m = String(h || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null };
  const horesS = x => { const a = mins(x.hora), b = mins(x.horafi); return a != null && b != null && b !== a ? ((b - a + 1440) % 1440) / 60 : 0 }; // si acaba després de mitjanit
  const horesC = c => (c.setmanes || []).reduce((a, x) => a + horesS(x), 0);
  const hTxt = h => (Math.round(h * 10) / 10).toLocaleString("ca-ES") + " h";
  const eur = n => (Math.round(n * 100) / 100).toLocaleString("ca-ES", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: "always" }) + " €";
  const nm = v => +String(v ?? "").replace(/\s|€/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".") || 0;
  const posat = (x, id) => (x.posats || []).includes(id);
  // on s'ha posat cada visionat: [{c, x, n}] (curs, sessió, número de sessió)
  const usos = (cs, id) => cs.flatMap(c => ses(c).map((x, i) => ({ c, x, n: i + 1 })).filter(o => posat(o.x, id)));
  async function cursos(v) {
    const l = (await H.col("curs")).slice().sort((a, b) => (b.inici || "").localeCompare(a.inici || "") || (a.titulo || "").localeCompare(b.titulo || "")); if (v !== ver) return;
    const avui = H.today(), actiu = c => !c.fi || c.fi >= avui;
    const fila = c => { const s = ses(c), prop = s.find(x => x.data && x.data >= avui), n = s.reduce((a, x) => a + (x.arxius || []).length, 0);
      return `<div class="r" data-k="obre" data-id="${c.id}"><i class="dot" style="background:${actiu(c) ? "#0a84ff" : "#c7c7cc"}"></i><div class="g"><b>${E(c.titulo || "Sense títol")}</b><small>${E([c.centre, c.nivell, s.length ? s.length + (s.length > 1 ? " sessions" : " sessió") : "", horesC(c) ? hTxt(horesC(c)) : "", n ? n + " PDF" : "", prop ? "propera: " + H.fecha(prop.data) + (prop.hora ? ", " + prop.hora : "") : ""].filter(Boolean).join(" · "))}</small></div></div>` };
    const act = l.filter(actiu), alt = l.filter(c => !actiu(c));
    el.innerHTML = cap() + `<div class="bar"><span class="em">Cada curs amb les seves sessions: tema, PDF, visionats i notes.</span><span style="flex:1"></span>${l.length ? `<button class="b2" data-k="cv">CV docent</button>` : ""}<button class="b" data-k="nou">+ Curs</button></div>
      <div class="hl">${l.length ? (act.length ? `<h2>En curs i propers <span>${act.length}</span></h2>` + act.map(fila).join("") : "") + (alt.length ? `<h2>Acabats <span>${alt.length}</span></h2>` + alt.map(fila).join("") : "") : `<p class="em">Encara no hi ha cap curs. Prem «+ Curs» per començar.</p>`}</div>`;
  }
  async function fitxa(v) {
    const [cs, vs, fs] = await Promise.all([H.col("curs"), H.col("visionat"), H.col("feina"), H.llistes()]); if (v !== ver) return;
    const c = cs.find(x => x.id === curs); if (!c) { curs = null; return pintar() }
    let net = 0; (c.setmanes || []).forEach(x => { const l = (x.vis || []).filter(id => vs.some(y => y.id === id)); if (l.length !== (x.vis || []).length) { x.vis = l; net = 1 } const q = (x.posats || []).filter(id => l.includes(id)); if (q.length !== (x.posats || []).length) { x.posats = q; net = 1 } }); if (net) H.put(c, 1);
    const avui = H.today(), s = ses(c), act = s.filter(x => x.data && x.data <= avui).pop();
    const inp = (f, l, t = "text", ph = "") => `<div style="flex:1;min-width:150px"><label>${l}</label><input type="${t}" data-c="${f}" value="${E(c[f] || "")}" placeholder="${E(ph)}"></div>`;
    const jaC = (x, id) => { const o = s.find(y => y !== x && posat(y, id)); return o ? ` · ja posat a la sessió ${s.indexOf(o) + 1}` : "" };
    const opt = (x, y) => `<option value="${y.id}">${E(y.titulo || "Sense títol (" + ((video(y.url) || {}).pl || "enllaç") + ")")}${E(jaC(x, y.id))}</option>`;
    const sessio = x => { const n = s.indexOf(x) + 1, vv = (x.vis || []).map(id => vs.find(y => y.id === id)).filter(Boolean);
      return `<div class="card dses${x === act ? " on" : ""}" data-s="${x.id}">
        <div class="ls"><b style="font-size:16px;white-space:nowrap">Sessió ${n}</b><input type="date" data-sf="data" value="${E(x.data || "")}" style="width:auto"><span class="dhor"><input type="time" data-sf="hora" value="${E(x.hora || "")}" title="Hora d'inici" style="width:auto">–<input type="time" data-sf="horafi" value="${E(x.horafi || "")}" title="Hora d'acabar" style="width:auto"></span><span style="flex:1"></span><button class="x" data-k="qses" title="Treure la sessió">×</button></div>
        <input data-sf="tema" value="${E(x.tema || "")}" placeholder="Tema o exercici de la sessió" style="margin-top:8px;font-weight:600">
        <div class="dpdf">${(x.arxius || []).map(a => `<span class="chip"><a href="/api/archivo/${E(a.id)}" target="_blank">${E(a.nombre)}</a> <button data-k="qpdf" data-a="${E(a.id)}" title="Treure">×</button></span>`).join("")}<label class="b2" style="cursor:pointer;font-size:13px">+ PDF<input type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.pages,image/*" data-k="pujar" hidden></label></div>
        ${vv.length ? `<div class="dvis">${vv.map(y => `<div class="dvs" data-k="vveu" data-id="${y.id}" title="${E(y.notas || "")}">${y.thumb ? `<img src="${E(y.thumb)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=dvph>${PLAY.replace(/"/g, "&quot;")}</span>'">` : `<span class="dvph">${PLAY}</span>`}<small>${E(y.titulo || "Sense títol (" + ((video(y.url) || {}).pl || "enllaç") + ")")}</small><button class="dvpo${posat(x, y.id) ? " on" : ""}" data-k="pvis" data-id="${y.id}" title="${posat(x, y.id) ? "Treure la marca" : "Marca'l quan l'hagis posat a classe"}">${posat(x, y.id) ? "✓ Posat" : "Marcar com a posat"}</button><button class="x" data-k="qvis" data-id="${y.id}" title="Treure de la sessió">×</button></div>`).join("")}</div>` : ""}
        <div class="ls" style="margin-top:6px"><select data-k="avis" style="width:100%;max-width:360px"><option value="">+ Afegir un visionat…</option>${EXS2().map(e => { const g = vs.filter(y => EXS2().find(z => [].concat(y.exercici || []).includes(z)) === e && !(x.vis || []).includes(y.id)); return g.length ? `<optgroup label="${E(e)}">${g.map(y => opt(x, y)).join("")}</optgroup>` : "" }).join("")}${(() => { const g = vs.filter(y => !EXS2().some(e => [].concat(y.exercici || []).includes(e)) && !(x.vis || []).includes(y.id)); return g.length ? `<optgroup label="Sense exercici">${g.map(y => opt(x, y)).join("")}</optgroup>` : "" })()}</select></div>
        <textarea data-sf="notes" rows="2" placeholder="Notes de la sessió: com ha anat, què cal canviar…" style="margin-top:8px">${E(x.notes || "")}</textarea></div>` };
    el.innerHTML = cap() + `<div class="bar tb"><button class="b2" data-k="torna">← Cursos</button><span style="flex:1"></span><button class="del" data-k="qcurs">Eliminar el curs</button></div>
      <input class="big" data-c="titulo" value="${E(c.titulo || "")}" placeholder="Nom del curs" style="margin-bottom:10px">
      <div class="ls" style="align-items:flex-end;gap:12px">${inp("centre", "Centre o escola", "text", "ESCAC, institut, centre cívic…")}${inp("tipus", "Tipus de classe", "text", "Taller, assignatura, curs intensiu…")}${inp("nivell", "Alumnes", "text", "1r de grau, 4t d'ESO, adults…")}${inp("inici", "Inici", "date")}${inp("fi", "Final", "date")}</div>
      <label>Notes del curs</label><textarea data-c="notas" rows="3" placeholder="Horari, aula, contacte del centre, programa…">${E(c.notas || "")}</textarea>
      ${resumCurs(c, s, vs, fs)}
      <h2 style="margin-top:22px">Sessions <span>${s.length}</span></h2>
      ${s.map(sessio).join("") || `<p class="em">Afegeix la primera sessió.</p>`}
      <button class="b" data-k="nses" style="margin-top:6px">+ Sessió</button>`;
  }
  // Resum del curs (hores, PDF, visionats posats) i cobrament
  function resumCurs(c, s, vs, fs) {
    const h = horesC(c), sh = s.filter(x => !horesS(x)).length, pdf = s.reduce((a, x) => a + (x.arxius || []).length, 0);
    const pos = s.flatMap((x, i) => (x.posats || []).map(id => [vs.find(y => y.id === id), i + 1])).filter(([y]) => y);
    const fe = fs.filter(f => f.curs === c.id), CE = { "Pressupostat": "#8e8e93", "Confirmat": "#0a84ff", "Fet": "#ff9f0a", "Facturat": "#af52de", "Cobrat": "#30b27a" };
    const tot = f => +f.total || (+f.tarifa || 0) * (+f.jornades || 0), prev = nm(c.total) || (nm(c.tarifaH) * h);
    return `<div class="dash" id="dcres" style="margin-top:16px">
      <div class="card"><h3>Resum</h3><div class="kpi" style="grid-template-columns:repeat(3,1fr)"><div><b>${s.length}</b><small>${s.length === 1 ? "sessió" : "sessions"}</small></div><div><b>${h ? hTxt(h) : "—"}</b><small>hores${sh && s.length ? ` · ${sh} sense hora` : ""}</small></div><div><b>${pos.length}</b><small>posats</small></div></div>
        ${pdf ? `<p class="em" style="margin:10px 0 0">${pdf} ${pdf === 1 ? "arxiu de material" : "arxius de material"} a les sessions.</p>` : ""}
        ${pos.length ? `<details class="dvpd"><summary>Visionats posats en aquest curs</summary>${pos.map(([y, n]) => `<div class="r" data-k="vveu" data-id="${y.id}"><i class="dot" style="background:#30b27a"></i><div class="g"><b>${E(y.titulo || "Sense títol")}</b><small>Sessió ${n}${[].concat(y.exercici || []).length ? " · " + E([].concat(y.exercici).join(", ")) : ""}</small></div></div>`).join("")}</details>` : ""}</div>
      <div class="card"><h3>Cobrament</h3>
        <div class="ls" style="gap:12px;align-items:flex-end"><div style="flex:1;min-width:120px"><label>Tarifa per hora (€)</label><input data-c="tarifaH" value="${E(c.tarifaH || "")}" inputmode="decimal" placeholder="—"></div><div style="flex:1;min-width:120px"><label>O total acordat (€)</label><input data-c="total" value="${E(c.total || "")}" inputmode="decimal" placeholder="—"></div></div>
        <p class="em" style="margin:8px 0 0" id="dcprev">${prev ? `Previst: <b style="color:var(--ink)">${eur(prev)}</b>${!nm(c.total) && h ? ` (${hTxt(h)} × ${eur(nm(c.tarifaH))})` : ""}` : "Posa la tarifa per hora o el total i et dirà quant has de cobrar."}</p>
        ${(() => { const fet = fe.reduce((a, f) => a + tot(f), 0), cob = fe.filter(f => f.estado === "Cobrat").reduce((a, f) => a + tot(f), 0), deu = fet - cob;
          return (fe.length && prev && Math.abs(fet - prev) >= .01 ? `<p class="dcav">Els cobraments sumen ${eur(fet)} i el previst ara és ${eur(prev)}. Si han canviat les hores, actualitza el cobrament.</p>` : "") + (deu > 0 ? `<p class="em" style="margin:6px 0 0">Et deuen <b style="color:var(--ink)">${eur(deu)}</b>${cob ? ` (cobrat: ${eur(cob)})` : ""}.</p>` : fe.length && cob ? `<p class="em" style="margin:6px 0 0">Tot cobrat (${eur(cob)}).</p>` : "") })()}
        ${fe.map(f => `<div class="r" data-k="feina" data-id="${f.id}"><i class="dot" style="background:${CE[f.estado] || "#c7c7cc"}"></i><div class="g"><b>${E(f.titulo || "Cobrament")}</b><small>${E([f.estado, tot(f) ? eur(tot(f)) : "", f.factura && "factura " + f.factura].filter(Boolean).join(" · "))}</small></div></div>`).join("")}
        <button class="b2" data-k="cobra" style="margin-top:10px">+ Cobrament</button></div></div>`;
  }
  // CV docent: cursos agrupats per centre
  const CVT = {
    ca: { t: "Experiència docent", ses: n => n === 1 ? "1 sessió" : n + " sessions", h: "h", ara: "actualitat", mesos: "ca-ES" },
    es: { t: "Experiencia docente", ses: n => n === 1 ? "1 sesión" : n + " sesiones", h: "h", ara: "actualidad", mesos: "es-ES" },
    en: { t: "Teaching experience", ses: n => n === 1 ? "1 session" : n + " sessions", h: "h", ara: "present", mesos: "en-GB" }
  };
  let cvL = "es";
  async function cvText(l) {
    const T = CVT[l], cs = (await H.col("curs")).filter(c => (c.titulo || "").trim() || (c.centre || "").trim());
    const mes = d => d ? new Date(d + "T12:00").toLocaleDateString(T.mesos, { month: "long", year: "numeric" }) : "";
    const ini = c => c.inici || (ses(c)[0] || {}).data || "", fi = c => c.fi || (ses(c).at(-1) || {}).data || "";
    const grups = {}; cs.forEach(c => { const k = (c.centre || "").trim() || "—"; (grups[k] = grups[k] || []).push(c) });
    const ord = Object.entries(grups).sort((a, b) => Math.max(...b[1].map(c => +new Date(fi(c) || ini(c) || 0))) - Math.max(...a[1].map(c => +new Date(fi(c) || ini(c) || 0))));
    return T.t + "\n\n" + ord.map(([cen, l]) => (cen === "—" ? "" : cen + "\n") + l.sort((a, b) => (ini(b)).localeCompare(ini(a))).map(c => {
      const fu = ini(c) > H.today(), a = mes(ini(c)), b = fi(c) && (fi(c) < H.today() || fu) ? mes(fi(c)) : fu ? "" : T.ara, dat = a ? (!b || a === b ? a : `${a} – ${b}`) : "", s = ses(c).length, h = horesC(c);
      return "· " + [c.titulo || "", [c.tipus, c.nivell].filter(Boolean).join(", "), dat, [s ? T.ses(s) : "", h ? (Math.round(h * 10) / 10).toLocaleString(T.mesos) + " " + T.h : ""].filter(Boolean).join(" · ")].filter(Boolean).join(" — ");
    }).join("\n")).join("\n\n");
  }
  async function cv() {
    const t = await cvText(cvL);
    H.sheet(`<h2 style="margin-top:0;font-size:20px;text-transform:none;letter-spacing:0">CV docent</h2><p class="em" style="margin-top:0">Es fa sol amb els teus cursos (centre, tipus, alumnes, dates, sessions i hores).</p>
      <div class="seg" style="margin:0 0 10px">${[["es", "Castellà"], ["ca", "Català"], ["en", "Anglès"]].map(([k, l]) => `<button class="t ${cvL === k ? "on" : ""}" data-dcv="${k}">${l}</button>`).join("")}</div>
      <pre class="pkfm" style="max-height:50vh;overflow:auto">${E(t)}</pre><div class="sfoot"><button class="b2" data-dcv="copia">Copiar</button><button class="b" data-dcv="pdf">PDF</button></div>`);
  }
  document.getElementById("hsh").addEventListener("click", async e => {
    const dc = e.target.closest("[data-dcurs]"); if (dc) { H.cerrar(); if (window.hubShow) hubShow("docencia"); vista = "cursos"; curs = dc.dataset.dcurs; try { localStorage.setItem("doc-vista", vista) } catch (er) { } return pintar() }
    const b = e.target.closest("[data-dcv]"); if (!b) return; const k = b.dataset.dcv;
    if (CVT[k]) { cvL = k; return cv() }
    const t = await cvText(cvL), pf = await PERFIL.get();
    if (k === "copia") { try { await navigator.clipboard.writeText(t); H.toast("Copiat") } catch (er) { await H.pregunta("Copia el text:", t) } return }
    if (k === "pdf") { const [tit, ...r] = t.split("\n\n"); R.pdf(`<div style="font-family:-apple-system,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#111;font-size:10.5pt;line-height:1.5;padding:8mm 6mm"><div style="font-size:22pt;font-weight:700;letter-spacing:-.02em">${E(pf.nomComplet || pf.nom || "Pablo Anarte")}</div><div style="color:#666;margin:2px 0 10mm">${E([pf.email, (pf.web || "").replace(/^https?:\/\//, "")].filter(Boolean).join(" · "))}</div><div style="font-size:8.5pt;letter-spacing:.14em;text-transform:uppercase;color:#777;font-weight:600;margin-bottom:6px">${E(tit)}</div>${r.map(g => { const ls = g.split("\n"), cap = ls[0].startsWith("· ") ? "" : ls.shift(); return `<div style="margin:0 0 6mm">${cap ? `<b style="font-size:11.5pt">${E(cap)}</b>` : ""}${ls.map(x => { const [t, ...r] = x.replace(/^· /, "").split(" — "); return `<div style="margin-top:6px"><b>${E(t)}</b>${r.length ? `<div style="color:#555">${E(r.join(" · "))}</div>` : ""}</div>` }).join("")}</div>` }).join("")}</div>`, false) }
  });
  // Ordre de la llista; «Documental» sempre just abans de «Curts» (ho va demanar Pablo)
  const EXS2 = () => { const l = H.opsDe(CEX).slice(), i = l.indexOf("Documental"), j = l.indexOf("Curts"); if (i > j && j >= 0) { l.splice(i, 1); l.splice(j, 0, "Documental") } return l };

  // ---------- visionats ----------
  const CAMPS = [
    { f: "titulo", tipo: "titulo", ph: "Títol" },
    { f: "url", l: "Enllaç (Vimeo o YouTube)", tipo: "url" },
    { f: "exercici", l: "Exercici", tipo: "pills", multi: 1, llista: "doc_ex", op: EXS },
    { f: "nivell", l: "Per a", tipo: "pills", multi: 1, llista: "doc_niv", op: NIV },
    { f: "notas", l: "Les meves anotacions", tipo: "textarea", rows: 4, ph: "Per a més petits, per parlar del punt de vista, a partir del minut 3…" },
    { f: "autor", l: "Autor o director", tipo: "text" }
  ];
  const repr = d => { const v = video(d.url); return v ? `<div class="dvp" data-k="play" data-vid="${d.id}" data-e="${E(v.embed)}">${d.thumb ? `<img src="${E(d.thumb)}" alt="" onerror="this.remove()">` : ""}<span>${PLAY}</span></div>` : `<p class="em dvbuit" data-vid="${d.id}">Enganxa un enllaç de Vimeo o YouTube per veure'l aquí.</p>` };
  let tmeta = 0;
  // posa a la fitxa oberta la miniatura i el títol nous sense tornar-la a pintar (no es perd el que s'escriu)
  function aplica(d) {
    const box = document.getElementById("hshc"), p = box && box.querySelector(`[data-vid="${d.id}"]`); if (!p || document.getElementById("hsh").hidden) return;
    const t = box.querySelector("input.big"); if (t && document.activeElement !== t) t.value = d.titulo || "";
    p.outerHTML = repr(d);
    const a = box.querySelector('input[data-f="autor"]'); if (a && document.activeElement !== a) a.value = d.autor || "";
  }
  function editaVis(d) {
    let ultim = d.url;
    const llegeix = async () => {
      const u = d.url, m = await meta(u); if (u !== d.url) return;
      d.thumb = m.thumb; if (m.durada) d.durada = m.durada;
      const auto = d._auto || {}; ["titulo", "autor"].forEach(k => { if (m[k] && (!d[k] || d[k] === auto[k])) { d[k] = m[k]; auto[k] = m[k] } }); d._auto = auto;
      H.put(d, 1); aplica(d);
    };
    const opt = {
      cap: async x => repr(x),
      extra: async x => { const u = usos(await H.col("curs"), x.id); return u.length ? `<label style="margin-top:18px">On l'has posat</label>${u.map(o => `<div class="r" data-dcurs="${o.c.id}"><i class="dot" style="background:#30b27a"></i><div class="g"><b>${E(o.c.titulo || "Sense títol")}</b><small>${E(["Sessió " + o.n, o.x.data && H.fecha(o.x.data), o.c.centre].filter(Boolean).join(" · "))}</small></div></div>`).join("")}` : `<p class="em" style="margin-top:18px">Encara no l'has marcat com a posat en cap sessió.</p>` },
      cambio: () => { clearTimeout(tmeta); tmeta = setTimeout(() => { if (d.url === ultim) return; ultim = d.url; if (!video(d.url)) { d.thumb = ""; aplica(d); return d.url && H.toast("L'enllaç ha de ser de Vimeo o YouTube") } llegeix() }, 900) },
      alCerrar: () => { clearTimeout(tmeta); if (!d.url && !d.titulo) H.del(d); pintar() }
    };
    if (d._u !== undefined) { delete d._u; H.put(d, 1) }
    H.editar(CAMPS, d, opt);
    // si en afegir-lo no es va poder llegir el títol o la miniatura, es torna a provar en obrir la fitxa
    if (d.url && (!d.titulo || !d.thumb)) llegeix();
  }
  async function visionats(v) {
    const [l, cs] = await Promise.all([H.col("visionat"), H.col("curs")]); await H.llistes(); if (v !== ver) return;
    const nUs = id => usos(cs, id).length;
    const exs = EXS2(), te = d => [].concat(d.exercici || []);
    const vis = l.filter(d => (!ex || (ex === "-" ? !te(d).length : te(d).includes(ex))) && (!q || [d.titulo, d.autor, d.notas, te(d).join(" "), [].concat(d.nivell || []).join(" ")].join(" ").toLowerCase().includes(q))).sort((a, b) => (a.titulo || "").localeCompare(b.titulo || ""));
    const sense = l.filter(d => !te(d).length).length;
    const card = d => `<div class="vcar" data-k="vobre" data-id="${d.id}"><div class="vcim">${d.thumb ? `<img src="${E(d.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="vpl">${PLAY}</span>${d.durada ? `<i>${durada(d.durada)}</i>` : ""}</div>
      <div class="g"><b>${E(d.titulo || "Sense títol")}</b><small>${E([!d.titulo && (video(d.url) || {}).pl, te(d).join(", "), [].concat(d.nivell || []).join(", "), nUs(d.id) && (nUs(d.id) === 1 ? "posat 1 cop" : `posat ${nUs(d.id)} cops`)].filter(Boolean).join(" · "))}</small>${d.notas ? `<p>${E(d.notas)}</p>` : ""}</div></div>`;
    el.innerHTML = cap() + `<div class="tabs"><button class="t ${ex ? "" : "on"}" data-k="ex" data-v="">Tots <small>${l.length || ""}</small></button>${exs.map(e => `<button class="t ${ex === e ? "on" : ""}" data-k="ex" data-v="${E(e)}">${E(e)} <small>${l.filter(d => te(d).includes(e)).length || ""}</small></button>`).join("")}${sense ? `<button class="t ${ex === "-" ? "on" : ""}" data-k="ex" data-v="-">Sense exercici <small>${sense}</small></button>` : ""}</div>
      <div class="bar" style="flex-wrap:wrap"><input class="dvq" placeholder="Cerca…" value="${E(qtx)}" style="flex:1;min-width:150px;max-width:420px"><span style="flex:1"></span><input class="dvu" id="dv-url" placeholder="Enllaç de Vimeo o YouTube" style="flex:1;min-width:200px;max-width:380px"><button class="b" data-k="vnou">+ Visionat</button></div>
      <div class="vgr">${vis.map(card).join("") || `<p class="em">${l.length ? "Cap visionat aquí." : "Encara no hi ha visionats. Enganxa un enllaç a dalt."}</p>`}</div>`;
  }
  let afegint = false;
  async function afegeix() {
    const i = document.getElementById("dv-url"), u = i.value.trim(); if (!u) return i.focus();
    const v = video(u); if (!v) return H.toast("Ha de ser un enllaç de Vimeo o YouTube");
    if (afegint) return; afegint = true;
    const ja = (await H.col("visionat")).find(d => { const w = video(d.url); return w && w.pl === v.pl && w.id === v.id });
    if (ja) { afegint = false; H.toast("Aquest vídeo ja hi és"); return editaVis(ja) }
    i.value = ""; H.toast("Afegint…"); const m = await meta(u); afegint = false;
    const d = { id: H.uid("visionat"), url: u, titulo: m.titulo, autor: m.autor, thumb: m.thumb, durada: m.durada, _auto: { titulo: m.titulo, autor: m.autor }, exercici: ex && ex !== "-" ? [ex] : [], nivell: [], notas: "" };
    await H.put(d, 1); pintar(); editaVis(d);
  }

  // ---------- esdeveniments ----------
  const doc = async () => (await H.col("curs")).find(x => x.id === curs);
  const sessioDe = (c, t) => { const s = t.closest("[data-s]"); return s && (c.setmanes || []).find(x => x.id === s.dataset.s) };
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return; const k = b.dataset.k;
    if (k === "vista") { vista = b.dataset.v; curs = null; try { localStorage.setItem("doc-vista", vista) } catch (er) { } return pintar() }
    if (k === "obre") { curs = b.dataset.id; return pintar() }
    if (k === "torna") { const c = await doc(); if (c && !(c.setmanes || []).length && ["titulo", "centre", "tipus", "nivell", "fi", "notas"].every(k => !String(c[k] || "").trim())) await H.del(c); curs = null; return pintar() }
    if (k === "nou") { const c = { id: H.uid("curs"), titulo: "", setmanes: [], inici: H.today() }; await H.put(c, 1); curs = c.id; await pintar(); const i = el.querySelector('input[data-c="titulo"]'); return i && i.focus() }
    if (k === "ex") { ex = b.dataset.v; return pintar() }
    if (k === "cv") return cv();
    if (k === "feina") return H.abrir("feina", b.dataset.id);
    if (k === "vnou") return afegeix();
    if (k === "vobre") { const d = (await H.col("visionat")).find(x => x.id === b.dataset.id); return d && editaVis(d) }
    if (k === "vveu") { if (e.target.closest('[data-k="qvis"],[data-k="pvis"]')) return; const d = (await H.col("visionat")).find(x => x.id === b.dataset.id); return d && editaVis(d) }
    const c = await doc(); if (!c) return;
    if (k === "qcurs") { if (!await H.confirma("Eliminar aquest curs amb totes les sessions i els seus PDF?")) return; (c.setmanes || []).forEach(x => (x.arxius || []).forEach(a => H.api("DELETE", "archivo/" + a.id).catch(() => { }))); await H.del(c); curs = null; return pintar() }
    if (k === "cobra") {
      const h = horesC(c), s = ses(c), tot = nm(c.total) || Math.round(nm(c.tarifaH) * h * 100) / 100;
      const f = { id: H.uid("feina"), titulo: c.titulo || "Curs", rol: "Docència", estado: "Confirmat", productora: c.centre || "", curs: c.id, ini: c.inici || (s[0] || {}).data || "", fin: c.fi || (s.at(-1) || {}).data || "", ...(tot ? { total: tot } : {}), notas: [s.length && s.length + (s.length === 1 ? " sessió" : " sessions"), h && hTxt(h), !nm(c.total) && nm(c.tarifaH) && eur(nm(c.tarifaH)) + " per hora"].filter(Boolean).join(" · ") };
      await H.put(f, 1); H.toast("Cobrament creat a Diners"); pintar(); return H.abrir("feina", f.id);
    }
    if (k === "nses") { const s = ses(c), u = s[s.length - 1]; c.setmanes = (c.setmanes || []).concat({ id: Date.now().toString(36), data: u && u.data ? H.addDays(u.data, 7) : (c.inici || H.today()), hora: u ? u.hora || "" : "", horafi: u ? u.horafi || "" : "", tema: "", arxius: [], vis: [], notes: "" }); await H.put(c, 1); await pintar(); const l = el.querySelectorAll('input[data-sf="tema"]'); return l.length && l[l.length - 1].focus() }
    const x = sessioDe(c, b); if (!x) return;
    if (k === "qses") { if (!await H.confirma("Treure aquesta sessió" + ((x.arxius || []).length ? " i els seus PDF" : "") + "?")) return; (x.arxius || []).forEach(a => H.api("DELETE", "archivo/" + a.id).catch(() => { })); c.setmanes = c.setmanes.filter(y => y !== x); H.put(c, 1); return pintar() }
    if (k === "qpdf") { if (!await H.confirma("Treure aquest arxiu?")) return; H.api("DELETE", "archivo/" + b.dataset.a).catch(() => { }); x.arxius = (x.arxius || []).filter(a => a.id !== b.dataset.a); H.put(c, 1); return pintar() }
    if (k === "qvis") { x.vis = (x.vis || []).filter(id => id !== b.dataset.id); x.posats = (x.posats || []).filter(id => id !== b.dataset.id); H.put(c, 1); return pintar() }
    if (k === "pvis") { x.posats = posat(x, b.dataset.id) ? x.posats.filter(id => id !== b.dataset.id) : (x.posats || []).concat(b.dataset.id); H.put(c, 1); return pintar() }
  });
  let tdes = 0;
  el.addEventListener("input", async e => {
    const t = e.target;
    if (t.classList.contains("dvq")) { qtx = t.value; q = t.value.toLowerCase(); const pos = t.selectionStart; clearTimeout(tdes); tdes = setTimeout(async () => { await pintar(); const i = el.querySelector(".dvq"); if (i) { i.focus(); i.setSelectionRange(pos, pos) } }, 250); return }
    if (!t.dataset.c && !t.dataset.sf) return;
    const c = await doc(); if (!c) return;
    if (t.dataset.c) { c[t.dataset.c] = t.value; if (t.dataset.c === "tarifaH" || t.dataset.c === "total") { const pv = el.querySelector("#dcprev"), h = horesC(c), v = nm(c.total) || nm(c.tarifaH) * h; if (pv) pv.innerHTML = v ? `Previst: <b style="color:var(--ink)">${eur(v)}</b>${!nm(c.total) && h ? ` (${hTxt(h)} × ${eur(nm(c.tarifaH))})` : ""}` : "Posa la tarifa per hora o el total i et dirà quant has de cobrar." } }
    else { const x = sessioDe(c, t); if (x) x[t.dataset.sf] = t.value }
    H.put(c);
  });
  el.addEventListener("keydown", e => { if (e.target.id === "dv-url" && e.key === "Enter") afegeix() });
  el.addEventListener("change", async e => {
    const t = e.target, c = curs && await doc(); if (!c) return; const x = sessioDe(c, t); if (!x) return;
    if (t.type === "date" && t.dataset.sf) { H.put(c, 1); return pintar() }
    if (t.type === "time") { H.put(c, 1); const [vs, fs] = await Promise.all([H.col("visionat"), H.col("feina")]), r = el.querySelector("#dcres"); if (r) r.outerHTML = resumCurs(c, ses(c), vs, fs); return }
    if (t.dataset.k === "avis" && t.value) { x.vis = (x.vis || []).concat(t.value); H.put(c, 1); return pintar() }
    if (t.dataset.k === "pujar" && t.files.length) {
      for (const f of t.files) {
        if (f.size > 95 * 1024 * 1024) { H.toast(f.name + " passa de 95 MB"); continue }
        H.toast("Pujant " + f.name + "…");
        try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f); x.arxius = (x.arxius || []).concat(a) } catch (er) { H.toast(er && er.error === "sin-archivos" ? "Falta activar el magatzem d'arxius a Cloudflare" : "No s'ha pogut pujar " + f.name) }
      }
      await H.put(c, 1); H.toast("Pujat"); pintar();
    }
  });
  // reproductor dins la fitxa del visionat
  document.getElementById("hsh").addEventListener("click", e => {
    const p = e.target.closest('.dvp[data-k="play"]'); if (!p) return;
    p.outerHTML = `<div class="dvp dvf"><iframe src="${E(p.dataset.e)}${p.dataset.e.includes("?") ? "&" : "?"}autoplay=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
  });

  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pintar() });
  pintar().catch(() => el.innerHTML = cap() + `<p class="em">No s'ha pogut carregar.</p>`);
  return {
    curs: id => { vista = "cursos"; curs = id; pintar() },
    vis: async id => { vista = "visionats"; curs = null; await pintar(); const d = (await H.col("visionat")).find(x => x.id === id); d && editaVis(d) },
    nouVis: async () => { vista = "visionats"; curs = null; await pintar(); const i = document.getElementById("dv-url"); i && i.focus() },
    _video: video
  };
})();
