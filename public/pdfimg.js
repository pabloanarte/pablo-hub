// Fotos d'un PDF (window.PDFIMG, 16 des. 2026): treu les imatges que porta un PDF (dossiers de localitzacions, recces, moodboards…)
// i les puja on calgui: Recce (una localització del projecte), Localitzacions (base de dades) o Referències.
// PDFIMG.obre({src: File | id d'arxiu del hub, nom, desti}) · desti = {t:"recce", proj, lloc} | {t:"loc", id} | {t:"ref", proj} | null (es tria al full)
// Llegeix les imatges tal com són dins del PDF (sense la resta de la pàgina); si no n'hi ha (PDF escanejat o només vectors), ofereix les pàgines senceres.
window.PDFIMG = (() => {
  const E = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const MIN = 180, MAX = 2400; // mida mínima (px) per no agafar logotips ni icones; màxima de la foto que es desa
  let lib = null;
  const pdfjs = () => lib || (lib = import("/vendor/pdf.min.mjs").then(m => { m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs"; return m }));
  const obreDoc = async src => { const m = await pdfjs(); if (typeof src === "string") return window.PDFV && PDFV.doc ? PDFV.doc(src) : m.getDocument({ url: "/api/archivo/" + src }).promise; return m.getDocument({ data: new Uint8Array(await src.arrayBuffer()) }).promise };

  // objecte d'imatge de pdf.js → canvas
  function aCanvas(o) {
    const w = o.width, h = o.height; if (!w || !h) return null;
    const k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const x = c.getContext("2d");
    if (o.bitmap) { x.drawImage(o.bitmap, 0, 0, c.width, c.height); return c }
    if (!o.data) return null;
    const t = document.createElement("canvas"); t.width = w; t.height = h; const tx = t.getContext("2d"), id = tx.createImageData(w, h), d = id.data, s = o.data;
    if (o.kind === 3) d.set(s.subarray(0, d.length));
    else if (o.kind === 2) for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { d[i] = s[j]; d[i + 1] = s[j + 1]; d[i + 2] = s[j + 2]; d[i + 3] = 255 }
    else if (o.kind === 1) { const rb = (w + 7) >> 3; for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const v = (s[y * rb + (xx >> 3)] >> (7 - (xx & 7))) & 1 ? 255 : 0, i = (y * w + xx) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255 } }
    else return null;
    tx.putImageData(id, 0, 0); x.drawImage(t, 0, 0, c.width, c.height); return c;
  }
  // empremta per no repetir la mateixa imatge (es repeteix sovint a cada pàgina: capçaleres, fons)
  function firma(c) { const t = document.createElement("canvas"); t.width = t.height = 8; const x = t.getContext("2d"); x.drawImage(c, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let s = ""; for (let i = 0; i < d.length; i += 4) s += ((d[i] + d[i + 1] + d[i + 2]) / 48 | 0).toString(16); return c.width + "x" + c.height + ":" + s }
  const blob = c => new Promise(ok => c.toBlob(ok, "image/jpeg", .9));
  const espera = (objs, nom) => new Promise(ok => { const t = setTimeout(() => ok(null), 10000); try { objs.get(nom, o => { clearTimeout(t); ok(o) }) } catch (e) { clearTimeout(t); ok(null) } });

  // torna [{c canvas, p pàgina, w, h}]
  async function extreu(d, prog) {
    const m = await pdfjs(), O = m.OPS, out = [], vist = new Set();
    const IMG = new Set([O.paintImageXObject, O.paintImageXObjectRepeat, O.paintJpegXObject].filter(x => x != null));
    for (let p = 1; p <= d.numPages; p++) {
      prog && prog(p, d.numPages, out.length);
      let pg; try { pg = await d.getPage(p) } catch (e) { continue }
      const ops = await pg.getOperatorList();
      for (let i = 0; i < ops.fnArray.length; i++) {
        const f = ops.fnArray[i], a = ops.argsArray[i]; let o = null;
        if (IMG.has(f)) { const nom = a[0]; o = await espera(String(nom).startsWith("g_") ? pg.commonObjs : pg.objs, nom) }
        else if (f === O.paintInlineImageXObject) o = a[0];
        if (!o || (o.width < MIN && o.height < MIN) || o.width < 60 || o.height < 60) continue;
        const c = aCanvas(o); if (!c) continue;
        const k = firma(c); if (vist.has(k)) continue; vist.add(k);
        out.push({ c, p, w: o.width, h: o.height });
      }
      pg.cleanup && pg.cleanup();
    }
    return out;
  }
  async function pagines(d, prog) {
    const out = [];
    for (let p = 1; p <= d.numPages; p++) {
      prog && prog(p, d.numPages, out.length);
      const pg = await d.getPage(p), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(3, 2000 / Math.max(v0.width, v0.height)) }), c = document.createElement("canvas");
      c.width = Math.round(v.width); c.height = Math.round(v.height); await pg.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
      out.push({ c, p, w: c.width, h: c.height, pag: 1 });
    }
    return out;
  }

  // ---------- desar a cada destí ----------
  const uid = () => Math.random().toString(36).slice(2, 9);
  async function aRecce(fs, proj, lloc, nouNom) {
    const id = "recce:" + proj.split(":")[1]; let d = (await H.col("recce")).find(x => x.id === id);
    if (!d) { d = { id, proyecto: proj, llocs: [] }; await H.put(d, 1) }
    let l = (d.llocs || []).find(x => x.id === lloc);
    if (!l) { l = { id: uid(), nom: nouNom || "Localització " + ((d.llocs || []).length + 1), items: [] }; d.llocs = (d.llocs || []).concat(l) }
    if (!l.carpeta) l.carpeta = (l.nom || "").trim() || "Localització " + (d.llocs.indexOf(l) + 1);
    let n = 0;
    for (const [i, f] of fs.entries()) { H.toast(`Pujant ${i + 1} de ${fs.length}…`); const o = await MED.puja(f, { tipus: "recce", proj, lloc: l.carpeta }); if (!o) continue; l.items = (l.items || []).concat({ id: uid(), ...o, font: "PDF" }); n++; await H.put(d, 1) }
    return n;
  }
  async function aRef(fs, proj, nomPdf) {
    let n = 0;
    for (const [i, f] of fs.entries()) { H.toast(`Pujant ${i + 1} de ${fs.length}…`); const o = await MED.puja(f, { tipus: "ref", proj: proj || "" }); if (!o) continue; await H.put({ id: H.uid("ref"), titulo: f.name.replace(/\.\w+$/, ""), ...o, font: nomPdf || "", tags: [], proyectos: proj ? [proj] : [] }, 1); n++ }
    return n;
  }
  async function aLoc(fs, id, nouNom, proj) {
    let d = id && (await LOC.carrega()).find(x => x.id === id);
    if (!d) d = await LOC.crea(nouNom || "Localització nova", proj ? { proyectos: [proj] } : {});
    if (!d) return 0;
    return LOC.afegeixFotos(d, fs, "PDF");
  }

  // ---------- full ----------
  async function obre(o = {}) {
    const nomPdf = (o.nom || (o.src && o.src.name) || "PDF").replace(/\.pdf$/i, "");
    let imgs = [], tri = new Set(), d = null, dest = o.desti || null, mode = "img";
    const neteja = () => { const b = document.getElementById("hshc"); b.onclick = b.onchange = b.oninput = null };
    H.sheet(`<h2 style="margin-top:0;font-size:20px;color:var(--ink);text-transform:none;letter-spacing:0">Fotos de «${E(nomPdf)}»</h2><p class="em" id="pxp">Obrint el PDF…</p>`, neteja);
    try { d = await obreDoc(o.src) } catch (e) { const p = document.getElementById("pxp"); if (p) p.textContent = "No s'ha pogut obrir el PDF."; return }
    const prog = (p, n, k) => { const x = document.getElementById("pxp"); if (x) x.textContent = `Llegint la pàgina ${p} de ${n}… ${k ? `(${k} ${k === 1 ? "foto" : "fotos"})` : ""}`; };
    imgs = await extreu(d, prog);
    if (!imgs.length) { mode = "pag" }
    imgs.forEach((_, i) => tri.add(i));
    const [ps, recces, locs] = await Promise.all([H.col("proyecto"), H.col("recce"), LOC.carrega()]);
    const pj0 = (o.desti && o.desti.proj) || (H.pj && H.pj() !== "-" ? H.pj() : "") || "";
    if (!dest) dest = { t: pj0 ? "recce" : "loc", proj: pj0 };
    const meus = ps.slice().sort((a, b) => (H.meu(b) - H.meu(a)) || (a.titulo || "").localeCompare(b.titulo || ""));

    const pinta = () => {
      const box = document.getElementById("hshc"), y = box.scrollTop;
      const rc = dest.proj && recces.find(x => x.id === "recce:" + dest.proj.split(":")[1]), ll = (rc && rc.llocs) || [];
      const fixe = !!o.desti;
      H.sheet(`<h2 style="margin-top:0;font-size:20px;color:var(--ink);text-transform:none;letter-spacing:0">Fotos de «${E(nomPdf)}»</h2>
        ${mode === "pag" && !imgs.length ? `<p class="em">Aquest PDF no porta fotos a dins (pot ser escanejat o fet només amb dibuix). <button class="b2" data-px="pags">Fer servir les pàgines senceres</button></p>`
          : `<div class="bar" style="margin:0 0 8px"><span class="em" style="margin:0">${imgs.length} ${imgs.length === 1 ? (mode === "pag" ? "pàgina" : "foto") : (mode === "pag" ? "pàgines" : "fotos")} · ${tri.size} ${tri.size === 1 ? "triada" : "triades"}</span><span style="flex:1"></span><button class="t" data-px="tots">${tri.size === imgs.length ? "Cap" : "Totes"}</button>${mode === "img" ? `<button class="t" data-px="pags">Pàgines senceres</button>` : ""}</div>
            <div class="pxg">${imgs.map((x, i) => `<button class="pxi ${tri.has(i) ? "on" : ""}" data-px="t" data-i="${i}"><img src="${x.u || (x.u = x.c.toDataURL("image/jpeg", .6))}" alt=""><small>p. ${x.p} · ${x.w}×${x.h}</small><i></i></button>`).join("")}</div>`}
        ${imgs.length ? `<h2>On van?</h2>
          ${fixe ? `<p class="em" style="margin:4px 0">${E(dest.t === "recce" ? "Al recce: " + ((ll.find(x => x.id === dest.lloc) || {}).nom || "localització") : dest.t === "loc" ? "A la localització «" + LOC.nom(dest.id) + "»" : "A Referències")}</p>`
          : `<div class="seg">${[["recce", "Recce"], ["loc", "Localitzacions"], ["ref", "Referències"]].map(([k, l]) => `<button class="t ${dest.t === k ? "on" : ""}" data-px="dt" data-v="${k}">${l}</button>`).join("")}</div>
          ${`<label>Projecte</label><select data-px="proj"><option value="">${dest.t === "recce" ? "Tria el projecte" : "Sense projecte"}</option>${meus.map(p => `<option value="${p.id}" ${dest.proj === p.id ? "selected" : ""}>${E(p.titulo || "Sense títol")}</option>`).join("")}</select>`}
          ${dest.t === "recce" && dest.proj ? `<label>Localització del recce</label><select data-px="lloc"><option value="">+ Nova: ${E(nomPdf)}</option>${ll.map(x => `<option value="${x.id}" ${dest.lloc === x.id ? "selected" : ""}>${E(x.nom || "Sense nom")}</option>`).join("")}</select>` : ""}
          ${dest.t === "loc" ? `<label>Localització</label><select data-px="loc"><option value="">+ Nova: ${E(nomPdf)}</option>${locs.slice().sort((a, b) => (a.nom || "").localeCompare(b.nom || "")).map(x => `<option value="${x.id}" ${dest.id === x.id ? "selected" : ""}>${E(x.nom || "Sense nom")}</option>`).join("")}</select>` : ""}`}
          <div class="sfoot"><span></span><button class="b" data-px="ok" ${tri.size && (dest.t !== "recce" || dest.proj) ? "" : "disabled"}>Afegir ${tri.size} ${tri.size === 1 ? "foto" : "fotos"}</button></div>` : ""}`, neteja);
      box.scrollTop = y;
      box.onchange = e => { const k = e.target.dataset.px, v = e.target.value; if (k === "proj") { dest.proj = v; delete dest.lloc } if (k === "lloc") dest.lloc = v; if (k === "loc") dest.id = v; if (k) pinta() };
      box.onclick = async e => {
        const b = e.target.closest("[data-px]"); if (!b || b.tagName === "SELECT") return; const k = b.dataset.px;
        if (k === "t") { const i = +b.dataset.i; tri.has(i) ? tri.delete(i) : tri.add(i); return pinta() }
        if (k === "tots") { tri = tri.size === imgs.length ? new Set() : new Set(imgs.map((_, i) => i)); return pinta() }
        if (k === "dt") { dest = { t: b.dataset.v, proj: dest.proj }; return pinta() }
        if (k === "pags") { const x = document.getElementById("hshc"); x.insertAdjacentHTML("beforeend", `<p class="em" id="pxp">Preparant les pàgines…</p>`); imgs = await pagines(d, prog); mode = "pag"; tri = new Set(imgs.map((_, i) => i)); return pinta() }
        if (k === "ok") {
          b.disabled = true; b.textContent = "Afegint…";
          const fs = [];
          for (const i of [...tri].sort((a, b) => a - b)) { const x = imgs[i], bl = await blob(x.c); if (bl) fs.push(new File([bl], `${nomPdf} p${x.p}-${fs.length + 1}.jpg`, { type: "image/jpeg" })) }
          let n = 0;
          try {
            if (dest.t === "recce") n = await aRecce(fs, dest.proj, dest.lloc, nomPdf);
            else if (dest.t === "loc") n = await aLoc(fs, dest.id, nomPdf, dest.proj);
            else n = await aRef(fs, dest.proj, nomPdf);
          } catch (er) { }
          neteja(); H.cerrar(); H.toast(n ? `${n} ${n === 1 ? "foto afegida" : "fotos afegides"}` : "No s'ha afegit res");
          o.fet && o.fet(n, dest);
        }
      };
    };
    pinta();
  }
  // demana un PDF i l'obre
  function tria(o = {}) { const i = document.createElement("input"); i.type = "file"; i.accept = "application/pdf,.pdf"; i.onchange = () => { const f = i.files[0]; if (f) obre({ ...o, src: f, nom: f.name }) }; i.click() }

  const css = document.createElement("style");
  css.textContent = `.pxg{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:4px 0 8px}
  .pxi{position:relative;padding:0;border:0;border-radius:8px;overflow:hidden;background:var(--fill);cursor:pointer;display:flex;flex-direction:column;opacity:.5;transition:opacity .15s}
  .pxi.on{opacity:1;box-shadow:0 0 0 2px var(--tint,#007aff)}.pxi img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}
  .pxi small{font-size:10.5px;color:var(--mut);padding:3px 6px;text-align:left}
  .pxi i{position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;border:2px solid #fff;background:rgba(0,0,0,.25)}
  .pxi.on i{background:var(--tint,#007aff) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 12.5l4 4 8-9'/%3E%3C/svg%3E") center/14px no-repeat}`;
  document.head.appendChild(css);
  return { obre, tria, extreu };
})();
