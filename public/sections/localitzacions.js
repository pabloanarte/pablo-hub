// Localitzacions (16 des. 2026): base de dades de llocs del menú principal. Les dades i la fitxa són a public/loc.js (window.LOC).
// «+ Localització» o enganxar (⌘V) un enllaç de Google Maps o Apple Maps: en treu nom, adreça, coordenades i la foto del lloc.
// Arrossegar fotos a una targeta les hi afegeix. Es vinculen a escenes i plans del guió tècnic i a les bandes de SET del pla de rodatge.
(() => {
  const { E } = H, el = document.getElementById("s-localitzacions");
  let ver = 0, q = "", fp = "";

  async function pintar() {
    if (el.hidden) return; const v = ++ver;
    const [ls0, ps, gts, pdrs] = await Promise.all([LOC.carrega(), H.col("proyecto"), H.col("gt"), H.col("pdr")]); if (v !== ver) return;
    const pn = id => (ps.find(x => x.id === id) || {}).titulo || "";
    // dins d'un projecte (pestanya «Localitzacions»): només les del projecte o les que fan servir el seu GT o pla de rodatge
    const pj = H.pj() && H.pj() !== "-" ? H.pj() : "", delPj = new Set();
    if (pj) { gts.filter(g => g.proyecto === pj).forEach(g => (g.escenas || []).forEach(e => [e.loc, ...(e.planos || []).map(x => x.loc)].forEach(x => x && delPj.add(x)))); pdrs.filter(d => d.proyecto === pj).forEach(d => (d.dias || []).forEach(j => (j.filas || []).forEach(f => { if (f.tipo === "set") { const l = LOC.setLoc(f, j, d, gts); l && delPj.add(l) } }))) }
    // quantes escenes i jornades la fan servir
    const n = {}; const suma = id => { if (id) n[id] = (n[id] || 0) + 1 };
    gts.forEach(g => (g.escenas || []).forEach(e => { const s = new Set([e.loc, ...(e.planos || []).map(p => p.loc)].filter(Boolean)); s.forEach(suma) }));
    pdrs.forEach(d => (d.dias || []).forEach(j => new Set((j.filas || []).filter(f => f.tipo === "set").map(f => LOC.setLoc(f, j, d, gts)).filter(Boolean)).forEach(suma)));
    const usats = [...new Set(ls0.flatMap(l => l.proyectos || []))].filter(pn).sort((a, b) => pn(a).localeCompare(pn(b)));
    if (fp && fp !== "cap" && !usats.includes(fp)) fp = "";
    const ls = ls0.filter(l => (!pj || (l.proyectos || []).includes(pj) || delPj.has(l.id)) && (pj || !fp || (fp === "cap" ? !(l.proyectos || []).length : (l.proyectos || []).includes(fp))) && (!q || [l.nom, l.adreca, l.notes, l.contacte, ...(l.proyectos || []).map(pn)].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (b.data || "").localeCompare(a.data || "") || (a.nom || "").localeCompare(b.nom || ""));
    el.innerHTML = `<div class="bar"><input class="hq" id="lcsq" placeholder="Cerca…" value="${E(q)}" style="max-width:320px">${pj ? `<button class="b2" data-lk="altres" title="Afegir al projecte una localització que ja és a la base de dades">+ De la base de dades</button>` : usats.length ? `<select id="lcfp" style="width:auto"><option value="">Tots els projectes</option><option value="cap" ${fp === "cap" ? "selected" : ""}>Sense projecte</option>${usats.map(id => `<option value="${id}" ${fp === id ? "selected" : ""}>${E(pn(id))}</option>`).join("")}</select>` : ""}<span style="flex:1"></span><button class="b2" data-lk="pdf" title="Treure les fotos d'un PDF i posar-les en una localització">Fotos d'un PDF</button><button class="b" data-lk="nova">+ Localització</button></div>
      ${ls.length ? `<div class="lcgr">${ls.map(l => `<div class="lccard" data-lk="obre" data-id="${l.id}"><div class="lcth">${LOC.thumb(l)}${(l.fotos || []).length > 1 ? `<i class="lcn">${l.fotos.length + (l.img ? 1 : 0)} fotos</i>` : ""}</div>
          <div class="lcct2"><b>${E(l.nom || "Sense nom")}</b><small>${E((l.adreca || "").split(",").slice(0, 2).join(",") || (l.lat != null ? "" : "Sense adreça"))}</small>
          ${(l.proyectos || []).length || n[l.id] ? `<small class="lcmt">${E([(l.proyectos || []).map(pn).filter(Boolean).join(" · "), n[l.id] && (n[l.id] + (n[l.id] === 1 ? " escena o jornada" : " escenes o jornades"))].filter(Boolean).join(" — "))}</small>` : ""}</div>
          <div class="lcacc"><a href="${E(LOC.gmaps(l))}" target="_blank" rel="noopener" title="Obrir a Google Maps">Google</a><a href="${E(LOC.amaps(l))}" target="_blank" rel="noopener" title="Obrir a Apple Maps">Apple</a></div></div>`).join("")}</div>`
        : `<div class="card"><p class="em" style="margin:6px 0">${pj ? "Aquest projecte encara no té localitzacions. Enganxa l'enllaç d'un lloc de Google Maps o Apple Maps, fes servir «+ Localització» o afegeix-ne una de la base de dades." : ls0.length ? "Res amb aquest filtre." : "Encara no hi ha cap localització. Copia l'enllaç d'un lloc a Google Maps o Apple Maps (Compartir → Copiar l'enllaç) i enganxa'l aquí, o fes servir «+ Localització». Després la pots vincular a escenes i plans del guió tècnic i al pla de rodatge."}</p></div>`}`;
    const i = el.querySelector("#lcsq"); if (i && q) { i.focus(); i.setSelectionRange(q.length, q.length) }
  }
  const extra = () => { const pj = H.pj() && H.pj() !== "-" ? H.pj() : fp && fp !== "cap" ? fp : ""; return pj ? { proyectos: [pj] } : {} };

  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-lk]"); if (!b || e.target.closest("a")) return;
    if (b.dataset.lk === "nova") { const d = await LOC.nova(extra()); await pintar(); if (d) LOC.fitxa(d.id, pintar); return }
    if (b.dataset.lk === "pdf") return PDFIMG.tria({ fet: (n, d) => { pintar(); if (n && d && d.t === "loc") H.col("loc", true).then(() => pintar()) } });
    if (b.dataset.lk === "altres") { const pj = H.pj(), v = await LOC.tria({ titol: "Afegir al projecte" }); const d = v && LOC.get(v); if (d && !(d.proyectos || []).includes(pj)) { d.proyectos = (d.proyectos || []).concat(pj); await H.put(d, 1) } return pintar() }
    if (b.dataset.lk === "obre") return LOC.fitxa(b.dataset.id, pintar);
  });
  el.addEventListener("input", e => { if (e.target.id === "lcsq") { q = e.target.value.toLowerCase(); pintar() } });
  el.addEventListener("change", e => { if (e.target.id === "lcfp") { fp = e.target.value; pintar() } });
  document.addEventListener("paste", async e => {
    if (el.hidden || !document.getElementById("hsh").hidden || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") || (document.activeElement || {}).isContentEditable) return;
    const t = (e.clipboardData && e.clipboardData.getData("text") || "").trim(); if (!t || !LOC.esUrl(t.split(/\s+/).find(x => /^https?:|maps/.test(x)) || "")) return;
    e.preventDefault(); const d = await LOC.crea(t.split(/\s+/).find(x => /^https?:|maps/.test(x)), extra()); await pintar(); if (d) LOC.fitxa(d.id, pintar);
  });
  // arrossegar fotos a una targeta
  el.addEventListener("dragover", e => { const c = e.target.closest(".lccard"); if (c && e.dataTransfer.types.includes("Files")) { e.preventDefault(); c.classList.add("drop") } });
  el.addEventListener("dragleave", e => { const c = e.target.closest(".lccard"); if (c && !c.contains(e.relatedTarget)) c.classList.remove("drop") });
  el.addEventListener("drop", async e => { const c = e.target.closest(".lccard"); if (!c || !e.dataTransfer.files.length) return; e.preventDefault(); c.classList.remove("drop"); const d = LOC.get(c.dataset.id); if (!d) return; const n = await LOC.afegeixFotos(d, e.dataTransfer.files); H.toast(n ? n + (n === 1 ? " foto afegida" : " fotos afegides") : "No s'ha afegit res"); pintar() });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pintar() });
  window.addEventListener("hub-sec", e => { if (e.detail === "localitzacions") H.col("loc", true).catch(() => { }).then(pintar) });

  const css = document.createElement("style");
  css.textContent = `
  .lcgr{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
  .lccard{background:var(--card);border-radius:14px;overflow:hidden;box-shadow:var(--sh);cursor:pointer;display:flex;flex-direction:column;transition:transform .2s}
  .lccard:active{transform:scale(.98)}.lccard.drop{box-shadow:var(--sh),0 0 0 2px var(--tint,#007aff)}
  .lccard .lcth{position:relative;aspect-ratio:4/3;overflow:hidden;background:var(--fill);display:block}.lccard .lcth>img{width:100%;height:100%;object-fit:cover;display:block}
  .lcn{position:absolute;right:8px;bottom:8px;background:rgba(0,0,0,.55);color:#fff;font-style:normal;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px}
  .lcct2{padding:10px 12px 4px;display:flex;flex-direction:column;gap:2px;min-width:0}.lcct2 b{font-size:15px;line-height:1.25}.lcct2 small{color:var(--mut);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lcct2 .lcmt{color:var(--ink2)}
  .lcacc{display:flex;gap:6px;padding:6px 12px 12px;margin-top:auto}.lcacc a{font-size:12px;font-weight:500;padding:3px 10px;border-radius:999px;background:var(--fill);color:var(--ink);text-decoration:none}`;
  document.head.appendChild(css);
  pintar();
})();
