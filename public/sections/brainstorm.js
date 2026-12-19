// Brainstorm (secció pròpia del menú des del 10 des. 2026): idees de videoclips, pel·lis, escenes… com Notes de l'iPhone.
// El text (`texto`) és el camp «nota» de nota.js: línies, llistes de verificació («☐/☑») i amb punts («•»); els enllaços escrits surten a sota.
// Entrades automàtiques: drecera «Al Brainstorm» (?b=enllaç; nota amb `enlaces`, `thumb`, `plat`), drecera «Gravació al hub» (?f=1,
// arxiu a `archivos`), carpeta Brainstorm del Drive (`drive`, `thumb`, `dur`) i àlbum compartit d'iCloud (`album` {guid, video}).
// Tauler visual (19 des. 2026, mòbil i ordinador, com Referències): targetes en columnes (fotos, vídeos que es mouen en passar-hi
// el ratolí, enllaços amb miniatura, notes tenyides pel color de l'etiqueta amb les caselles marcables des de la targeta),
// «Apunta una idea…» a dalt (Retorn = nota nova), filtres per etiqueta i tipus, projecte, cerca, fixades (`fix`), seleccionar
// (⌘/Maj+clic, ⌘A, mantenir premut al mòbil) per canviar l'etiqueta, el projecte, fixar o eliminar de cop; arrossegar targetes a
// una etiqueta; deixar anar o enganxar fotos, vídeos, àudios, enllaços o text. Clic a una targeta = la fitxa de sempre (H.editar).
// Els vídeos pujats des d'aquí porten miniatura (`thumb`) i durada (`dur`), com els del Drive.
(() => {
  const E = H.E, el = document.getElementById("s-brainstorm");
  const ETQ = ["Videoclip", "Llarg", "Curt", "Escena", "Personatge", "Imatge", "Publicitat", "Altres"];
  const COL = { Videoclip: "#af52de", Llarg: "#ff3b30", Curt: "#ff9500", Escena: "#34c759", Personatge: "#5ac8fa", Imatge: "#ffcc00", Publicitat: "#007aff", Altres: "#8e8e93" };
  const MEM = {}; // enllaços d'iCloud ja demanats (caduquen; es tornen a demanar al cap de 30 min)
  async function media(g) {
    const m = MEM[g]; if (m && Date.now() - m.t < 30 * 60e3) return m.r;
    const r = await H.api("GET", "album?guid=" + encodeURIComponent(g)); MEM[g] = { t: Date.now(), r }; return r;
  }
  async function cap(d) {
    if (d.album && d.album.guid) {
      try {
        const r = await media(d.album.guid);
        return `<div class="bsmed">${r.video ? `<video controls playsinline preload="metadata" src="${E(r.src)}"${r.poster ? ` poster="${E(r.poster)}"` : ""}></video>` : `<a href="${E(r.src)}" target="_blank" rel="noopener"><img src="${E(r.src)}" alt=""></a>`}<small>De l'àlbum de l'iPhone</small></div>`;
      } catch (e) { return `<p class="em">${E(e && e.offline ? "Sense connexió: el vídeo es veu des d'iCloud." : (e && e.error) || "No s'ha pogut carregar de l'àlbum.")}</p>` }
    }
    if ((d.archivos || []).some(a => /^(video|image)\//.test(a.tipo))) return ""; // ja surten a «Gravacions, fotos i àudios»
    if (d.thumb) { const u = String(d.enlaces || "").split("\n")[0].trim(); return `<div class="bsmed"><a href="${E(H.url(u))}" target="_blank" rel="noopener"><img src="${E(d.thumb)}" alt="" loading="lazy"></a>${d.plat ? `<small>${E(d.plat)} · toca per obrir-ho</small>` : ""}</div>` }
    return "";
  }

  // ---- estat del tauler (abans de H.coleccion, que ja pinta en crear-se) ----
  let etq = "", tip = "", fp = "", q = "", cerca = false, SEL = null, ULT = [], ULTSEL = null, supClic = 0, ver = 0, HV = null, AU = null;
  let MIDA = 250; try { MIDA = +localStorage.getItem("bs-mida") || 250 } catch (e) { }
  const MQ = matchMedia("(max-width:760px)"), fi = matchMedia("(hover:hover) and (pointer:fine)"), BSID = "application/x-hub-idea";

  const C = H.coleccion({
    sec: "brainstorm", tipo: "idea", nuevo: "Nota",
    tabs: { f: "etiqueta", op: ETQ },
    defecto: () => ({ fecha: H.today(), ...desti() }),
    cap, pinta: () => pintar(),
    campos: [
      { f: "titulo", tipo: "titulo", ph: "Títol" },
      { f: "texto", tipo: "nota", ph: "Escriu la idea…" },
      { f: "etiqueta", l: "Què és", tipo: "pills", op: ETQ },
      { f: "proyecto", l: "Projecte", tipo: "proyecto" },
      { f: "archivos", l: "Gravacions, fotos i àudios", tipo: "archivos" },
      { f: "enlaces", l: "Enllaços", tipo: "links" }
    ],
    orden: (a, b) => (b.fecha || "").localeCompare(a.fecha || ""),
    fila: d => { const r = NOTA.resum(d.texto); return { t: d.titulo || r.primera || "Nota", s: d.etiqueta || "", c: COL[d.etiqueta] || "#ffcc00" } }
  });

  // ---------- dades ----------
  const SV = (p, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    cerca: SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    mobil: SV('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
    clip: SV('<path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>', 19),
    gal: SV('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>', 28),
    cam: SV('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 28),
    lnk: SV('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 28),
    nota: SV('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', 28),
    web: SV('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>', 15),
    pin: `<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M9 3h6l-1 7 3 3v1H7v-1l3-3z M11.3 14h1.4v7l-.7.8-.7-.8z" fill="currentColor"/></svg>`,
    play: `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>`,
    paperera: SV('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>', 18),
    pausa: `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>`
  };
  const host = u => { try { return new URL(u).hostname.replace(/^(www|m)\./, "") } catch (e) { return "" } };
  const lk0 = d => String(d.enlaces || "").split("\n").map(x => x.trim()).find(Boolean) || "";
  const arx = a => "/api/archivo/" + a.id;
  const durF = s => { s = Math.round(+s || 0); return s ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "" };
  // què es veu a la targeta: {k: vid|img|lnk|aud|"", src (imatge), vsrc (vídeo pujat), alb, plat, dur, n}
  function mid(d) {
    const fs = d.archivos || [], v = fs.find(a => /^video\//.test(a.tipo)), ims = fs.filter(a => /^image\//.test(a.tipo)), au = fs.find(a => /^audio\//.test(a.tipo));
    const lk = lk0(d), yv = lk && H.video(lk);
    if (d.album && d.album.guid) return { k: d.album.video ? "vid" : "img", alb: d.album.guid, plat: "Àlbum" };
    if (d.drive) return { k: d.drive.video ? "vid" : "img", src: d.thumb || "", plat: "Drive", dur: d.dur };
    if (v) return { k: "vid", vsrc: arx(v), src: d.thumb || (ims[0] ? arx(ims[0]) : ""), dur: d.dur };
    if (ims.length) return { k: "img", src: arx(ims[0]), n: ims.length };
    if (lk) return { k: yv || /^(Instagram|TikTok)$/.test(d.plat || "") ? "vid" : "lnk", src: d.thumb || (yv && yv.thumb) || "", plat: d.plat || (yv && yv.pl) || host(lk), url: lk };
    if (au) return { k: "aud", asrc: arx(au), nom: au.nombre };
    return { k: "" };
  }
  const tipusDe = d => mid(d).k || "nota";
  const MES = ["gen.", "febr.", "març", "abr.", "maig", "juny", "jul.", "ag.", "set.", "oct.", "nov.", "des."];
  const dataC = f => { if (!f) return ""; const a = H.today(); if (f === a) return "Avui"; if (f === H.addDays(a, -1)) return "Ahir"; const [y, m, dd] = f.split("-"); return +dd + " " + MES[+m - 1] + (y !== a.slice(0, 4) ? " " + y : "") };
  const ordre = (a, b) => (b.fecha || "").localeCompare(a.fecha || "") || String(b.id).localeCompare(String(a.id));
  const desti = () => ({ ...(etq && etq !== "_" ? { etiqueta: etq } : {}), ...(fp && fp !== "cap" ? { proyecto: fp } : {}) });

  // ---------- targetes ----------
  function cos(d, max) {
    const lks = new Set(String(d.enlaces || "").split("\n").map(x => x.trim()).filter(Boolean));
    const vis = String(d.texto || "").split("\n").map((raw, i) => ({ i, p: NOTA.parse(raw), raw: raw.trim() }))
      .filter(x => x.p.t.trim() && !lks.has(x.raw) && !/^https?:\/\/\S+$/.test(x.raw));
    let t = (d.titulo || "").trim();
    if (!t && vis.length && !vis[0].p.k) t = vis.shift().p.t.trim();
    else if (t && vis.length && vis[0].p.t.trim() === t) vis.shift();
    const mo = vis.slice(0, max), resta = vis.length - mo.length;
    const html = mo.map(x => x.p.k === "nck" ? `<div class="bsl ck${x.p.ok ? " ok" : ""}"><button data-bk="chk" data-id="${E(d.id)}" data-i="${x.i}" aria-label="${x.p.ok ? "Desmarcar" : "Marcar"}"></button><span>${E(x.p.t)}</span></div>`
      : x.p.k === "npt" ? `<div class="bsl pt"><span>${E(x.p.t)}</span></div>` : `<div class="bsl">${E(x.p.t)}</div>`).join("")
      + (resta > 0 ? `<div class="bsmes">+${resta} ${resta === 1 ? "línia" : "línies"}</div>` : "");
    return { t, html };
  }
  function targeta(d, pn) {
    const m = mid(d), c = COL[d.etiqueta] || "", on = SEL && SEL.has(d.id);
    const visual = m.src || m.vsrc || m.alb;
    const cs = cos(d, visual ? 3 : m.k === "lnk" || m.k === "aud" ? 5 : 10), r = NOTA.resum(d.texto);
    const insig = `${m.plat ? `<em class="bsb">${E(m.plat)}</em>` : ""}${m.dur ? `<em class="bsd">${durF(m.dur)}</em>` : m.n > 1 ? `<em class="bsd">${m.n} fotos</em>` : ""}`;
    const med = visual ? `<div class="bsm">${m.vsrc ? `<video src="${E(m.vsrc)}${m.src ? "" : "#t=0.1"}" muted playsinline loop preload="${m.src ? "none" : "metadata"}"${m.src ? ` poster="${E(m.src)}"` : ""}></video>`
      : `<img ${m.alb ? `data-alb="${E(m.alb)}"` : `src="${E(m.src)}"`} alt="" loading="lazy" draggable="false">`}${m.k === "vid" ? `<i class="bspl">${IC.play}</i>` : ""}${insig}</div>` : "";
    const lnk = !visual && m.k === "lnk" ? `<div class="bsweb">${IC.web}<span>${E(m.plat || host(m.url))}</span></div>` : "";
    const au = m.k === "aud" ? `<div class="bsau"><button data-bk="au" data-src="${E(m.asrc)}" aria-label="Escoltar">${AU && AU.src === m.asrc && !AU.a.paused ? IC.pausa : IC.play}</button><span>${E(m.nom || "Àudio")}</span></div>` : "";
    const peu = [d.etiqueta ? `<span class="bsep"><i style="background:${c}"></i>${E(d.etiqueta)}</span>` : "", !fp && d.proyecto && pn(d.proyecto) ? `<span class="bspj">${E(pn(d.proyecto))}</span>` : "", r.total ? `<span>☑ ${r.fet}/${r.total}</span>` : "", `<span class="bsdt">${E(dataC(d.fecha))}</span>`].filter(Boolean).join("");
    const buida = !visual && !lnk && !au && !cs.t && !cs.html;
    return `<article class="bst${visual ? " amb" : " nota"}${c && !visual ? " tny" : ""}${on ? " on" : ""}${d.fix ? " fix" : ""}" data-bk="obre" data-id="${E(d.id)}" style="--bc:${c || "#8e8e93"}"${fi.matches ? ' draggable="true"' : ""}>
      ${med}<div class="bsx">${lnk}${cs.t ? `<b class="bstt">${E(cs.t)}</b>` : buida ? `<b class="bstt bsbuida">Nota buida</b>` : ""}${cs.html ? `<div class="bstx">${cs.html}</div>` : ""}${au}<div class="bsf">${peu}</div></div>
      ${d.fix ? `<i class="bsfx" title="Fixada">${IC.pin}</i>` : ""}${SEL || fi.matches ? `<i class="bsck" data-bk="ck">${on ? "✓" : ""}</i>` : ""}</article>`;
  }

  // ---------- pintar ----------
  async function pintar() {
    if (el.hidden && el.querySelector(".bs")) return;
    const v = ++ver;
    const [ls0, ps] = await Promise.all([H.col("idea"), H.col("proyecto")]); if (v !== ver) return;
    cssB();
    const pn = id => (ps.find(p => p.id === id) || {}).titulo || "";
    const base = ls0.filter(d => !fp || (fp === "cap" ? !d.proyecto : d.proyecto === fp));
    const cnt = {}; base.forEach(d => { const k = d.etiqueta || "_"; cnt[k] = (cnt[k] || 0) + 1 });
    if (etq && !cnt[etq] && !ETQ.includes(etq)) etq = "";
    const l1 = base.filter(d => !etq || (etq === "_" ? !d.etiqueta : d.etiqueta === etq));
    const tcnt = {}; l1.forEach(d => { const k = tipusDe(d); tcnt[k] = (tcnt[k] || 0) + 1 });
    const ls = l1.filter(d => (!tip || tipusDe(d) === tip) && (!q || (H.valors(d) + " " + pn(d.proyecto)).toLowerCase().includes(q))).sort(ordre);
    const fx = ls.filter(d => d.fix), al = ls.filter(d => !d.fix); ULT = fx.concat(al);
    if (SEL) [...SEL].forEach(id => { if (!ls0.some(d => d.id === id)) SEL.delete(id) });
    const t = d => targeta(d, pn);
    const graella = !ls.length ? `<div class="bsbuit">${base.length ? "Res amb aquest filtre." : `Encara no hi ha res.<br>${MQ.matches ? "Apunta una idea a dalt o toca <b>+</b> per afegir fotos, vídeos o enllaços." : "Apunta una idea a dalt, o arrossega-hi fotos, vídeos o enllaços."}`}</div>`
      : (fx.length ? `<h4 class="bsgh">${IC.pin} Fixades</h4><div class="bsg">${fx.map(t).join("")}</div>${al.length ? `<h4 class="bsgh">Altres</h4>` : ""}` : "") + (al.length ? `<div class="bsg">${al.map(t).join("")}</div>` : "");
    const chEtq = `<button class="${etq ? "" : "on"}" data-bk="etq" data-v="">Totes<small>${base.length || ""}</small></button>` + ETQ.map(x => `<button class="${etq === x ? "on" : ""}" data-bk="etq" data-v="${etq === x ? "" : E(x)}" data-tg="${E(x)}"><i style="background:${COL[x]}"></i>${E(x)}<small>${cnt[x] || ""}</small></button>`).join("") + (cnt._ ? `<button class="${etq === "_" ? "on" : ""}" data-bk="etq" data-v="${etq === "_" ? "" : "_"}" data-tg="">Sense etiqueta<small>${cnt._}</small></button>` : "");
    const TIP = [["", "Tot"], ["nota", "Notes"], ["vid", "Vídeos"], ["img", "Fotos"], ["lnk", "Enllaços"], ["aud", "Àudios"]].filter(([k]) => !k || tcnt[k] || tip === k);
    const pnom = fp === "cap" ? "Sense projecte" : fp ? pn(fp) || "Projecte" : "Projecte";
    const chTip = TIP.map(([k, l]) => `<button class="${tip === k ? "on" : ""}" data-bk="tip" data-v="${k}">${l}</button>`).join("") + `<button class="${fp ? "on" : ""}" data-bk="proj">${E(pnom)} ▾</button>`;
    // escrivint (cerca o idea ràpida): només es refà el que canvia, perquè no es tanqui el teclat
    const ae = document.activeElement;
    if (el.querySelector(".bs") && ae && el.contains(ae) && /^(bsq|bsnew)$/.test(ae.id)) {
      el.querySelector("#bsgw").innerHTML = graella; el.querySelector("#bsc1").innerHTML = chEtq; el.querySelector("#bsc2").innerHTML = chTip; return despres();
    }
    const mob = MQ.matches, nova = el.querySelector("#bsnew"), esb = nova ? nova.value : "";
    el.innerHTML = `<div class="bs" style="--bsw:${MIDA}px">
      <div class="bsh"><h1>Brainstorm</h1><span style="flex:1"></span>
        ${mob ? "" : `<input class="bsqd" id="bsq" type="search" placeholder="Cerca" value="${E(q)}"><label class="bsmida" title="Mida de les targetes">${SV('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', 16)}<input type="range" id="bsmida" min="180" max="420" step="10" value="${MIDA}"></label>`}
        ${SEL ? `<button class="bslk" data-bk="fisel" style="font-weight:600">Fet</button>` : `${mob ? `<button class="bsic" data-bk="cerca" aria-label="Cercar">${IC.cerca}</button>` : ""}<button class="bsic" data-bs="album" title="Des de l'iPhone" aria-label="Des de l'iPhone">${IC.mobil}</button>${ls0.length ? `<button class="bslk" data-bk="sel">Seleccionar</button>` : ""}`}
        ${mob ? "" : `<button class="b bsadd" data-bk="nova">+ Nota</button>`}</div>
      ${mob && (cerca || q) ? `<input class="bsqm" id="bsq" type="search" placeholder="Cerca" value="${E(q)}" enterkeyhint="search">` : ""}
      <div class="bsnw"><textarea id="bsnew" rows="1" placeholder="Apunta una idea…" enterkeyhint="done">${E(esb)}</textarea><label class="bsat" title="Afegir fotos, vídeos o àudios">${IC.clip}<input type="file" id="bsup" multiple accept="image/*,video/*,audio/*" hidden></label></div>
      <div class="bsch" id="bsc1">${chEtq}</div>
      <div class="bsch bsc2" id="bsc2">${chTip}</div>
      <div id="bsgw">${graella}</div>
      ${mob ? "" : `<p class="bspeu">Arrossega aquí fotos, vídeos, àudios o enllaços, o enganxa'ls amb ⌘V · arrossega una targeta a una etiqueta per canviar-la-hi</p>`}
      ${SEL ? `<div class="bssb"><span>${SEL.size ? `<b>${SEL.size}</b><em>${SEL.size === 1 ? " seleccionada" : " seleccionades"}</em>` : "Toca per triar"}</span><button data-bk="setq" ${SEL.size ? "" : "disabled"}>Què és</button><button data-bk="sproj" ${SEL.size ? "" : "disabled"}>Projecte</button><button data-bk="sfix" ${SEL.size ? "" : "disabled"}>${SEL.size && [...SEL].every(id => (ls0.find(d => d.id === id) || {}).fix) ? "Desfixar" : "Fixar"}</button><button class="x" data-bk="sdel" aria-label="Eliminar" ${SEL.size ? "" : "disabled"}><span class="bsdl">Eliminar</span>${IC.paperera}</button></div>` : `<button class="bsfab" data-bk="mes" aria-label="Afegir">+</button>`}
    </div>`;
    auto(el.querySelector("#bsnew"));
    if (cerca && !q && mob) { const i = el.querySelector("#bsq"); if (i) i.focus() }
    despres();
  }
  // miniatures de l'àlbum d'iCloud (enllaços que caduquen) un cop pintat
  async function despres() {
    for (const im of [...el.querySelectorAll("img[data-alb]")].slice(0, 16)) {
      try { const r = await media(im.dataset.alb); const s = r.poster || (!r.video && r.src); if (s && im.isConnected) im.src = s } catch (e) { }
    }
  }
  const auto = t => { if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 220) + "px" };

  // ---------- afegir ----------
  async function nova() {
    const d = { id: H.uid("idea"), fecha: H.today(), ...desti() };
    await H.put(d, 1); C.edita(d);
    setTimeout(() => { const i = document.querySelector("#hshc input.big"); i && i.focus() }, 60);
  }
  async function rapida() {
    const t = el.querySelector("#bsnew"); if (!t) return; const v = t.value.trim(); if (!v) return;
    t.value = ""; auto(t);
    if (/^https?:\/\/\S+$/i.test(v)) return desDEnllac(v);
    await H.put({ id: H.uid("idea"), fecha: H.today(), titulo: "", texto: v, ...desti() }, 1);
  }
  const titolDe = (f, vid, aud) => {
    const n = f.name.replace(/\.\w+$/, ""), dm = H.today().split("-").reverse().slice(0, 2).join("/");
    return /^(img|image|imatge|video|vid|mov|trim|screen ?recording|grabaci[oó]n|gravaci[oó]|captura|photo|foto|rpreplay|audio|new recording|nueva grabaci[oó]n)?[\s_-]*[\d\s_.:-]*$/i.test(n) || /^[\dA-F]{8}-/.test(n)
      ? (vid ? "Gravació" : aud ? "Àudio" : "Foto") + " · " + dm : n.slice(0, 140);
  };
  async function arxius(fs) {
    fs = [...fs]; let n = 0;
    for (const [i, f] of fs.entries()) {
      if (f.size > 95 * 1048576) { H.toast(f.name + " passa de 95 MB: posa'l al Drive (botó del mòbil)"); continue }
      H.toast(fs.length > 1 ? `Pujant ${i + 1} de ${fs.length}…` : "Pujant…");
      const vid = /^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name), aud = /^audio\//.test(f.type) || /\.(m4a|mp3|wav|aac)$/i.test(f.name), img = !vid && !aud;
      try {
        let file = f; const extra = {};
        if (img && !/gif|svg/.test(f.type)) { try { const r = await MED.redueix(f); if (r && r.blob) file = new File([r.blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) } catch (e) { } }
        if (vid) try { const fr = await MED.fotograma(f); if (fr) { const pa = await H.api("POST", "archivo?nombre=miniatura.jpg", new File([fr.blob], "miniatura.jpg", { type: "image/jpeg" })); extra.thumb = "/api/archivo/" + pa.id; if (fr.dur) extra.dur = fr.dur } } catch (e) { }
        const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(file.name), file);
        await H.put({ id: H.uid("idea"), fecha: H.today(), titulo: titolDe(f, vid, aud), texto: "", ...desti(), archivos: [a], ...extra }, 1); n++;
      } catch (e) { H.toast(e && e.offline ? "Sense connexió: per pujar arxius cal internet" : e && e.error === "sin-archivos" ? "Falta activar el magatzem d'arxius a Cloudflare" : "No s'ha pogut pujar " + f.name) }
    }
    if (n) H.toast(n === 1 ? "Afegida al Brainstorm" : n + " afegides al Brainstorm");
  }
  const clau = x => String(x || "").replace(/^https?:\/\/(www\.|m\.)?/i, "").replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();
  async function desDEnllac(u) {
    u = (u || await H.pregunta("Enganxa l'enllaç: Instagram, TikTok, YouTube, Vimeo o qualsevol web.") || "").trim(); if (!u) return;
    const mu = u.match(/https?:\/\/\S+/); if (!mu) return H.toast("Ha de ser un enllaç (https://…)");
    const url = mu[0].replace(/[).,;»”']+$/, ""), nota = u.replace(mu[0], "").trim();
    const ja = (await H.col("idea")).find(d => String(d.enlaces || "").split("\n").some(l => l.trim() && clau(l) === clau(url)));
    if (ja) { H.toast("Aquest enllaç ja és al Brainstorm"); return C.edita(ja) }
    H.toast("Llegint l'enllaç…");
    const h = host(url), yv = H.video(url);
    const plat = yv ? yv.pl : /instagram\.com$/.test(h) ? "Instagram" : /tiktok\.com$/.test(h) ? "TikTok" : /pinterest\./.test(h) ? "Pinterest" : /drive\.google|docs\.google/.test(h) ? "Drive" : "";
    let m = {}; try { m = await H.api("GET", "oembed?tot=1&url=" + encodeURIComponent(url)) } catch (e) { if (e && e.offline) return H.toast("Sense connexió: per afegir enllaços cal internet") }
    let thumb = "";
    const th = m.thumb || (yv && yv.thumb) || "";
    if (th) try { // la miniatura es desa al hub (les d'Instagram caduquen)
      const r = await fetch("/api/importar?img=" + encodeURIComponent(th)); if (!r.ok) throw 0;
      const bl = await r.blob(); let x = null; try { x = await MED.redueix(new File([bl], "m.jpg", { type: bl.type })) } catch (e) { }
      thumb = "/api/archivo/" + (await H.api("POST", "archivo?nombre=miniatura.jpg", new File([x ? x.blob : bl], "miniatura.jpg", { type: "image/jpeg" }))).id;
    } catch (e) { }
    const titol = String(m.titol || "").slice(0, 140) || (plat ? "Enllaç " + (/^[AEIOU]/.test(plat) ? "d'" : "de ") + plat : h);
    await H.put({ id: H.uid("idea"), fecha: H.today(), titulo: titol, texto: [nota, url].filter(Boolean).join("\n"), enlaces: url, ...(thumb ? { thumb } : {}), ...(plat ? { plat } : {}), ...desti() }, 1);
    H.toast("Afegit al Brainstorm");
  }
  async function esborra(d) {
    (d.archivos || []).forEach(a => H.api("DELETE", "archivo/" + a.id).catch(() => { }));
    const t = /^\/api\/archivo\/([\w-]+)$/.exec(d.thumb || ""); if (t) H.api("DELETE", "archivo/" + t[1]).catch(() => { });
    await H.del(d);
  }
  function fullMes() {
    H.sheet(`<div class="bss"><div class="bssh"><h2>Afegir al Brainstorm</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div>
      <div class="bsbig">
        <button data-bm="nota"><i>${IC.nota}</i>Nota</button>
        <label><i>${IC.gal}</i>Galeria<input type="file" accept="image/*,video/*,audio/*" multiple data-bm="fit" hidden></label>
        <label class="bscam"><i>${IC.cam}</i>Càmera<input type="file" accept="image/*,video/*" capture="environment" data-bm="fit" hidden></label>
        <button data-bm="lnk"><i>${IC.lnk}</i>Enganxar enllaç</button>
      </div>
      <div class="bsrow" data-bm="ip"><span>Des d'Instagram, Fotos o el Drive<small>Compartir → «Al Brainstorm» o «Gravació al hub»</small></span><em>›</em></div></div>`);
    const box = document.getElementById("hshc");
    box.onclick = async e => {
      const b = e.target.closest("[data-bm]"); if (!b || b.tagName === "INPUT") return;
      if (b.dataset.bm === "nota") { H.cerrar(); return nova() }
      if (b.dataset.bm === "ip") { H.cerrar(); return fitxa() }
      if (b.dataset.bm === "lnk") {
        let t = ""; try { t = (await navigator.clipboard.readText() || "").trim() } catch (x) { }
        H.cerrar(); return desDEnllac(/https?:\/\//.test(t) ? t : "");
      }
    };
    box.onchange = e => { const t = e.target; if (t.dataset.bm === "fit" && t.files.length) { const fs = [...t.files]; H.cerrar(); arxius(fs) } };
  }

  // ---------- seleccionar i accions de cop ----------
  function togSel(id, e) {
    if (!SEL) SEL = new Set();
    if (e && e.shiftKey && ULTSEL && ULT.some(d => d.id === ULTSEL)) {
      const a = ULT.findIndex(d => d.id === ULTSEL), b = ULT.findIndex(d => d.id === id);
      ULT.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(d => SEL.add(d.id));
    } else if (SEL.has(id)) SEL.delete(id); else SEL.add(id);
    ULTSEL = id; pintar();
  }
  const tria = async () => (await H.col("idea")).filter(d => SEL && SEL.has(d.id));
  async function posaEtq(ids, v) {
    const ls = (await H.col("idea")).filter(d => ids.includes(d.id)); for (const d of ls) { d.etiqueta = v; await H.put(d, 1) }
    H.toast(ls.length === 1 ? (v ? "Ara és " + v : "Sense etiqueta") : ls.length + " canviades");
  }
  function fullEtq(ids) {
    H.sheet(`<div class="bss"><div class="bssh"><h2>Què és</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div>
      <div class="bstgs">${ETQ.map(x => `<button data-be="${E(x)}"><i style="background:${COL[x]}"></i>${E(x)}</button>`).join("")}<button data-be="">Sense etiqueta</button></div></div>`);
    document.getElementById("hshc").onclick = async e => { const b = e.target.closest("[data-be]"); if (!b) return; H.cerrar(); await posaEtq(ids, b.dataset.be); SEL = null; pintar() };
  }
  async function fullProj(fet) {
    const ps = await H.col("proyecto"), ideas = await H.col("idea"), us = new Set(ideas.map(d => d.proyecto).filter(Boolean));
    const ls = ps.filter(p => (H.meu(p) && p.estado !== "Acabat") || us.has(p.id)).sort((a, b) => (a.titulo || "").localeCompare(b.titulo || ""));
    H.sheet(`<div class="bss"><div class="bssh"><h2>Projecte</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div>
      <div class="bsps">${fet.tots ? `<button data-bp="">Tots els projectes</button>` : ""}<button data-bp="cap">Sense projecte</button>${ls.map(p => `<button data-bp="${E(p.id)}">${E(p.titulo || "Sense títol")}</button>`).join("")}</div></div>`);
    document.getElementById("hshc").onclick = e => { const b = e.target.closest("[data-bp]"); if (!b) return; H.cerrar(); fet.fn(b.dataset.bp) };
  }

  // ---------- esdeveniments ----------
  el.addEventListener("click", async e => {
    if (supClic && Date.now() - supClic < 600) { e.preventDefault(); e.stopPropagation(); supClic = 0; return }
    const b = e.target.closest("[data-bk]"); if (!b) return;
    const k = b.dataset.bk;
    if (k === "chk") {
      e.stopPropagation(); const d = (await H.col("idea")).find(x => x.id === b.dataset.id); if (!d) return;
      const L = String(d.texto || "").split("\n"), i = +b.dataset.i, p = NOTA.parse(L[i] || ""); if (p.k !== "nck") return;
      b.parentNode.classList.toggle("ok"); L[i] = (p.ok ? "☐ " : "☑ ") + p.t; d.texto = L.join("\n"); return H.put(d, 1);
    }
    if (k === "au") {
      e.stopPropagation(); const s = b.dataset.src;
      if (AU && AU.src === s) { if (AU.a.paused) AU.a.play(); else AU.a.pause() }
      else { if (AU) AU.a.pause(); AU = { src: s, a: new Audio(s) }; AU.a.play().catch(() => { }) }
      const btn = () => el.querySelectorAll('[data-bk="au"]').forEach(x => { x.innerHTML = AU && AU.src === x.dataset.src && !AU.a.paused ? IC.pausa : IC.play });
      AU.a.onplay = AU.a.onpause = AU.a.onended = btn; return btn();
    }
    if (k === "ck") { e.stopPropagation(); return togSel(b.closest(".bst").dataset.id, e) }
    if (k === "obre") {
      const id = b.dataset.id;
      if (SEL || (fi.matches && (e.metaKey || e.ctrlKey || e.shiftKey))) return togSel(id, e);
      const d = (await H.col("idea")).find(x => x.id === id); if (d) C.edita(d); return;
    }
    if (k === "etq") { etq = b.dataset.v; return pintar() }
    if (k === "tip") { tip = b.dataset.v; return pintar() }
    if (k === "proj") return fullProj({ tots: 1, fn: v => { fp = v; pintar() } });
    if (k === "cerca") { cerca = !cerca; if (!cerca) q = ""; return pintar() }
    if (k === "sel") { SEL = new Set(); ULTSEL = null; return pintar() }
    if (k === "fisel") { SEL = null; return pintar() }
    if (k === "nova") return nova();
    if (k === "mes") return fullMes();
    if (k === "setq") return fullEtq([...SEL]);
    if (k === "sproj") return fullProj({ fn: async v => { const ls = await tria(); for (const d of ls) { d.proyecto = v === "cap" ? "" : v; await H.put(d, 1) } H.toast(ls.length === 1 ? "Fet" : ls.length + " canviades"); SEL = null; pintar() } });
    if (k === "sfix") { const ls = await tria(), fix = !ls.every(d => d.fix); for (const d of ls) { d.fix = fix ? 1 : 0; await H.put(d, 1) } SEL = null; return pintar() }
    if (k === "sdel") return delSel();
  });
  async function delSel() {
    const ls = await tria(); if (!ls.length) return;
    if (!await H.confirma(ls.length === 1 ? "Eliminar aquesta nota? No es pot desfer." : `Eliminar ${ls.length} notes? No es pot desfer.`, { ok: "Eliminar", perill: 1 })) return;
    for (const d of ls) await esborra(d); SEL = null; H.toast(ls.length === 1 ? "Eliminada" : ls.length + " eliminades"); pintar();
  }
  el.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "bsq") { q = t.value.toLowerCase(); pintar() }
    if (t.id === "bsnew") auto(t);
    if (t.id === "bsmida") { MIDA = +t.value; el.querySelector(".bs").style.setProperty("--bsw", MIDA + "px"); try { localStorage.setItem("bs-mida", MIDA) } catch (x) { } }
  });
  el.addEventListener("keydown", e => {
    if (e.target.id === "bsnew" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); rapida() }
    if (e.target.id === "bsnew" && e.key === "Escape") { e.target.value = ""; auto(e.target); e.target.blur() }
  });
  el.addEventListener("change", e => { const t = e.target; if (t.id === "bsup" && t.files.length) { const fs = [...t.files]; t.value = ""; arxius(fs) } });
  // teclat: ⌘A, Esc, Supr
  document.addEventListener("keydown", e => {
    if (el.hidden || !document.getElementById("hsh").hidden) return;
    const a = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a" && ULT.length) { e.preventDefault(); SEL = new Set(ULT.map(d => d.id)); return pintar() }
    if (e.key === "Escape" && SEL) { SEL = null; return pintar() }
    if ((e.key === "Delete" || e.key === "Backspace") && SEL && SEL.size) { e.preventDefault(); delSel() }
  });
  // mantenir premut (dit o llapis) = seleccionar
  let LP = null;
  el.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return; const t = e.target.closest(".bst"); if (!t || e.target.closest('[data-bk="chk"],[data-bk="au"]')) return;
    LP = { x: e.clientX, y: e.clientY, tm: setTimeout(() => { LP = null; supClic = Date.now(); try { navigator.vibrate && navigator.vibrate(10) } catch (x) { } if (!SEL) SEL = new Set(); SEL.add(t.dataset.id); ULTSEL = t.dataset.id; pintar() }, 450) };
  });
  el.addEventListener("pointermove", e => { if (LP && Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 8) { clearTimeout(LP.tm); LP = null } });
  ["pointerup", "pointercancel"].forEach(ev => el.addEventListener(ev, () => { if (LP) { clearTimeout(LP.tm); LP = null } }));
  // clic dret
  el.addEventListener("contextmenu", async e => {
    const t = e.target.closest(".bst"); if (!t) return; e.preventDefault(); if (!fi.matches) return;
    const d = (await H.col("idea")).find(x => x.id === t.dataset.id); if (!d) return;
    const ids = SEL && SEL.has(d.id) ? [...SEL] : [d.id];
    if (ids.length > 1) return H.menu(e.clientX, e.clientY, [{ l: "Què és…", fn: () => fullEtq(ids) }, "-", { l: `Eliminar ${ids.length} notes`, perill: 1, fn: delSel }]);
    const lk = lk0(d);
    H.menu(e.clientX, e.clientY, [{ l: "Obrir", fn: () => C.edita(d) }, ...(lk ? [{ l: "Obrir l'enllaç", fn: () => window.open(H.url(lk), "_blank", "noopener") }] : []),
      { l: d.fix ? "Desfixar" : "Fixar a dalt", fn: () => { d.fix = d.fix ? 0 : 1; H.put(d, 1) } }, { l: "Què és…", fn: () => fullEtq([d.id]) },
      "-", { l: "Eliminar", perill: 1, fn: async () => { if (await H.confirma("Eliminar aquesta nota? No es pot desfer.", { ok: "Eliminar", perill: 1 })) { await esborra(d); H.toast("Eliminada") } } }]);
  });
  // vídeos que es mouen en passar-hi el ratolí
  el.addEventListener("mouseover", e => {
    if (!fi.matches) return; const t = e.target.closest(".bst"); if (t === HV) return;
    if (HV) { const v = HV.querySelector("video"); if (v) v.pause() }
    HV = t; const v = t && t.querySelector(".bsm video"); if (v) { if (v.preload === "none") v.preload = "auto"; v.play().catch(() => { }) }
  });
  el.addEventListener("mouseleave", () => { if (HV) { const v = HV.querySelector("video"); if (v) v.pause() } HV = null });
  // arrossegar targetes a una etiqueta; arxius i enllaços de fora al tauler
  el.addEventListener("dragstart", e => {
    const t = e.target.closest && e.target.closest(".bst"); if (!t) return;
    const ids = SEL && SEL.has(t.dataset.id) ? [...SEL] : [t.dataset.id];
    e.dataTransfer.setData(BSID, JSON.stringify(ids)); e.dataTransfer.effectAllowed = "move"; el.classList.add("bsarr");
  });
  el.addEventListener("dragend", () => { el.classList.remove("bsarr"); el.querySelectorAll(".bssobre").forEach(x => x.classList.remove("bssobre")) });
  const deFora = dt => !dt.types.includes(BSID) && (dt.types.includes("Files") || dt.types.includes("text/uri-list"));
  el.addEventListener("dragover", e => {
    const dt = e.dataTransfer, ch = e.target.closest && e.target.closest("[data-tg]");
    if (dt.types.includes(BSID)) { if (ch) { e.preventDefault(); el.querySelectorAll(".bssobre").forEach(x => x !== ch && x.classList.remove("bssobre")); ch.classList.add("bssobre") } return }
    if (deFora(dt)) { e.preventDefault(); el.classList.add("drop") }
  });
  el.addEventListener("dragleave", e => { if (!el.contains(e.relatedTarget)) el.classList.remove("drop"); const ch = e.target.closest && e.target.closest("[data-tg]"); if (ch && !ch.contains(e.relatedTarget)) ch.classList.remove("bssobre") });
  el.addEventListener("drop", async e => {
    el.classList.remove("drop", "bsarr"); const dt = e.dataTransfer;
    if (dt.types.includes(BSID)) { const ch = e.target.closest("[data-tg]"); if (!ch) return; e.preventDefault(); let ids = []; try { ids = JSON.parse(dt.getData(BSID)) } catch (x) { } if (ids.length) { await posaEtq(ids, ch.dataset.tg); if (SEL) SEL = null; pintar() } return }
    const fs = [...dt.files].filter(f => /^(image|video|audio)\//.test(f.type) || /\.(heic|mov|mp4|m4v|jpe?g|png|webp|m4a|mp3|wav)$/i.test(f.name));
    if (fs.length) { e.preventDefault(); return arxius(fs) }
    const u = (dt.getData("text/uri-list") || dt.getData("text/plain") || "").split("\n").find(l => /^https?:\/\//i.test(l.trim()));
    if (u) { e.preventDefault(); desDEnllac(u.trim()) }
  });
  document.addEventListener("paste", e => {
    if (el.hidden || !document.getElementById("hsh").hidden) return;
    const a = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    const fs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^(image|video|audio)\//.test(f.type));
    if (fs.length) { e.preventDefault(); return arxius(fs) }
    const t = (e.clipboardData && e.clipboardData.getData("text") || "").trim(); if (!t) return;
    e.preventDefault();
    if (/^https?:\/\/\S+$/i.test(t)) return desDEnllac(t);
    H.put({ id: H.uid("idea"), fecha: H.today(), titulo: "", texto: t.slice(0, 20000), ...desti() }, 1).then(() => H.toast("Nota nova amb el text enganxat"));
  });
  MQ.addEventListener("change", () => { if (!el.hidden) pintar() });
  window.addEventListener("hub-sec", e => { if (e.detail !== "brainstorm") { SEL = null; cerca = false; if (AU) AU.a.pause() } });

  function cssB() {
    if (document.getElementById("bs-css")) return;
    const st = document.createElement("style"); st.id = "bs-css";
    st.textContent = `
.bsmed{margin:10px 0 4px}.bsmed video,.bsmed img{display:block;max-width:100%;max-height:70vh;border-radius:12px;background:#000}.bsmed small{display:block;margin-top:4px;color:var(--mut)}
html:has(#s-brainstorm:not([hidden]) .bs),body:has(#s-brainstorm:not([hidden]) .bs){overflow-x:clip}
body:has(#s-brainstorm:not([hidden]) .bs) .head{display:none}
.bs{margin:-6px -12px 0;contain:inline-size;overflow-x:clip;padding-bottom:calc(150px + env(safe-area-inset-bottom,0px));-webkit-tap-highlight-color:transparent}
.bsh{display:flex;align-items:center;gap:4px;padding:0 6px 0 8px;min-height:44px}
.bsh h1{font-size:26px;font-weight:700;letter-spacing:-.02em;margin:0}
.bslk{border:0;background:none;color:var(--tint,#007aff);font-size:16px;padding:8px 6px;cursor:pointer}
.bsic{border:0;background:none;color:var(--tint,#007aff);width:38px;height:38px;display:grid;place-items:center;cursor:pointer;border-radius:19px}
.bsqm{display:block;margin:4px 8px 6px;width:calc(100% - 16px);box-sizing:border-box;border-radius:10px;background:var(--fill,rgba(118,118,128,.12));border:0;padding:9px 12px;font-size:16px}
.bsnw{display:flex;align-items:flex-end;gap:4px;margin:6px 8px 4px;padding:4px 4px 4px 14px;border-radius:16px;background:var(--card);box-shadow:var(--sh,0 1px 3px rgba(0,0,0,.08))}
.bsnw textarea{flex:1;min-width:0;border:0!important;background:transparent!important;box-shadow:none!important;outline:0;resize:none;font:inherit;font-size:16px;line-height:1.35;padding:9px 0;margin:0;color:var(--ink);min-height:0}
.bsnw textarea::placeholder{color:var(--mut)}
.bsat{flex:none;width:38px;height:38px;display:grid;place-items:center;color:var(--mut);cursor:pointer;border-radius:12px;margin:0;text-transform:none;letter-spacing:0}
.bsat:hover{color:var(--tint,#007aff);background:var(--fill)}
.bsch{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 8px 0}
.bsch::-webkit-scrollbar{display:none}
.bsch button{flex:none;display:inline-flex;align-items:center;gap:6px;border:0;border-radius:16px;padding:6px 12px;font-size:14px;font-weight:500;background:var(--fill,rgba(118,118,128,.12));color:var(--ink);cursor:pointer;white-space:nowrap;transition:transform .15s,background .15s}
.bsch button i{width:8px;height:8px;border-radius:4px;flex:none}
.bsch button small{font-size:12px;color:var(--mut);font-weight:400}.bsch button small:empty{display:none}
.bsch button.on{background:var(--ink);color:var(--bg)}.bsch button.on small{color:inherit;opacity:.7}
.bsc2 button{font-size:13px;padding:5px 11px;font-weight:400;background:transparent;box-shadow:inset 0 0 0 1px var(--sep,rgba(0,0,0,.12))}
.bsc2 button.on{background:var(--ink);box-shadow:none}
.bsgh{display:flex;align-items:center;gap:5px;margin:16px 10px 0;font-size:12px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.bsg{columns:2;column-gap:8px;padding:10px 8px 0}
.bst{break-inside:avoid;display:block;margin:0 0 8px;border-radius:14px;overflow:hidden;position:relative;background:var(--card);box-shadow:var(--sh,0 1px 3px rgba(0,0,0,.08));cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform .15s,box-shadow .15s}
.bst:active{transform:scale(.97)}
.bst.tny{background:color-mix(in srgb,var(--bc) 14%,var(--card))}
.bsm{position:relative;background:var(--fill,#eee)}
.bsm img,.bsm video{display:block;width:100%;height:auto;min-height:70px;max-height:460px;object-fit:cover;pointer-events:none}
.bspl{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:19px;display:grid;place-items:center;color:#fff;background:rgba(0,0,0,.38);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-style:normal;transition:opacity .2s;pointer-events:none}
.bspl svg{margin-left:2px}
.bsb{position:absolute;left:7px;top:7px;font-style:normal;font-size:11px;font-weight:600;padding:2px 7px;border-radius:7px;background:rgba(0,0,0,.55);color:#fff;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.bsd{position:absolute;right:7px;bottom:7px;font-style:normal;font-size:11px;font-weight:600;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.55);color:#fff}
.bsx{padding:10px 12px 10px}
.bstt{display:block;font-size:15px;font-weight:600;line-height:1.28;color:var(--ink);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.bsbuida{color:var(--mut);font-weight:500}
.bstx{margin-top:4px;font-size:14px;line-height:1.38;color:var(--ink2,var(--ink));overflow-wrap:anywhere}
.bst.amb .bstx{color:var(--mut);font-size:13px}
.bsl{min-height:1.38em}
.bsl.pt,.bsl.ck{display:flex;gap:7px;align-items:flex-start}
.bsl.pt::before{content:"";flex:none;width:5px;height:5px;border-radius:3px;background:currentColor;margin:.52em 3px 0 4px;opacity:.7}
.bsl.ck button{flex:none;width:18px;height:18px;margin:1px 0 0;padding:0;border-radius:9px;border:1.6px solid var(--mut);background:transparent;cursor:pointer;display:grid;place-items:center}
.bsl.ck.ok button{border-color:var(--bc);background:var(--bc)}
.bsl.ck.ok button::after{content:"";width:5px;height:9px;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
.bst:not(.tny) .bsl.ck.ok button{border-color:var(--tint,#007aff);background:var(--tint,#007aff)}
.bsl.ck.ok span{color:var(--mut);text-decoration:line-through}
.bsmes{font-size:12px;color:var(--mut);margin-top:3px}
.bsweb{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mut);margin-bottom:5px}
.bsweb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bsau{display:flex;align-items:center;gap:9px;margin-top:6px}
.bsau button{flex:none;width:36px;height:36px;border-radius:18px;border:0;background:var(--tint,#007aff);color:#fff;display:grid;place-items:center;cursor:pointer}
.bsau button svg{margin-left:1px}
.bsau span{font-size:13px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.bsf{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:8px;font-size:11.5px;color:var(--mut)}
.bsf span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.bsep{display:inline-flex;align-items:center;gap:4px;font-weight:500}.bsep i{width:7px;height:7px;border-radius:4px}
.bsdt{margin-left:auto}
.bsfx{position:absolute;right:8px;top:8px;width:22px;height:22px;border-radius:11px;display:grid;place-items:center;background:var(--card);color:var(--ink);font-style:normal;box-shadow:0 1px 4px rgba(0,0,0,.18)}
.bst.amb .bsfx{background:rgba(0,0,0,.5);color:#fff;box-shadow:none}
.bsck{position:absolute;right:8px;top:8px;width:24px;height:24px;border-radius:12px;border:2px solid #fff;background:rgba(0,0,0,.28);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700;font-style:normal;box-shadow:0 1px 4px rgba(0,0,0,.25);z-index:2}
.bst.nota .bsck{border-color:var(--mut);background:var(--card)}
.bst.on .bsck{background:var(--tint,#007aff);border-color:#fff}
.bst.on{box-shadow:0 0 0 3px var(--tint,#007aff)}
.bs:has(.bssb) .bsfx{display:none}
.bst.nota .bstt,.bst.nota .bsweb{padding-right:24px}
.bsbuit{padding:40px 24px;text-align:center;color:var(--mut);font-size:15px;line-height:1.45}
.bsfab{position:fixed;right:18px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:20;width:58px;height:58px;border-radius:29px;border:0;background:var(--tint,#007aff);color:#fff;font-size:32px;font-weight:300;line-height:1;box-shadow:0 8px 24px rgba(0,0,0,.22);cursor:pointer;display:grid;place-items:center}
.bsfab:active{transform:scale(.94)}
.bssb{position:fixed;left:12px;right:12px;box-sizing:border-box;bottom:calc(86px + env(safe-area-inset-bottom,0px));z-index:20;display:flex;align-items:center;gap:6px;padding:8px 8px 8px 16px;border-radius:24px;background:var(--lgBg,var(--card));-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);box-shadow:0 6px 22px rgba(0,0,0,.16);border:.5px solid var(--sep,rgba(0,0,0,.08));font-size:14px;overflow-x:auto;scrollbar-width:none}
.bssb span{flex:1;min-width:0;color:var(--mut);white-space:nowrap}.bssb span b{color:var(--ink);font-weight:600}
@media(max-width:760px){.bssb{gap:4px;padding:7px 7px 7px 14px}.bssb span em{display:none}.bssb button{padding:8px 9px;font-size:13.5px}.bssb button.x{padding:7px 8px}}
.bssb span em{font-style:normal}
.bssb button.x svg{display:none}
@media(max-width:760px){.bssb button.x .bsdl{display:none}.bssb button.x svg{display:block}}
.bssb button{flex:none;border:0;background:var(--fill);color:var(--tint,#007aff);font-size:14px;font-weight:600;padding:8px 11px;border-radius:18px;cursor:pointer}
.bssb button.x{color:#ff3b30}.bssb button:disabled{opacity:.4}
.bspeu{display:none}
#hshc:has(.bss) > .top > .t{display:none}
.bss h2{margin:2px 0 14px;font-size:22px}
.bssh{display:flex;align-items:center;justify-content:space-between;margin:2px 0 12px}.bssh h2{margin:0}
.bsbig{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.bsbig>*{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:96px;border-radius:16px;border:0;background:var(--fill2,rgba(118,118,128,.08));color:var(--ink);font-size:15px;font-weight:500;cursor:pointer;margin:0;text-transform:none;letter-spacing:0}
.bsbig i{color:var(--tint,#007aff);font-style:normal;display:grid}
.bsbig>*:active{transform:scale(.97)}
.bsrow{display:flex;align-items:center;gap:10px;margin-top:10px;padding:13px 14px;border-radius:14px;background:var(--fill2,rgba(118,118,128,.08));font-size:15px;cursor:pointer;color:var(--ink)}
.bsrow span{flex:1}.bsrow small{display:block;font-size:12px;color:var(--mut);margin-top:2px}.bsrow em{font-style:normal;color:var(--mut)}
.bstgs{display:flex;flex-wrap:wrap;gap:8px}
.bstgs button,.bsps button{display:inline-flex;align-items:center;gap:7px;border:0;border-radius:18px;padding:9px 14px;font-size:15px;background:var(--fill,#eee);color:var(--ink);cursor:pointer}
.bstgs button i{width:9px;height:9px;border-radius:5px}
.bsps{display:flex;flex-direction:column;gap:6px}.bsps button{border-radius:12px;justify-content:flex-start;text-align:left}
@media(min-width:761px){
  .bs{margin:0;contain:none;padding-bottom:90px}
  .bsh{padding:0;gap:10px;min-height:52px}.bsh h1{font-size:30px}
  .bsqd{display:block;width:240px;margin:0;border-radius:10px;background:var(--fill,rgba(118,118,128,.12));border:0;padding:8px 12px;font-size:14px}
  .bsmida{display:flex;align-items:center;gap:6px;color:var(--mut);margin:0;text-transform:none;letter-spacing:0}.bsmida input{width:110px;margin:0}
  .bsadd{display:inline-flex;margin:0}
  .bsnw{margin:10px 0 2px;max-width:640px}
  .bsnw textarea{font-size:15px}
  .bsch{padding:10px 0 0;flex-wrap:wrap}
  .bsgh{margin:20px 2px 0}
  .bsg{columns:var(--bsw,250px) auto;column-gap:14px;padding:12px 0 0}
  .bst{margin-bottom:14px}
  .bst:active{transform:none}
  .bst:hover{box-shadow:0 8px 24px rgba(0,0,0,.13);transform:translateY(-1px)}
  .bst:hover .bspl{opacity:0}
  .bst .bsck{opacity:0;transition:opacity .15s;cursor:pointer}
  .bst:hover .bsck,.bst.on .bsck,.bs:has(.bssb) .bsck{opacity:1}
  .bst:hover .bsfx{opacity:0}
  .bsarr .bsch button[data-tg]{box-shadow:inset 0 0 0 1.5px var(--tint,#007aff)}
  .bsch button.bssobre{background:var(--tint,#007aff)!important;color:#fff!important;transform:scale(1.08)}
  .bspeu{display:block;font-size:12px;color:var(--mut);margin:18px 0 0}
  .bssb{left:50%;right:auto;transform:translateX(-50%);bottom:28px;width:auto;min-width:480px}
  .bsfab{display:none}
  .bsbig .bscam{display:none}
  #s-brainstorm.drop .bs::before{content:"";position:fixed;inset:16px;border:3px dashed var(--tint,#007aff);border-radius:24px;background:color-mix(in srgb,var(--tint,#007aff) 8%,transparent);z-index:30;pointer-events:none}
  #s-brainstorm.drop .bs::after{content:"Deixa-ho anar per afegir-ho al Brainstorm";position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);font-size:22px;font-weight:600;color:var(--tint,#007aff);background:var(--card);padding:14px 22px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.15);z-index:31;pointer-events:none}
}
@media(prefers-reduced-motion:reduce){.bst,.bsch button{transition:none}}`;
    document.head.appendChild(st);
  }

  // ---- àlbum compartit de l'iPhone ----
  const cfgDoc = async () => { try { return (await H.api("GET", "doc/" + encodeURIComponent("ajust:album"))).data || {} } catch (e) { return {} } };
  let sync0 = 0;
  async function sincronitza(forca) {
    if (!forca && Date.now() - sync0 < 3 * 60e3) return; sync0 = Date.now();
    const c = await cfgDoc(); if (!c.url) return null;
    try { const r = await H.api("POST", "album/sync", {}); if (r.nous) { await H.col("idea", true); H.refresca(); H.toast(r.nous === 1 ? "1 cosa nova de l'àlbum" : r.nous + " coses noves de l'àlbum") } return r }
    catch (e) { if (forca) H.toast((e && e.error) || "No s'ha pogut llegir l'àlbum"); return e }
  }
  el.addEventListener("click", e => { if (e.target.closest('[data-bs="album"]')) fitxa() });
  // en entrar a Brainstorm (i, mentre hi ets, cada 3 minuts)
  new MutationObserver(() => { if (!el.hidden) { sincronitza(); pintar() } }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
  setInterval(() => { if (!el.hidden && document.visibilityState === "visible") sincronitza() }, 3 * 60e3);
  setTimeout(() => sincronitza(), 4000);

  // «Des de l'iPhone»: drecera de Fotos (vídeo o foto → POST ?f=1) i d'enllaços (?b=). L'àlbum compartit (més amunt) queda només
  // per als àlbums antics amb «Sitio web público»; els d'iOS 26 no tenen web pública i no es poden llegir.
  async function fitxa() {
    let base = ""; try { base = (await H.api("GET", "drecera")).url.replace(/\?u=$/, "") } catch (e) { }
    const c = await cfgDoc();
    const drv = await H.api("GET", "drive/estat").catch(() => ({}));
    H.sheet(`<h2 style="margin-top:4px">Des de l'iPhone</h2>
      <h3>Carpeta del Drive</h3>
      ${drv.connectat ? `<p class="em" style="margin-top:0">Tot el que posis a <b>PABLO hub › Brainstorm</b> del Drive de mitjans es converteix en una nota (el pont hi passa cada 10 minuts). El vídeo es queda al Drive, sense límit de mida; al hub només hi ha la miniatura. Si fas subcarpetes (Videoclip, Escena…), serà l'etiqueta de la nota.</p>
      <ol class="pasos"><li>A Fotos, tria la gravació → Compartir → <b>Drive</b> → canvia al compte de mitjans si cal → carpeta <b>PABLO hub › Brainstorm</b> → Subir.</li>
      <li>Si la carpeta encara no hi és, toca «Revisar el Drive ara» i el pont la crea.</li></ol>
      <div class="ls"><button class="b2" data-bs="sync">Revisar el Drive ara</button>${drv.arrel ? `<a class="b2" href="${E(drv.arrel)}" target="_blank" rel="noopener">Obrir PABLO hub al Drive</a>` : ""}</div>
      <p class="em">Abans, una sola vegada: Configuració → Drive → torna a enganxar el codi nou de <b>pont-drive.gs</b> a script.google.com i desa (és el que sap llegir la carpeta Brainstorm).</p>` : `<p class="em" style="margin-top:0">El Drive de mitjans no està connectat: Configuració → Drive.</p>`}
      <h3 style="margin-top:18px">Dreceres d'Atajos</h3>
      <p class="em" style="margin-top:0">Per si vols enviar-ho directe al hub (màxim 95 MB) o enllaços. Les dues surten al menú Compartir.</p>
      <h3>Gravacions i fotos → «Gravació al hub»</h3>
      <ol class="pasos">
        <li>Atajos → <b>+</b> → nom <b>Gravació al hub</b>. A la ⓘ de baix, activa <b>«Mostrar en hoja de compartir»</b> i deixa només <b>Imágenes</b> i <b>Contenido multimedia</b>.</li>
        <li>Acció <b>«Codificar contenido multimedia»</b> amb l'entrada de l'atajo; obre-la i tria <b>720p</b> (així gairebé tot cap en els 95 MB).</li>
        <li>Acció <b>«Obtener contenido de URL»</b>: enganxa l'enllaç d'aquí sota. Obre-la: Método <b>POST</b>, Cuerpo de la solicitud <b>Archivo</b> → <b>Contenido codificado</b>.</li>
        <li>Acció <b>«Mostrar notificación»</b> amb el «Contenido de la URL» (diu si ha anat bé).</li>
        <li>A Fotos, a una gravació: Compartir → «Gravació al hub». Queda com a nota amb el vídeo.</li>
      </ol>
      <div class="ls"><code style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(base ? base + "?f=1" : "Obre Configuració → Dreceres per crear l'enllaç")}</code>${base ? `<button class="b2" data-bs="cp" data-v="${E(base + "?f=1")}">Copiar</button>` : ""}</div>
      <h3 style="margin-top:18px">Enllaços d'Instagram, TikTok… → «Al Brainstorm»</h3>
      <p class="em">Duplica «Contactat al hub» i canvia el final <b>?u=</b> per <b>?b=</b> (pas a pas a Configuració → Dreceres). Després, a un reel: Compartir → «Al Brainstorm».</p>
      <div class="ls"><code style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(base ? base + "?b=" : "")}</code>${base ? `<button class="b2" data-bs="cp" data-v="${E(base + "?b=")}">Copiar</button>` : ""}</div>
      ${c.url ? `<p class="em" style="margin-top:18px">Àlbum compartit connectat: els àlbums nous d'iOS 26 no tenen web pública i el hub no els pot llegir. <button class="del" data-bs="treu">Desconnectar l'àlbum</button></p>` : ""}`);
    const box = document.getElementById("hshc");
    box.onclick = async e => {
      const b = e.target.closest("[data-bs]"); if (!b) return;
      if (b.dataset.bs === "sync") { b.disabled = true; b.textContent = "Revisant…"; try { const r = await H.api("POST", "drive/sincronitza", {}); if (r.nous) { await H.col("idea", true); H.refresca() } H.toast(r.nous ? r.nous + (r.nous === 1 ? " arxiu nou" : " arxius nous") : "Res de nou") } catch (x) { H.toast((x && x.error) || "No s'ha pogut revisar") } b.disabled = false; b.textContent = "Revisar el Drive ara"; return }
      if (b.dataset.bs === "cp") { try { await navigator.clipboard.writeText(b.dataset.v); H.toast("Copiat") } catch (x) { H.pregunta("Copia l'enllaç:", b.dataset.v) } return }
      if (b.dataset.bs === "treu") { const d = Object.assign({}, await cfgDoc(), { id: "ajust:album" }); d.url = ""; delete d.error; await H.put(d, 1); return fitxa() }
    };
  }
})();
