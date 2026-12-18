// Localitzacions (window.LOC, 16 des. 2026): base de dades de llocs, compartida per tot el hub.
// Doc "loc:<id>": {nom, adreca, url (enllaç de Google Maps o Apple Maps), plat (Google/Apple), lat, lng,
//   img (miniatura del lloc treta de l'enllaç, al magatzem), fotos:[{id, img, nom, w, h, data, font}], notes, contacte,
//   proyectos:[], data}
// Vincles: escena del guió tècnic `e.loc`, pla del GT `p.loc` (si no en té, el de l'escena), banda de SET del pla de rodatge `f.loc`
// (si no en té, la dels plans del GT que té a sota). La secció és sections/localitzacions.js.
window.LOC = (() => {
  const E = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const url = id => "/api/archivo/" + id, uid = () => Math.random().toString(36).slice(2, 9);
  let N = {};
  const omple = l => { N = {}; (l || []).forEach(x => N[x.id] = x); return l };
  const carrega = force => H.col("loc", force).then(omple);
  H.onChange(() => { H.col("loc").then(omple).catch(() => { }) }, 1);
  carrega().catch(() => { });
  const get = id => id && N[id], nom = id => { const n = (get(id) || {}).nom || ""; return esUrlTxt(n) ? "Sense nom" : n };

  // ---------- categories (Cases, Carreteres…) ----------
  // `d.cats` = [noms]; la llista i l'ordre a `ajust:loccats` {l:[noms]} (si no existeix, DEFC; no es desa fins que es toca)
  const DEFC = ["Cases", "Pisos", "Carreteres", "Bars i restaurants", "Natura", "Platges", "Carrers i places", "Naus i indústria"];
  const cats = async () => { const a = (await H.col("ajust")).find(x => x.id === "ajust:loccats"); const l = a ? (a.l || []).slice() : DEFC.slice(); (await H.col("loc")).forEach(x => (x.cats || []).forEach(c => { if (!l.includes(c)) l.push(c) })); return l };
  const desaCats = l => H.put({ id: "ajust:loccats", l }, 1);
  async function novaCat() { const t = ((await H.pregunta("Nom de la categoria nova (p. ex. Cases, Carreteres)")) || "").trim(); if (!t) return ""; const l = await cats(); if (!l.some(x => x.toLowerCase() === t.toLowerCase())) await desaCats(l.concat(t)); return l.find(x => x.toLowerCase() === t.toLowerCase()) || t }
  // full per canviar el nom, ordenar o treure categories (canviar-ne el nom o treure-la s'aplica a totes les localitzacions)
  async function editaCats(fet) {
    const pinta = async () => {
      const l = await cats(), ls = await H.col("loc"), n = c => ls.filter(x => (x.cats || []).includes(c)).length;
      H.sheet(`<h2 style="margin-top:0;font-size:20px;color:var(--ink);text-transform:none;letter-spacing:0">Categories</h2>
        ${l.map((c, i) => `<div class="row" style="margin-bottom:6px"><input data-lcc="${i}" value="${E(c)}"><span class="em" style="margin:0 6px;white-space:nowrap">${n(c) || ""}</span><button class="b2" data-lcm="${i}" ${i ? "" : "disabled"} title="Pujar">↑</button><button class="b2" data-lcd="${i}" title="Treure">×</button></div>`).join("")}
        <button class="b2" data-lcn style="margin-top:6px">+ Categoria</button>
        <div class="sfoot"><span></span><button class="b" data-k="cerrar">Fet</button></div>`, () => { const b = document.getElementById("hshc"); b.onclick = b.onchange = null; fet && fet() });
      const box = document.getElementById("hshc");
      box.onchange = async e => { const i = e.target.dataset.lcc; if (i == null) return; const l = await cats(), vell = l[+i], nou = e.target.value.trim(); if (!nou || nou === vell) return pinta(); if (l.includes(nou)) { l.splice(+i, 1) } else l[+i] = nou; await desaCats(l); for (const x of await H.col("loc")) if ((x.cats || []).includes(vell)) { x.cats = [...new Set(x.cats.map(c => c === vell ? nou : c))]; await H.put(x, 1) } pinta() };
      box.onclick = async e => {
        const b = e.target.closest("[data-lcm],[data-lcd],[data-lcn]"); if (!b) return; const l = await cats();
        if (b.dataset.lcn != null) { await novaCat(); return pinta() }
        if (b.dataset.lcm != null) { const i = +b.dataset.lcm; [l[i - 1], l[i]] = [l[i], l[i - 1]]; await desaCats(l); return pinta() }
        const c = l[+b.dataset.lcd], ls = (await H.col("loc")).filter(x => (x.cats || []).includes(c));
        if (ls.length && !await H.confirma(`Treure la categoria «${c}»? Les ${ls.length} localitzacions que la tenen es queden, però sense aquesta categoria.`, { ok: "Treure" })) return;
        for (const x of ls) { x.cats = x.cats.filter(y => y !== c); await H.put(x, 1) }
        await desaCats(l.filter(y => y !== c)); pinta();
      };
    };
    pinta();
  }

  // ---------- mapes ----------
  const gmaps = l => l.lat != null ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}` : l.plat === "Google" && l.url ? l.url : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.adreca || l.nom || "")}`;
  const amaps = l => l.lat != null ? `https://maps.apple.com/?ll=${l.lat},${l.lng}&q=${encodeURIComponent(l.nom || "Localització")}` : l.plat === "Apple" && l.url ? l.url : `https://maps.apple.com/?q=${encodeURIComponent(l.adreca || l.nom || "")}`;
  // mapa de 2×2 rajoles d'OpenStreetMap amb el punt a dins (sense clau)
  function mapa(l, z = 16) {
    if (l.lat == null) return "";
    const n = 2 ** z, x = (l.lng + 180) / 360 * n, r = l.lat * Math.PI / 180, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
    const x0 = Math.floor(x - .5), y0 = Math.floor(y - .5), t = (a, b) => `<img src="https://tile.openstreetmap.org/${z}/${a}/${b}.png" alt="" loading="lazy" draggable="false">`;
    return `<span class="lcmap"><span class="lcmg" style="transform:translate(-${((x - x0) / 2 * 100).toFixed(2)}%,-${((y - y0) / 2 * 100).toFixed(2)}%)">${t(x0, y0)}${t(x0 + 1, y0)}${t(x0, y0 + 1)}${t(x0 + 1, y0 + 1)}</span><i class="lcpin"></i></span>`;
  }
  const portada = l => (l.fotos || []).find(f => f.img) || (l.img ? { img: l.img } : null);
  // miniatura: la primera foto, la imatge de l'enllaç o el mapa
  const thumb = l => { const p = l && portada(l); return p ? `<img src="${url(p.img)}" alt="" loading="lazy">` : l && l.lat != null ? mapa(l) : `<span class="lcno">📍</span>` };
  // xip petit per al GT i el pla de rodatge
  const chip = (id, buit, hered) => { const l = get(id); return l ? `<span class="lcchip${hered ? " her" : ""}"><span class="lcct">${thumb(l)}</span><span class="lccn">${E(nom(id) || "Sense nom")}</span></span>` : `<span class="lcchip buit">${E(buit || "📍 Localització")}</span>` };

  // ---------- crear ----------
  async function baixaImg(src) {
    const r = await fetch("/api/importar?img=" + encodeURIComponent(src)); if (!r.ok) throw 0;
    const bl = await r.blob(); let x = null; try { x = await MED.redueix(new File([bl], "l.jpg", { type: bl.type || "image/jpeg" })) } catch (e) { }
    return (await H.api("POST", "archivo?nombre=" + encodeURIComponent("localitzacio.jpg"), new File([x ? x.blob : bl], "localitzacio.jpg", { type: "image/jpeg" }))).id;
  }
  const esUrlTxt = t => /^(https?:\/\/|www\.)|\.(com|gl|app|es|cat)\//i.test(String(t || "").trim());
  const esUrl = u => /^https?:\/\/\S+$/i.test(u) || /^(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple(\.com)?|(www\.)?google\.[a-z.]+\/maps)\//i.test(u);
  // a partir d'un enllaç de Maps (o d'un nom): torna el doc (nou o el que ja hi era)
  // noms sense accents ni majúscules per comparar; un nom ja usat per una altra localització rep « 2», « 3»…
  const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const perNom = (t, menys) => { const n = norm(t); return n ? Object.values(N).find(x => x.id !== menys && norm(x.nom) === n) : null };
  const nomUnic = (t, menys) => { let n = String(t || "").trim(); if (!n || !perNom(n, menys)) return n; let k = 2; while (perNom(n + " " + k, menys)) k++; return n + " " + k };
  // localització que encaixa amb el nom d'un set o lloc del GT/PDR (mateix nom, o un nom que conté l'altre), primer les del projecte
  function suggereix(text, proj) {
    const t = norm(text); if (t.length < 3) return null;
    const ls = Object.values(N).sort((a, b) => ((b.proyectos || []).includes(proj) ? 1 : 0) - ((a.proyectos || []).includes(proj) ? 1 : 0));
    return ls.find(l => norm(l.nom) === t) || ls.find(l => { const n = norm(l.nom); return n.length >= 4 && (t.includes(n) || n.includes(t)) }) || null;
  }
  async function crea(text, extra = {}) {
    let u = String(text || "").trim(); if (!u) return null;
    // el text compartit des de Maps sol ser «Nom\nAdreça\nhttps://…»: l'enllaç va a part i la resta pot ser el nom
    const tros = u.split(/\s+/), lk = tros.find(x => /^https?:\/\//i.test(x)) || tros.find(esUrl);
    let pista = "";
    if (lk) { pista = u.replace(lk, " ").split(/\n/).map(x => x.trim()).filter(Boolean)[0] || ""; u = /^https?:/i.test(lk) ? lk : "https://" + lk }
    if (esUrlTxt(pista)) pista = "";
    const ls = await carrega();
    if (!/^https?:/i.test(u)) { const ja = perNom(u); if (ja) { H.toast("Ja hi era: " + ja.nom); return afegeixProj(ja, extra) } const d = { id: H.uid("loc"), nom: u, fotos: [], proyectos: [], data: H.today(), ...extra }; await H.put(d, 1); N[d.id] = d; return d }
    const ja = ls.find(x => x.url === u); if (ja) { H.toast("Ja era a Localitzacions"); return afegeixProj(ja, extra) }
    H.toast("Llegint l'enllaç…");
    let m = {}; try { m = await H.api("GET", "maps?url=" + encodeURIComponent(u)) } catch (e) { if (e && e.offline) { H.toast("Sense connexió: per llegir l'enllaç cal internet"); return null } }
    const prop = m.lat != null && ls.find(x => x.lat != null && Math.abs(x.lat - m.lat) < .00015 && Math.abs(x.lng - m.lng) < .0002);
    if (prop) { H.toast("Ja hi era: " + (prop.nom || "la mateixa localització")); return afegeixProj(prop, extra) }
    let img = ""; if (m.thumb) try { img = await baixaImg(m.thumb) } catch (e) { }
    const d = { id: H.uid("loc"), nom: pista || (esUrlTxt(m.nom) ? "" : m.nom) || "", adreca: m.adreca || "", url: u, plat: m.plat || "", lat: m.lat ?? null, lng: m.lng ?? null, ...(img ? { img } : {}), fotos: [], proyectos: [], notes: "", data: H.today(), ...extra };
    if (!d.nom) d.nom = d.adreca.split(",")[0] || "Localització nova";
    d.nom = nomUnic(d.nom); // el mateix nom però un altre lloc: «Bar 2»
    await H.put(d, 1); N[d.id] = d; H.toast(m.lat == null && !img ? "Afegida (no he pogut llegir el mapa de l'enllaç: posa l'adreça a mà)" : "Afegida");
    return d;
  }
  async function afegeixProj(d, extra) { const p = (extra.proyectos || [])[0]; if (p && !(d.proyectos || []).includes(p)) { d.proyectos = (d.proyectos || []).concat(p); await H.put(d, 1) } return d }

  // ---------- fotos ----------
  async function afegeixFotos(d, files, font) {
    let n = 0; const fs = [...files];
    for (const [i, f] of fs.entries()) {
      if (!/^image\//.test(f.type || "image/") && !/\.(jpe?g|png|heic|webp)$/i.test(f.name || "")) continue;
      if (fs.length > 1) H.toast(`Pujant ${i + 1} de ${fs.length}…`);
      try {
        let r = null; try { r = await MED.redueix(f) } catch (e) { }
        const nm = (f.name || "foto").replace(/\.\w+$/, "") + ".jpg", id = (await H.api("POST", "archivo?nombre=" + encodeURIComponent(nm), r ? new File([r.blob], nm, { type: "image/jpeg" }) : f)).id;
        if (H.esUsuari && H.esUsuari(f)) H.registraArxiu({ id, tipo: "image/jpeg" }, { nombre: nm, de: "Localitzacions" });
        d.fotos = (d.fotos || []).concat({ id: uid(), img: id, nom: f.name || "", ...(r ? { w: r.w, h: r.h } : {}), data: H.today(), ...(font ? { font } : {}) }); n++;
      } catch (e) { if (e && e.offline) { H.toast("Sense connexió: per pujar fotos cal internet"); break } }
    }
    if (n) await H.put(d, 1);
    return n;
  }

  // ---------- on es fa servir ----------
  async function usos(id) {
    const [gts, pdrs, ps] = await Promise.all([H.col("gt"), H.col("pdr"), H.col("proyecto")]), o = [];
    const pn = pid => (ps.find(x => x.id === pid) || {}).titulo || "";
    for (const g of gts) for (const e of g.escenas || []) {
      const pl = (e.planos || []).filter(p => p.loc === id || (!p.loc && e.loc === id));
      if (e.loc === id || pl.length) o.push({ t: "gt", id: g.id, txt: `${g.titulo || "Guió tècnic"} · esc. ${e.num || ""}${e.lugar ? " " + e.lugar : ""}`, sub: [pn(g.proyecto), pl.length + (pl.length === 1 ? " pla" : " plans")].filter(Boolean).join(" · ") });
    }
    for (const d of pdrs) (d.dias || []).forEach((j, i) => { if ((j.filas || []).some(f => f.tipo === "set" && setLoc(f, j, d, gts) === id)) o.push({ t: "pdr", id: d.id, txt: `${d.titulo || "Pla de rodatge"} · Jornada ${i + 1}`, sub: [pn(d.proyecto), j.fecha && H.fecha(j.fecha)].filter(Boolean).join(" · ") }) });
    return o;
  }
  // localització d'un pla del GT (la seva o la de l'escena)
  function deGT(g, ref) { if (!g || !ref) return ""; for (const e of g.escenas || []) { const p = (e.planos || []).find(x => x.id === ref); if (p) return p.loc || e.loc || "" } return "" }
  // localització d'una banda de SET: la triada o la del primer pla del GT que té a sota (fins a la banda següent)
  function setLoc(f, jor, pdr, gts) {
    if (f.loc) return f.loc; const g = pdr && pdr.gt && (gts || []).find(x => x.id === pdr.gt); if (!g) return "";
    const fs = jor.filas || [], i = fs.indexOf(f);
    for (let k = i + 1; k < fs.length && fs[k].tipo !== "set"; k++) if (fs[k].tipo === "plano") { const l = deGT(g, fs[k].ref); if (l) return l }
    return "";
  }

  // ---------- buscador de llocs (Maps) ----------
  // resultats de /api/maps/cerca (OpenStreetMap) i, al costat, el mapa de Google amb la mateixa cerca
  const gq = r => [r.nom, r.adreca].filter(Boolean).join(", ");
  const gurl = r => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(gq(r));
  const CC = {};
  const TIP = { restaurant: "Restaurant", bar: "Bar", pub: "Bar", cafe: "Cafeteria", fast_food: "Menjar ràpid", hotel: "Hotel", hostel: "Alberg", guest_house: "Allotjament", nightclub: "Discoteca", theatre: "Teatre", cinema: "Cinema", museum: "Museu", park: "Parc", garden: "Jardí", beach: "Platja", station: "Estació", school: "Escola", university: "Universitat", hospital: "Hospital", church: "Església", supermarket: "Supermercat", city: "Població", town: "Població", village: "Població", suburb: "Barri", neighbourhood: "Barri", house: "Edifici", building: "Edifici", primary: "Carrer", secondary: "Carrer", tertiary: "Carrer", residential: "Carrer", pedestrian: "Carrer", living_street: "Carrer", motorway: "Carretera", trunk: "Carretera", track: "Camí", path: "Camí", peak: "Muntanya", viewpoint: "Mirador", industrial: "Zona industrial" };
  async function cercaMaps(q) { q = q.trim(); if (CC[q]) return CC[q]; const r = await H.api("GET", "maps/cerca?q=" + encodeURIComponent(q)); return (CC[q] = r.l || []) }
  // crea (o reutilitza, si és al mateix lloc) una localització a partir d'un resultat del buscador
  async function deCerca(r, extra = {}) {
    const ls = await carrega();
    const ja = ls.find(x => x.lat != null && Math.abs(x.lat - r.lat) < .00015 && Math.abs(x.lng - r.lng) < .0002);
    if (ja) { H.toast("Ja hi era: " + (ja.nom || "la mateixa localització")); return afegeixProj(ja, extra) }
    const d = { id: H.uid("loc"), nom: nomUnic(r.nom || (r.adreca || "").split(",")[0] || "Localització nova"), adreca: r.adreca || "", url: gurl(r), plat: "Google", lat: r.lat, lng: r.lng, fotos: [], proyectos: [], notes: "", data: H.today(), ...extra };
    await H.put(d, 1); N[d.id] = d; H.toast("Afegida");
    // en segon pla: si Google dona una imatge del lloc, fa de miniatura
    (async () => { try { const m = await H.api("GET", "maps?url=" + encodeURIComponent(d.url)); if (m.thumb && !d.img) { d.img = await baixaImg(m.thumb); await H.put(d, 1) } } catch (e) { } })();
    return d;
  }
  // panell del buscador dins un full: el = contenidor, extra = {proyectos}, fet(doc) en triar
  function panellMaps(el, extra, fet) {
    let tq = 0, ult = "", res = [], sel = -1;
    const pinta = () => {
      if (!ult) { el.innerHTML = ""; return }
      const r = res[sel];
      el.innerHTML = `<h2>A Google Maps</h2>
        <div class="lcmw"><iframe class="lcmf" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${encodeURIComponent(r ? gq(r) : ult)}&hl=es&z=${r ? 16 : 13}&output=embed"></iframe></div>
        ${res.length ? `<div class="lcml">${res.map((x, i) => `<div class="lcmr ${i === sel ? "on" : ""}" data-lm="${i}"><span class="lcmi">📍</span><span class="lcmt"><b>${E(x.nom)}</b><small>${E([TIP[x.tipus], x.adreca].filter(Boolean).join(" · "))}</small></span><button class="b lcma" data-lma="${i}">Afegir</button></div>`).join("")}</div>` : `<p class="em">No he trobat «${E(ult)}». Prova amb el carrer o la ciutat, o enganxa l'enllaç de Google Maps.</p>`}`;
    };
    el.onclick = async e => {
      const a = e.target.closest("[data-lma]"); if (a) { a.disabled = true; const d = await deCerca(res[+a.dataset.lma], extra); if (d) fet(d); return }
      const r = e.target.closest("[data-lm]"); if (r) { sel = +r.dataset.lm; pinta() } // veure'l al mapa abans d'afegir-lo
    };
    return q => {
      q = String(q || "").trim(); clearTimeout(tq);
      if (q.length < 3 || esUrl(q) || /^https?:\/\//i.test(q)) { ult = ""; res = []; pinta(); return }
      tq = setTimeout(async () => { if (q === ult) return; try { const l = await cercaMaps(q); ult = q; res = l; sel = l.length ? 0 : -1; pinta() } catch (e) { if (e && e.offline) { el.innerHTML = `<p class="em">Sense connexió: per buscar a Maps cal internet</p>` } } }, 450);
    };
  }

  // ---------- triar una localització (per al GT i el pla) ----------
  // o = {actual, proj, titol, hered (nom de la que s'hereta)} → Promise<id | "" (cap) | null (tancat sense triar)>
  function tria(o = {}) {
    return new Promise(ok => (async () => {
      let q = "", fet = false; const acaba = v => { if (fet) return; fet = true; ok(v) };
      const ex = o.proj ? { proyectos: [o.proj] } : {};
      H.sheet(`<h2 style="margin-top:0;font-size:20px;color:var(--ink);text-transform:none;letter-spacing:0">${E(o.titol || "Quina localització?")}</h2>
        <div class="bar"><input id="lcq" placeholder="Busca un lloc, o enganxa un enllaç de Maps" autocomplete="off"></div>
        <div id="lclist"></div><div id="lcgm"></div>`, () => acaba(null));
      const box = document.getElementById("hshc"), list = document.getElementById("lclist"), inp = document.getElementById("lcq");
      const tanca = id => { box.onclick = box.oninput = null; acaba(id); H.cerrar() };
      const maps = panellMaps(document.getElementById("lcgm"), ex, d => tanca(d.id));
      const pinta = async () => {
        const ls = (await carrega()).slice().sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
        const qq = q.trim(), ql = qq.toLowerCase(), qUrl = esUrl(qq) || /^https?:\/\//i.test(qq), qNou = qq && !qUrl && !perNom(qq);
        const sug = !qq && o.sug ? suggereix(o.sug, o.proj) : null;
        const del = o.proj ? ls.filter(l => (l.proyectos || []).includes(o.proj) && l !== sug) : [], resta = ls.filter(l => !del.includes(l) && l !== sug);
        const f = l => !ql || [l.nom, l.adreca, l.notes].join(" ").toLowerCase().includes(ql);
        const g = l => `<button class="lcpk ${l.id === o.actual ? "on" : ""}" data-lt="${l.id}"><span class="lcth">${thumb(l)}</span><b>${E(nom(l.id) || "Sense nom")}</b><small>${E((l.adreca || "").split(",").slice(0, 2).join(","))}</small></button>`;
        const dl = del.filter(f), rl = resta.filter(f);
        list.innerHTML = `${qUrl ? `<button class="b" data-lt="url" style="margin:0 0 10px">Crear-la des d'aquest enllaç</button>` : qNou ? `<button class="b2" data-lt="nom" style="margin:0 0 10px">+ Crear «${E(qq)}» sense mapa</button>` : ""}
          ${sug ? `<h2>Suggerida${o.sug ? " per «" + E(o.sug) + "»" : ""}</h2><div class="lcpg">${g(sug)}</div>` : ""}
          ${o.actual || o.hered ? `<button class="b2" data-lt="-" style="margin:0 0 10px">${o.actual ? "Treure la localització" : ""}${o.hered && !o.actual ? "Fer servir la de l'escena (" + E(o.hered) + ")" : o.hered ? " · tornar a la de l'escena" : ""}</button>` : ""}
          ${dl.length ? `<h2>Del projecte</h2><div class="lcpg">${dl.map(g).join("")}</div>` : ""}
          ${rl.length ? `${dl.length || qq ? "<h2>" + (qq ? "Ja guardades" : "Totes") + "</h2>" : ""}<div class="lcpg">${rl.map(g).join("")}</div>` : ls.length || qq ? "" : `<p class="em">Encara no hi ha cap localització. Busca un lloc o enganxa l'enllaç de Google Maps o Apple Maps.</p>`}`;
      };
      box.oninput = e => { if (e.target === inp) { q = inp.value; pinta(); maps(q) } };
      box.onclick = async e => {
        const b = e.target.closest("[data-lt]"); if (!b) return; const v = b.dataset.lt;
        if (v === "url" || v === "nom") { const d = await crea(q.trim(), ex); if (d) tanca(d.id); else pinta(); return }
        if (v !== "-" && o.proj) { const d = get(v); if (d) await afegeixProj(d, ex) } // en vincular-la queda també a les localitzacions del projecte
        tanca(v === "-" ? "" : v);
      };
      await pinta(); inp.focus();
    })());
  }

  // ---------- localització nova: buscador o enllaç ----------
  function nova(extra = {}) {
    return new Promise(ok => {
      let fet = false; const acaba = v => { if (fet) return; fet = true; ok(v) };
      H.sheet(`<h2 style="margin-top:0;font-size:20px;color:var(--ink);text-transform:none;letter-spacing:0">Localització nova</h2>
        <div class="bar"><input id="lcnq" placeholder="Busca un lloc (bar, carrer, ciutat…) o enganxa un enllaç de Maps" autocomplete="off"></div>
        <div id="lcnb"></div><div id="lcgm"></div>`, () => acaba(null));
      const box = document.getElementById("hshc"), inp = document.getElementById("lcnq"), bt = document.getElementById("lcnb");
      box.onclick = null; const tanca = d => { box.oninput = null; bt.onclick = null; acaba(d); H.cerrar() };
      const maps = panellMaps(document.getElementById("lcgm"), extra, tanca);
      box.oninput = e => { if (e.target !== inp) return; const q = inp.value.trim(), u = esUrl(q) || /https?:\/\//i.test(q);
        bt.innerHTML = u ? `<button class="b" data-ln="url" style="margin:0 0 10px">Crear-la des d'aquest enllaç</button>` : q ? `<button class="b2" data-ln="nom" style="margin:0 0 10px">+ Crear «${E(q)}» sense mapa</button>` : ""; maps(q) };
      bt.onclick = async e => { const b = e.target.closest("[data-ln]"); if (!b) return; b.disabled = true; const d = await crea(inp.value.trim(), extra); if (d) tanca(d); else b.disabled = false };
      inp.focus();
    });
  }

  // ---------- fitxa ----------
  async function fitxa(id, onTanca, nova) {
    let nouNom = !!nova;
    const d = (await carrega()).find(x => x.id === id); if (!d) return H.toast("No l'he trobada");
    const ps = (await H.col("proyecto")).sort((a, b) => (H.meu(b) - H.meu(a)) || (a.titulo || "").localeCompare(b.titulo || ""));
    const us = await usos(id); let cl = await cats();
    // fotos dels recces vinculats a aquesta localització (només per veure-les; es gestionen al recce)
    const rec = (await H.col("recce").catch(() => [])).flatMap(r => (r.llocs || []).filter(l => l.loc === id).flatMap(l => (l.items || []).filter(x => x.img)));
    const totes = () => (d.img ? [{ id: "_enllac", img: d.img, nom: "De l'enllaç" }] : []).concat(d.fotos || []);
    const pinta = () => {
      const box = document.getElementById("hshc"), y = box.scrollTop, fs = totes(), pr = portada(d);
      H.sheet(`<div class="lcfh">${pr ? `<img src="${url(pr.img)}" alt="">` : d.lat != null ? mapa(d, 17) : `<span class="lcno">📍</span>`}</div>
        <input class="big" data-lf="nom" value="${E(esUrlTxt(d.nom) ? "" : d.nom || "")}" placeholder="Nom de la localització (escriu-lo)" style="margin-top:12px">
        <div class="ls" style="margin:8px 0 2px"><a class="b" href="${E(gmaps(d))}" target="_blank" rel="noopener" style="text-decoration:none">Google Maps ↗</a><a class="b2" href="${E(amaps(d))}" target="_blank" rel="noopener" style="text-decoration:none">Apple Maps ↗</a></div>
        <label>Adreça</label><input data-lf="adreca" value="${E(d.adreca || "")}" placeholder="Carrer, número, població">
        <label>Enllaç de Maps</label><div class="row"><input data-lf="url" value="${E(d.url || "")}" placeholder="https://maps.app.goo.gl/… o https://maps.apple/…"><button class="b2" data-lx="rellegeix" ${d.url ? "" : "hidden"}>Tornar a llegir</button></div>
        <h2>Fotos <span>${fs.length || ""}</span></h2>
        <div class="lcfg">${fs.map((f, i) => `<div class="lcf ${f.img === (pr || {}).img ? "on" : ""}"><img src="${url(f.img)}" alt="" data-lx="veure" data-i="${i}" loading="lazy">${f.img === (pr || {}).img ? `<i class="lcpor">Portada</i>` : `<button class="lcfb" data-lx="portada" data-i="${i}" title="Fer-la portada">★</button>`}<button class="x" data-lx="delf" data-i="${i}" title="Treure" aria-label="Treure">×</button></div>`).join("")}
          <label class="lcadd">＋ Fotos<input type="file" accept="image/*" multiple data-lx="up" hidden></label><button class="lcadd" data-lx="pdf" style="border:0;background:none;font:inherit">＋ D'un PDF</button></div>
        ${rec.length ? `<h2>Del recce <span>${rec.length}</span></h2><div class="lcfg">${rec.slice(0, 24).map(x => `<div class="lcf"><img src="${url(x.img)}" alt="" loading="lazy" data-lx="veurer" data-img="${x.img}"></div>`).join("")}</div>` : ""}
        ${d.lat != null && pr ? `<h2>Mapa</h2><a class="lcmw" href="${E(gmaps(d))}" target="_blank" rel="noopener">${mapa(d, 16)}</a>` : ""}
        <label>Contacte i permisos</label><textarea data-lf="contacte" rows="2" placeholder="Propietari, telèfon, permisos, preu…">${E(d.contacte || "")}</textarea>
        <label>Notes</label><textarea data-lf="notes" rows="3" placeholder="Llum, horaris, endolls, so, aparcament…">${E(d.notes || "")}</textarea>
        <label>Categories</label><div class="seg">${cl.map(c => `<button class="t ${(d.cats || []).includes(c) ? "on" : ""}" data-lx="cat" data-v="${E(c)}">${E(c)}</button>`).join("")}<button class="t" data-lx="ncat">+ Categoria</button></div>
        <label>Projectes</label><div class="seg">${ps.filter(p => H.meu(p) || (d.proyectos || []).includes(p.id) || p.estado !== "Acabat").map(p => `<button class="t ${(d.proyectos || []).includes(p.id) ? "on" : ""}" data-lx="proj" data-v="${p.id}">${E(p.titulo || "Sense títol")}</button>`).join("")}</div>
        <h2>Al guió tècnic i al pla de rodatge</h2>${us.length ? us.map(u => `<div class="r" data-lx="us" data-t="${u.t}" data-id="${u.id}"><i class="dot" style="background:${u.t === "gt" ? "#3b4a5a" : "#0e8fb8"}"></i><div class="g"><b>${E(u.txt)}</b><small>${E(u.sub)}</small></div></div>`).join("") : `<p class="em" style="margin:6px 0">Encara no està vinculada a cap escena ni jornada. Vincula-la des del guió tècnic (escena o pla) o des d'una banda de SET del pla de rodatge.</p>`}
        <div class="sfoot"><button class="del" data-lx="del">Eliminar</button><button class="b" data-k="cerrar">Fet</button></div>`, () => { const b = document.getElementById("hshc"); b.onclick = b.oninput = b.onchange = null; onTanca && onTanca() });
      box.scrollTop = y;
      if (nouNom) { nouNom = 0; const i = box.querySelector('[data-lf="nom"]'); if (i) setTimeout(() => { i.focus(); i.select() }, 350) }
      box.oninput = e => { const f = e.target.dataset.lf; if (!f) return; d[f] = e.target.value; H.put(d) };
      box.onchange = async e => { const t = e.target;
        if (t.dataset.lf === "nom") { const u = nomUnic(t.value, d.id); if (u !== t.value.trim()) { H.toast(`Ja hi ha una «${t.value.trim()}»: aquesta es dirà «${u}»`); t.value = u } d.nom = u; await H.put(d, 1); return } if (t.dataset.lx === "up" && t.files.length) { const n = await afegeixFotos(d, t.files); H.toast(n ? n + (n === 1 ? " foto afegida" : " fotos afegides") : "No s'ha afegit res"); pinta() } if (t.dataset.lf === "url" && /^https?:/.test(t.value)) rellegeix() };
      box.onclick = async e => {
        const b = e.target.closest("[data-lx]"); if (!b || b.tagName === "INPUT") return; const k = b.dataset.lx, f = totes()[+b.dataset.i];
        if (k === "veure") return window.open(url(f.img), "_blank");
        if (k === "veurer") return window.open(url(b.dataset.img), "_blank");
        if (k === "portada") { if (f.id === "_enllac") { d.fotos = [{ id: uid(), img: d.img, nom: "De l'enllaç", data: H.today() }].concat(d.fotos || []); delete d.img } else d.fotos = [f].concat((d.fotos || []).filter(x => x !== f)); await H.put(d, 1); return pinta() }
        if (k === "delf") { if (!await H.confirma("Treure aquesta foto de la localització?", { ok: "Treure" })) return; if (f.id === "_enllac") delete d.img; else d.fotos = d.fotos.filter(x => x !== f); await H.put(d, 1); return pinta() }
        if (k === "proj") { const l = d.proyectos || [], v = b.dataset.v; d.proyectos = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); b.classList.toggle("on"); return H.put(d, 1) }
        if (k === "rellegeix") return rellegeix();
        if (k === "cat") { const l = d.cats || [], v = b.dataset.v; d.cats = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); b.classList.toggle("on"); return H.put(d, 1) }
        if (k === "ncat") { const c = await novaCat(); if (!c) return; d.cats = [...new Set((d.cats || []).concat(c))]; await H.put(d, 1); cl = await cats(); return pinta() }
        if (k === "pdf") return PDFIMG.tria({ desti: { t: "loc", id: d.id }, fet: () => fitxa(d.id, onTanca) });
        if (k === "us") { H.cerrar(); if (b.dataset.t === "gt") { hubShow("guiones", { proj: "" }); return window.GT && GT.abrir(b.dataset.id) } hubShow("planes", { proj: "" }); return window.P && window.P.abrir && window.P.abrir(b.dataset.id) }
        if (k === "del") {
          if (!await H.confirma(us.length ? `Eliminar «${d.nom || "aquesta localització"}»? Es desvincularà de ${us.length} ${us.length === 1 ? "lloc" : "llocs"} del guió tècnic i del pla de rodatge.` : `Eliminar «${d.nom || "aquesta localització"}»?`)) return;
          await desvincula(d.id); [d.img, ...(d.fotos || []).map(x => x.img)].filter(Boolean).forEach(i => H.api("DELETE", "archivo/" + i).catch(() => { }));
          await H.del(d); delete N[d.id]; H.cerrar(); H.toast("Eliminada");
        }
      };
    };
    async function rellegeix() {
      if (!d.url) return; H.toast("Llegint l'enllaç…"); let m = {}; try { m = await H.api("GET", "maps?url=" + encodeURIComponent(d.url)) } catch (e) { return H.toast("No s'ha pogut llegir") }
      if (m.lat != null) { d.lat = m.lat; d.lng = m.lng } if (m.plat) d.plat = m.plat; if (!d.adreca && m.adreca) d.adreca = m.adreca; if ((!d.nom || esUrlTxt(d.nom)) && m.nom && !esUrlTxt(m.nom)) d.nom = m.nom;
      if (m.thumb && !d.img) try { d.img = await baixaImg(m.thumb) } catch (e) { }
      await H.put(d, 1); H.toast(m.lat != null ? "Mapa al dia" : "No hi he trobat coordenades"); pinta();
    }
    pinta();
    // sense previsualització o amb l'enllaç com a nom: es torna a llegir l'enllaç tot sol
    if (d.url && ((!d.img && d.lat == null && !(d.fotos || []).length) || esUrlTxt(d.nom))) rellegeix();
  }
  async function desvincula(id) {
    for (const g of await H.col("gt")) { let c = 0; (g.escenas || []).forEach(e => { if (e.loc === id) { delete e.loc; c = 1 } (e.planos || []).forEach(p => { if (p.loc === id) { delete p.loc; c = 1 } }) }); if (c) await H.put(g, 1) }
    for (const d of await H.col("pdr")) { let c = 0; (d.dias || []).forEach(j => (j.filas || []).forEach(f => { if (f.loc === id) { delete f.loc; c = 1 } })); if (c) await H.put(d, 1) }
  }

  const css = document.createElement("style");
  css.textContent = `
  .lcmap{position:relative;display:block;width:100%;height:100%;overflow:hidden;background:#e8e4da}
  .lcmg{position:absolute;left:50%;top:50%;width:200%;aspect-ratio:1;display:grid;grid-template-columns:1fr 1fr}
  .lcmg img{width:100%;height:100%;display:block;object-fit:cover}
  .lcpin{position:absolute;left:50%;top:50%;width:0;height:0}
  .lcpin::before{content:"";position:absolute;left:-9px;top:-24px;width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#ff3b30;box-shadow:0 2px 6px rgba(0,0,0,.35);border:2px solid #fff}
  .lcno{display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:22px;background:var(--fill,#eee)}
  .lcchip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:2px 9px 2px 2px;border-radius:999px;background:var(--fill,#eee);font-size:12px;font-weight:500;color:var(--ink);cursor:pointer;vertical-align:middle;line-height:1.2}
  .lcchip.buit{padding:3px 10px;color:var(--mut);font-weight:400;background:transparent;box-shadow:inset 0 0 0 1px var(--sep,rgba(0,0,0,.12))}
  .lcchip.her{opacity:.6}.lcchip.sug{background:transparent;color:var(--tint,#007aff);box-shadow:inset 0 0 0 1px currentColor;border-style:dashed;padding:3px 10px;font-weight:500}
  .lcct{width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;display:block}.lcct img{width:100%;height:100%;object-fit:cover;display:block}.lcct .lcno{font-size:11px}
  .lcct .lcpin::before{left:-4px;top:-10px;width:8px;height:8px;border-width:1px}
  .lccn{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lcpg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:6px 0 14px}
  .lcpk{display:flex;flex-direction:column;text-align:left;padding:0;border:0;background:var(--card);border-radius:12px;overflow:hidden;box-shadow:var(--sh);cursor:pointer;color:var(--ink)}
  .lcmw{width:100%;border-radius:12px;overflow:hidden;background:var(--fill);margin:6px 0 10px;height:220px}.lcmf{width:100%;height:100%;border:0;display:block}
  .lcml{display:flex;flex-direction:column;gap:2px;margin-bottom:14px}
  .lcmr{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;cursor:pointer}.lcmr:hover{background:var(--fill)}.lcmr.on{background:color-mix(in srgb,var(--tint,#007aff) 14%,transparent)}
  .lcmi{font-size:16px}.lcmt{flex:1;min-width:0;display:flex;flex-direction:column}.lcmt b{font-size:14px;color:var(--ink)}.lcmt small{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .lcma{flex:none;padding:5px 12px!important;font-size:13px!important}
  .lcpk.on{box-shadow:0 0 0 2px var(--tint,#007aff)}
  .lcpk .lcth{aspect-ratio:4/3;display:block;overflow:hidden;background:var(--fill)}.lcpk .lcth img{width:100%;height:100%;object-fit:cover;display:block}
  .lcpk b{font-size:13px;padding:7px 9px 0;line-height:1.25}.lcpk small{font-size:11.5px;color:var(--mut);padding:2px 9px 9px;min-height:14px}
  .lcfh{border-radius:12px;overflow:hidden;aspect-ratio:16/9;background:var(--fill)}.lcfh img{width:100%;height:100%;object-fit:cover;display:block}
  .lcfg{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
  .lcf{position:relative;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:var(--fill)}.lcf img{width:100%;height:100%;object-fit:cover;display:block;cursor:zoom-in}
  .lcf.on{box-shadow:0 0 0 2px var(--tint,#007aff)}
  .lcf .x{position:absolute;top:4px;right:4px;background:rgba(0,0,0,.55);color:#fff;border-radius:50%;width:22px;height:22px;border:0;display:flex;align-items:center;justify-content:center}
  .lcfb{position:absolute;left:4px;top:4px;background:rgba(0,0,0,.45);color:#fff;border:0;border-radius:50%;width:22px;height:22px;font-size:12px;cursor:pointer}
  .lcpor{position:absolute;left:4px;bottom:4px;background:var(--tint,#007aff);color:#fff;font-size:10.5px;font-style:normal;font-weight:600;padding:2px 7px;border-radius:999px}
  .lcadd{display:flex;align-items:center;justify-content:center;aspect-ratio:4/3;border-radius:8px;box-shadow:inset 0 0 0 1.5px var(--sep,rgba(0,0,0,.15));color:var(--mut);font-size:13px;cursor:pointer;margin:0}
  .lcmw{display:block;border-radius:12px;overflow:hidden;aspect-ratio:2/1}
  .lcbt{border:0;background:none;padding:0;margin:0;cursor:pointer;max-width:100%;display:inline-flex;font:inherit;flex:none}
  .ehd .lcbt{max-width:220px}.ehd .lcchip:not(.buit){background:rgba(255,255,255,.85);color:#1d1d1f}.ehd .lcchip.buit{color:inherit;opacity:.75;box-shadow:inset 0 0 0 1px currentColor}
  td.cloc{padding:4px 6px;vertical-align:middle}td.cloc .lcchip.buit{opacity:0;transition:opacity .15s}tr:hover td.cloc .lcchip.buit,td.cloc .lcbt:focus .lcchip.buit{opacity:1}@media(hover:none){td.cloc .lcchip.buit{opacity:.7}}
  .pdset{display:flex;align-items:center;gap:8px}.pdset input{flex:1;min-width:0}.pdset .lcbt{max-width:45%}
  .pdlocs{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:4px 0 10px}.pdlm{font-size:12px;color:var(--mut);text-decoration:none;margin-right:6px}
  .pdlg{display:flex;gap:6px}.pdlg input{flex:1;min-width:0}.pdlb{flex:none;padding:0 10px!important}.pdlu{margin-top:5px;font-size:13px;color:var(--mut);display:flex;align-items:center;gap:4px}.pdlu .lcx{border:0;background:none;color:var(--mut);cursor:pointer;font-size:15px;padding:0 4px}
  .pdcv{background:var(--fill,#f2f2f7);border-radius:10px;padding:8px 12px;font-size:14px;line-height:1.5;color:var(--ink);cursor:text;min-height:38px}.rlink{color:var(--tint,#007aff);text-decoration:underline;text-underline-offset:2px;font-weight:600}`;
  document.head.appendChild(css);

  return { norm, perNom, suggereix, cats, editaCats, esUrlTxt, carrega, get, nom, thumb, mapa, chip, gmaps, amaps, crea, nova, deCerca, cercaMaps, afegeixFotos, tria, fitxa, usos, deGT, setLoc, esUrl, portada };
})();
