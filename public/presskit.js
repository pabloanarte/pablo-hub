// Presskit (pestanya dels llargs i curts, 2 des. 2026): la fitxa per a festivals i premsa.
// Dades: p.pk {titolEn, trailer, anyPais, durada, camera, fps, pantalla, so, rodatge, genere, idioma, subtitols, pressupost,
//  exhib:[…], sin:{es,en,ca}, bio:{es,en,ca} (només si s'ha canviat en aquest projecte), credits (text retocat a mà)} i p.stills [arxius].
// Títol original = p.titulo. Crèdits: de la pestanya Equip (p.equip + persona:), per departaments; si no hi ha ningú a direcció o
// guió i el teu rol ho és, hi surts tu (nom del perfil). Biofilmografia del director: la del perfil (PERFIL) mentre no es canviï aquí.
// Exportar: copiar el text o PDF (imprimir), en castellà, anglès o català.
// Festivals i premis (10 des. 2026): les seleccions i premis del projecte a Festivals (LLOR.de) surten soles a la targeta i a
// l'exportació; la filmografia del director (LLOR.filmografia, sense aquest projecte) va darrere la biofilmografia si no es
// desmarca (p.pk.nofilmo).
window.PK = (() => {
  const E = H.E;
  const L = { es: "Castellano", en: "English", ca: "Català" };
  // [clau, ca, es, en, tipus]
  const CAMPS = [
    ["titol", "Títol original", "Título original", "Original title"],
    ["titolEn", "Títol en anglès", "Título en inglés", "English title"],
    ["trailer", "Enllaç del tràiler", "Link tráiler", "Trailer link"],
    ["anyPais", "Any i país de producció", "Año y país de producción", "Year and country of production"],
    ["durada", "Durada", "Duración", "Running time"],
    ["camera", "Format de rodatge (càmera i resolució)", "Formato de rodaje (cámara y resolución)", "Shooting format (camera and resolution)"],
    ["fps", "Fotogrames per segon", "Fotogramas por segundo", "Frames per second"],
    ["pantalla", "Format de pantalla", "Formato de pantalla", "Aspect ratio"],
    ["so", "Format de so", "Formato de sonido", "Sound format"],
    ["rodatge", "Dates i lloc de rodatge", "Fechas y lugar de rodaje", "Shooting dates and location"],
    ["genere", "Gènere", "Género", "Genre"],
    ["idioma", "Idioma original", "Idioma original", "Original language"],
    ["subtitols", "Subtítols", "Subtítulos", "Subtitles"],
    ["pressupost", "Pressupost (€)", "Presupuesto (€)", "Budget (€)"],
    ["exhib", "Formats d'exhibició", "Formatos de exhibición", "Screening formats"],
    ["credits", "Crèdits", "Créditos", "Credits"],
    ["sin", "Sinopsi", "Sinopsis", "Synopsis"],
    ["bio", "Biofilmografia del director", "Biofilmografía del director", "Director's biofilmography"]
  ];
  const EXH = ["DCP", "Apple ProRes", "H.264", "Blu-ray", "DVD"];
  const LLS = [["es", "Castellà"], ["en", "Anglès"], ["ca", "Català"]];
  const doc = async pid => (await H.col("proyecto")).find(x => x.id === pid);
  const dir = p => H.rols(p).includes("Direcció") || !H.rols(p).length;
  let lsin = "es", lbio = "es", lexp = "es";

  // crèdits a partir de l'equip, en l'ordre de departaments
  async function creditsGen(p) {
    const pers = await H.col("persona"), nom = await PERFIL.nom();
    const eq = (p.equip || []).map((x, i) => ({ rol: x.rol || ((pers.find(y => y.id === x.id) || {}).rol) || "", nom: (pers.find(y => y.id === x.id) || {}).titulo || "", i })).filter(x => x.nom);
    if (!p.ordreMa) eq.sort((a, b) => H.rangRol(a.rol) - H.rangRol(b.rol) || a.i - b.i);
    const rs = H.rols(p);
    if (rs.includes("Direcció") && !eq.some(x => /direc|director/i.test(x.rol) && !/ajud|asist|assist|foto|art|casting|produc/i.test(x.rol))) eq.unshift({ rol: "Direcció", nom });
    if (rs.includes("Guió") && !eq.some(x => /gui[oó]n?|script|writer|escrip/i.test(x.rol) && !/supervis/i.test(x.rol))) eq.splice(1, 0, { rol: "Guió", nom });
    const g = []; eq.forEach(x => { let y = g.find(z => z.rol.toLowerCase() === x.rol.toLowerCase()); if (!y) g.push(y = { rol: x.rol, q: [] }); if (!y.q.includes(x.nom)) y.q.push(x.nom) });
    return g.map(y => (y.rol ? y.rol + ": " : "") + y.q.join(", ")).join("\n");
  }
  const val = (p, k) => (p.pk || {})[k] || "";
  async function bioDe(p, l) { const o = (p.pk || {}).bio || {}; if (o[l] != null) return { t: o[l], propia: 1 }; if (!dir(p)) return { t: "", propia: 0 }; const pf = await PERFIL.get(); return { t: (pf.bio || {})[l] || "", propia: 0 } }

  async function pinta(el, p, v, viu) {
    const pk = p.pk || {}, [cg, bio, fs, fm] = await Promise.all([creditsGen(p), bioDe(p, lbio), LLOR.de(p.id), dir(p) ? LLOR.filmografia(lbio, p.id) : ""]); if (!viu()) return;
    const st = p.stills || [], cr = pk.credits != null && pk.credits !== "" ? pk.credits : cg;
    const inp = (k, l, ph = "") => `<div style="flex:1;min-width:200px"><label>${l}</label><input data-pk="${k}" value="${E(val(p, k))}" placeholder="${ph ? "p. ex. " + E(ph) : ""}"></div>`;
    el.innerHTML = `<div class="pkd">
      <div class="ls" style="margin-bottom:16px;align-items:center"><span class="em">Exportar en</span><div class="seg" style="margin:0">${LLS.map(([k, l]) => `<button class="t ${lexp === k ? "on" : ""}" data-pkx="${k}">${l}</button>`).join("")}</div><span style="flex:1"></span><button class="b2" data-pkk="copia">Copiar el text</button><button class="b" data-pkk="pdf">PDF</button></div>
      <div class="card pkfull"><h3>Stills <span class="em" style="font-weight:400">${st.length || ""}</span></h3>
        <div class="pkst">${st.map(a => `<div class="pksi"><img src="/api/archivo/${E(a.id)}" alt="" loading="lazy"><button class="x" data-pkst="${E(a.id)}" title="Treure">×</button></div>`).join("")}
          <label class="pksa">+ Afegir stills<input type="file" accept="image/*" multiple data-pkup="1" hidden></label></div>
        <small class="em">També surten al Resum quan el projecte és en distribució o acabat.</small></div>
      <div class="card"><h3>Fitxa tècnica</h3>
        <div class="ls" style="gap:12px"><div style="flex:1;min-width:200px"><label>Títol original</label><input value="${E(p.titulo || "")}" disabled title="És el títol del projecte (Editar la fitxa)"></div>${inp("titolEn", "Títol en anglès", (String(p.altres || "").split(",")[0] || "").trim())}</div>
        <div class="ls" style="gap:12px">${inp("trailer", "Enllaç del tràiler", "https://vimeo.com/…")}${inp("anyPais", "Any i país de producció", `${p.anio || new Date().getFullYear()}, Espanya`)}</div>
        <div class="ls" style="gap:12px">${inp("durada", "Durada", "14 min")}${inp("genere", "Gènere", "Drama")}</div>
        <div class="ls" style="gap:12px">${inp("camera", "Format de rodatge (càmera i resolució)", "ARRI Alexa Mini · 3.4K ARRIRAW")}${inp("fps", "Fotogrames per segon", "24")}</div>
        <div class="ls" style="gap:12px">${inp("pantalla", "Format de pantalla", "2.39:1")}${inp("so", "Format de so", "5.1")}</div>
        <div class="ls" style="gap:12px">${inp("rodatge", "Dates i lloc de rodatge", "Agost 2025 · Barcelona")}${inp("idioma", "Idioma original", "Castellà")}</div>
        <div class="ls" style="gap:12px">${inp("subtitols", "Subtítols", "Anglès, castellà")}${inp("pressupost", "Pressupost (€)", "15.000")}</div>
        <label>Formats d'exhibició</label><div class="seg" style="flex-wrap:wrap;gap:6px">${EXH.map(x => `<button class="t ${(pk.exhib || []).includes(x) ? "on" : ""}" data-pkex="${E(x)}">${E(x)}</button>`).join("")}</div>
      </div>
      <div class="card"><h3>Sinopsi</h3>
        <div class="seg" style="margin:0 0 10px">${LLS.map(([k, l]) => `<button class="t ${lsin === k ? "on" : ""}" data-pksl="${k}">${l}</button>`).join("")}</div>
        <textarea data-pksin="${lsin}" rows="6" placeholder="${lsin === "en" ? "Synopsis in English" : lsin === "ca" ? "Sinopsi en català" : "Sinopsis en castellano"}">${E((pk.sin || {})[lsin] || "")}</textarea></div>
      <div class="card"><h3>Biofilmografia del director</h3>
        <div class="seg" style="margin:0 0 10px">${LLS.map(([k, l]) => `<button class="t ${lbio === k ? "on" : ""}" data-pkbl="${k}">${l}</button>`).join("")}</div>
        <textarea data-pkbio="${lbio}" rows="7" placeholder="${dir(p) ? "Escriu-la a El meu perfil i sortirà aquí" : "Biofilmografia del director"}">${E(bio.t)}</textarea>
        ${dir(p) ? `<label class="ck" style="margin:10px 0 4px"><input type="checkbox" data-pkk="filmo" ${pk.nofilmo ? "" : "checked"}> Afegir-hi la filmografia</label><small class="em" style="display:block;margin:0 0 6px">Es fa sola amb els teus projectes i festivals (El meu perfil → Filmografia).</small>${!pk.nofilmo ? (fm ? `<pre class="pkfm">${E(fm)}</pre>` : `<p class="em" style="margin:0 0 8px">Encara no hi ha cap altre projecte teu per posar a la filmografia.</p>`) : ""}` : ""}
        <small class="em">${bio.propia ? `Canviada només en aquest projecte · <a href="#" data-pkk="biotorna" style="color:inherit">Tornar a la del perfil</a>` : dir(p) ? `És la del teu perfil: si la canvies aquí, només canviarà en aquest projecte. <a href="#" data-pkk="perfil" style="color:inherit">Editar-la a El meu perfil</a>` : "No hi consta que en siguis el director: escriu-hi la del director."}</small></div>
      <div class="card"><h3>Festivals i premis <span class="em" style="font-weight:400">${fs.length || ""}</span></h3>
        ${fs.length ? fs.map(d => `<div class="r" data-pkk="fest" data-id="${E(d.id)}"><i class="dot" style="background:${LLOR.premiat(d) ? "#c9a227" : "#30b27a"}"></i><div class="g"><b>${E(d.titulo || "")}</b><small>${E([String(d.premi || "").trim() || String(d.seccio || "").trim() || (d.estado === "Premiat" ? "Premi" : "Selecció oficial"), LLOR.ANY(d)].filter(Boolean).join(" · "))}</small></div></div>`).join("") : `<p class="em" style="margin:0">Quan un festival d'aquest projecte passi a Seleccionat o Premiat (a Festivals o des dels avisos del correu), sortirà aquí sol.</p>`}
        <small class="em" style="display:block;margin-top:8px">Surten de Festivals i van soles al PDF i al text del presskit, a la filmografia i als llorers dels dossiers.</small></div>
      <div class="card"><h3>Crèdits</h3>
        <textarea data-pkcr="1" rows="8">${E(cr)}</textarea>
        <small class="em">${pk.credits ? `Retocats a mà · <a href="#" data-pkk="crtorna" style="color:inherit">Tornar a treure'ls de l'equip</a>` : `Surten de la pestanya Equip (per departaments). Si els retoques aquí, es queden així.`}</small></div>
    </div>`;
    el.querySelectorAll(".pkd textarea").forEach(creix);
  }
  const creix = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px" };

  // text de tot el presskit en un idioma
  async function text(p, l) {
    const pk = p.pk || {}, i = { ca: 1, es: 2, en: 3 }[l], lab = k => (CAMPS.find(c => c[0] === k) || [])[i];
    const cr = pk.credits != null && pk.credits !== "" ? pk.credits : await creditsGen(p), bio = (await bioDe(p, l)).t;
    const fila = (k, v) => String(v || "").trim() ? `${lab(k)}: ${String(v).trim()}` : "";
    const fs = LLOR.linies(await LLOR.de(p.id), l), fm = dir(p) && !pk.nofilmo ? await LLOR.filmografia(l, p.id) : "";
    return [fila("titol", p.titulo), fila("titolEn", pk.titolEn), fila("trailer", pk.trailer), fila("anyPais", pk.anyPais), fila("durada", pk.durada), fila("camera", pk.camera), fila("fps", pk.fps), fila("pantalla", pk.pantalla), fila("so", pk.so), fila("rodatge", pk.rodatge), fila("genere", pk.genere), fila("idioma", pk.idioma), fila("subtitols", pk.subtitols), fila("pressupost", pk.pressupost), fila("exhib", (pk.exhib || []).join(", "))].filter(Boolean).join("\n")
      + (((pk.sin || {})[l] || "").trim() ? `\n\n${lab("sin")}\n${pk.sin[l].trim()}` : "") + (fs.length ? `\n\n${LLOR.T.fest[l]}\n${fs.join("\n")}` : "")
      + (cr.trim() ? `\n\n${lab("credits")}\n${cr.trim()}` : "") + (bio.trim() ? `\n\n${lab("bio")}\n${bio.trim()}` : "") + (fm ? `\n\n${LLOR.T.filmo[l]}\n${fm}` : "");
  }
  async function pdf(p, l) {
    const pk = p.pk || {}, i = { ca: 1, es: 2, en: 3 }[l], lab = k => (CAMPS.find(c => c[0] === k) || [])[i];
    const cr = pk.credits != null && pk.credits !== "" ? pk.credits : await creditsGen(p), bio = (await bioDe(p, l)).t, st = p.stills || [], pos = p.poster && p.poster[0];
    const fl = LLOR.linies(await LLOR.de(p.id), l), fm = dir(p) && !pk.nofilmo ? await LLOR.filmografia(l, p.id) : "";
    const fs = [["titol", p.titulo], ["titolEn", pk.titolEn], ["anyPais", pk.anyPais], ["durada", pk.durada], ["genere", pk.genere], ["idioma", pk.idioma], ["subtitols", pk.subtitols], ["camera", pk.camera], ["fps", pk.fps], ["pantalla", pk.pantalla], ["so", pk.so], ["rodatge", pk.rodatge], ["pressupost", pk.pressupost], ["exhib", (pk.exhib || []).join(", ")], ["trailer", pk.trailer]].filter(x => String(x[1] || "").trim());
    const w = window.open("", "_blank"); if (!w) return H.toast("Permet les finestres emergents per fer el PDF");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${E(p.titulo || "Presskit")} · Presskit</title><style>
      @page{size:A4;margin:16mm}body{font:11pt/1.5 -apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif;color:#111;margin:0}h1{font-size:30pt;letter-spacing:-.02em;margin:0 0 2pt}h2{font-size:9pt;letter-spacing:.16em;text-transform:uppercase;color:#777;margin:22pt 0 6pt;font-weight:600}
      .cap{display:flex;gap:18pt;align-items:flex-start}.cap img{width:46mm;border-radius:3pt}.sub{color:#666;font-size:12pt;margin:0 0 12pt}table{border-collapse:collapse;width:100%}td{padding:3pt 0;vertical-align:top;border-bottom:.5pt solid #e5e5e5}td:first-child{color:#777;width:44%;padding-right:10pt}
      .st{display:grid;grid-template-columns:1fr 1fr;gap:6pt}.st img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:2pt}p{margin:0;white-space:pre-wrap}a{color:#111}</style></head><body>
      <div class="cap">${pos ? `<img src="${location.origin}/api/archivo/${E(pos.id)}">` : ""}<div style="flex:1"><h1>${E(p.titulo || "")}</h1>${pk.titolEn ? `<p class="sub">${E(pk.titolEn)}</p>` : ""}<table>${fs.map(([k, v]) => `<tr><td>${E(lab(k))}</td><td>${k === "trailer" ? `<a href="${E(v)}">${E(v)}</a>` : E(v)}</td></tr>`).join("")}</table></div></div>
      ${((pk.sin || {})[l] || "").trim() ? `<h2>${E(lab("sin"))}</h2><p>${E(pk.sin[l].trim())}</p>` : ""}
      ${fl.length ? `<h2>${E(LLOR.T.fest[l])}</h2><p>${E(fl.join("\n"))}</p>` : ""}
      ${st.length ? `<h2>Stills</h2><div class="st">${st.slice(0, 6).map(a => `<img src="${location.origin}/api/archivo/${E(a.id)}">`).join("")}</div>` : ""}
      ${cr.trim() ? `<h2>${E(lab("credits"))}</h2><p>${E(cr.trim())}</p>` : ""}
      ${bio.trim() ? `<h2>${E(lab("bio"))}</h2><p>${E(bio.trim())}</p>` : ""}
      ${fm ? `<h2>${E(LLOR.T.filmo[l])}</h2><p>${E(fm)}</p>` : ""}
      <script>Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))).then(()=>setTimeout(()=>print(),200))<\/script></body></html>`);
    w.document.close();
  }

  function connecta(el, pid, repinta) {
    const dins = t => t.closest && t.closest(".pkd");
    el.addEventListener("input", async e => {
      const t = e.target; if (!dins(t)) return; if (t.tagName === "TEXTAREA") creix(t);
      const p = await doc(pid()); if (!p) return; const pk = p.pk = p.pk || {};
      if (t.dataset.pk) pk[t.dataset.pk] = t.value;
      else if (t.dataset.pksin) pk.sin = { ...(pk.sin || {}), [t.dataset.pksin]: t.value };
      else if (t.dataset.pkbio) pk.bio = { ...(pk.bio || {}), [t.dataset.pkbio]: t.value }; // a partir d'ara, la d'aquest projecte
      else if (t.dataset.pkcr) pk.credits = t.value;
      else return;
      H.put(p);
    });
    el.addEventListener("click", async e => {
      const t = e.target; if (!dins(t)) return;
      const b = t.closest("[data-pkx],[data-pksl],[data-pkbl],[data-pkex],[data-pkk],[data-pkst]"); if (!b) return; if (b.tagName === "A") e.preventDefault();
      if (b.dataset.pkk === "fest") return H.abrir("convocatoria", b.dataset.id);
      const p = await doc(pid()); if (!p) return; const pk = p.pk = p.pk || {};
      if (b.dataset.pkx) { lexp = b.dataset.pkx; return repinta() }
      if (b.dataset.pksl) { lsin = b.dataset.pksl; return repinta() }
      if (b.dataset.pkbl) { lbio = b.dataset.pkbl; return repinta() }
      if (b.dataset.pkex) { const l = pk.exhib || [], x = b.dataset.pkex; pk.exhib = l.includes(x) ? l.filter(y => y !== x) : EXH.filter(y => l.includes(y) || y === x); await H.put(p, 1); return repinta() }
      if (b.dataset.pkst) { if (!await H.confirma("Treure aquest still?", { ok: "Treure" })) return; H.api("DELETE", "archivo/" + b.dataset.pkst).catch(() => { }); p.stills = (p.stills || []).filter(a => a.id !== b.dataset.pkst); await H.put(p, 1); return repinta() }
      const k = b.dataset.pkk;
      if (k === "biotorna") { const o = { ...(pk.bio || {}) }; delete o[lbio]; pk.bio = o; await H.put(p, 1); return repinta() }
      if (k === "crtorna") { delete pk.credits; await H.put(p, 1); return repinta() }
      if (k === "filmo") { if (b.checked) delete pk.nofilmo; else pk.nofilmo = true; await H.put(p, 1); return repinta() }
      if (k === "perfil") return hubShow("perfil");
      if (k === "copia") { const tx = await text(p, lexp); try { await navigator.clipboard.writeText(tx); H.toast("Copiat") } catch (er) { await H.pregunta("Copia el text:", tx) } return }
      if (k === "pdf") return pdf(p, lexp);
    });
    el.addEventListener("change", async e => {
      const t = e.target; if (!t.dataset || !t.dataset.pkup || !t.files.length) return;
      const p = await doc(pid()); if (!p) return; H.toast("Pujant…"); let n = 0;
      for (const f of t.files) { if (f.size > 25 * 1024 * 1024) { H.toast(f.name + ": més de 25 MB"); continue } try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f); p.stills = (p.stills || []).concat(a); n++ } catch (er) { } }
      await H.put(p, 1); H.toast(n ? (n === 1 ? "1 still afegit" : n + " stills afegits") : "No s'ha pogut pujar"); repinta();
    });
  }
  return { pinta, connecta, creditsGen };
})();
