// Referències: biblioteca d'imatges i vídeos de referència, reutilitzables entre projectes.
// Dins un projecte només surten les d'aquell projecte; a Projectes → Referències, tota la biblioteca.
// Doc "ref:<id>": {titulo, img, video, tipus, nom, drive:{id,url}, font (enllaç d'on surt), tags:[], proyectos:[], nota, data}
// Referències d'enllaç (Drive, YouTube, Vimeo o qualsevol web): {url, plat: YouTube/Vimeo/Drive/Web, img = miniatura si n'hi ha}.
// YouTube i Vimeo es reprodueixen a la fitxa; la resta s'obren a part.
// L'original va al Drive del compte de mitjans (carpeta Referències del projecte o la de la biblioteca); el que s'hi
// pugi directament arriba sol (pont-drive.gs). Al dossier, «Triar de les referències» (MED.tria).
(() => {
  const { E } = H, el = document.getElementById("s-referencies");
  let ver = 0, tag = "", q = "", fp = "";
  const tags = d => (d.tags || []).filter(Boolean);

  async function pintar() {
    if (el.hidden) return; const v = ++ver, pid = H.pj() === "-" ? "" : H.pj();
    const [ls0, ps, dr] = await Promise.all([H.col("ref"), H.col("proyecto"), MED.drive()]); if (v !== ver) return;
    const meus = ps.filter(H.meu), pn = id => (ps.find(x => x.id === id) || {}).titulo || "";
    const base = ls0.filter(r => pid ? (r.proyectos || []).includes(pid) : !fp || (fp === "cap" ? !(r.proyectos || []).length : (r.proyectos || []).includes(fp)));
    const tg = [...new Set(base.flatMap(tags))].sort((a, b) => a.localeCompare(b));
    if (tag && !tg.includes(tag)) tag = "";
    const ls = base.filter(r => (!tag || tags(r).includes(tag)) && (!q || H.valors(r).toLowerCase().includes(q) || (r.proyectos || []).some(id => pn(id).toLowerCase().includes(q)))).sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.ord || 0) - (a.ord || 0));
    processa(ls0);
    const carp = dr.connectat && (pid ? dr.carpetes && dr.carpetes[pid] && dr.carpetes[pid].refs : dr.biblioteca);
    pintaM({ ls, tg, base, pid, meus, dr, carp, pnom: pid ? pn(pid) : "" });
  }

  async function puja(files) {
    const pid = H.pj() === "-" ? "" : H.pj(), fs = [...files]; let n = 0;
    for (const [i, f] of fs.entries()) {
      H.toast(`Pujant ${i + 1} de ${fs.length}…`);
      const o = await MED.puja(f, { tipus: "ref", proj: pid || fp && fp !== "cap" && fp || "", lloc: tag }); if (!o) continue;
      const pr = pid || (fp && fp !== "cap" ? fp : "");
      await H.put({ id: H.uid("ref"), titulo: f.name.replace(/\.\w+$/, ""), ...o, tags: tag ? [tag] : [], proyectos: pr ? [pr] : [] }, 1); n++;
    }
    H.toast(n ? `${n} ${n === 1 ? "referència afegida" : "referències afegides"}` : "No s'ha afegit res"); pintar();
  }

  async function veure(id) {
    const r = (await H.col("ref")).find(x => x.id === id); if (!r) return;
    const ps = (await H.col("proyecto")).filter(p => H.meu(p) || (r.proyectos || []).includes(p.id));
    const totsTags = [...new Set((await H.col("ref")).flatMap(tags))].sort();
    const vd = r.url && H.video(r.url);
    const cap = vd ? `<div class="dvp" data-fx="play" data-e="${E(vd.embed)}">${r.img ? `<img src="${MED.url(r.img)}" alt="">` : ""}<span><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="#fff"/></svg></span></div>`
      : r.url ? `${r.img ? `<a href="${E(r.url)}" target="_blank" rel="noopener">${MED.gran(r)}</a>` : ""}<a class="b" href="${E(r.url)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px;text-decoration:none">Obrir ${r.plat === "Drive" ? "al Drive" : "l'enllaç"} ↗</a>` : MED.gran(r);
    H.sheet(`${cap}
      <input class="big" data-ff="titulo" value="${E(r.titulo || "")}" placeholder="Títol" style="margin-top:12px">
      ${r.url ? `<label>Enllaç</label><div class="row"><input data-ff="url" value="${E(r.url)}"><a class="ln" href="${E(r.url)}" target="_blank" rel="noopener">Obrir</a></div>` : ""}
      <div class="ls" style="margin-top:6px">${r.drive && r.drive.url ? `<a class="ln" href="${E(r.drive.url)}" target="_blank" rel="noopener">Original al Drive</a>` : ""}${r.img && !r.url ? `<a class="ln" href="${MED.url(r.img)}" target="_blank">Obrir la imatge</a>` : ""}</div>
      <label>Etiquetes (separades per comes: llum, vestuari, color…)</label><input data-ff="tags" list="rftl" value="${E(tags(r).join(", "))}"><datalist id="rftl">${totsTags.map(t => `<option value="${E(t)}">`).join("")}</datalist>
      <label>Projectes</label><div class="seg">${ps.map(p => `<button class="t ${(r.proyectos || []).includes(p.id) ? "on" : ""}" data-fx="proj" data-v="${p.id}">${E(p.titulo || "Sense títol")}</button>`).join("")}</div>
      ${r.url ? "" : `<label>D'on surt (pel·lícula, enllaç…)</label><div class="row"><input data-ff="font" value="${E(r.font || "")}" placeholder="p. ex. In the Mood for Love o https://…">${/^https?:/.test(r.font || "") ? `<a class="ln" href="${E(r.font)}" target="_blank" rel="noopener">Obrir</a>` : ""}</div>`}
      <label>Nota</label><textarea data-ff="nota" rows="3">${E(r.nota || "")}</textarea>
      <div class="sfoot"><button class="del" data-fx="del">Eliminar de la biblioteca</button><button class="b" data-k="cerrar">Fet</button></div>`, () => { const b = document.getElementById("hshc"); b.onclick = b.oninput = null; pintar() });
    const box = document.getElementById("hshc");
    box.oninput = e => { const f = e.target.dataset.ff; if (!f) return; r[f] = f === "tags" ? e.target.value.split(",").map(x => x.trim()).filter(Boolean) : e.target.value; H.put(r) };
    box.onclick = async e => {
      const b = e.target.closest("[data-fx]"); if (!b) return;
      if (b.dataset.fx === "play") { b.classList.add("dvf"); b.removeAttribute("data-fx"); b.innerHTML = `<iframe src="${E(b.dataset.e)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`; return }
      if (b.dataset.fx === "proj") { const l = r.proyectos || [], v = b.dataset.v; r.proyectos = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); b.classList.toggle("on"); await H.put(r, 1) }
      if (b.dataset.fx === "del") { const pid = H.pj(); if ((r.proyectos || []).length > 1 && pid && pid !== "-") { if (!await H.confirma("Aquesta referència també és d'altres projectes. Treure-la només d'aquest?", { ok: "Treure-la d'aquest" })) return; r.proyectos = r.proyectos.filter(x => x !== pid); await H.put(r, 1); return H.cerrar() } if (!await H.confirma("Eliminar aquesta referència? També s'enviarà a la paperera del Drive.")) return; await esborraRef(r); H.cerrar(); H.toast("Eliminada") }
    };
  }

  // Afegir des d'un enllaç: una imatge (es baixa com abans), YouTube/Vimeo (títol i miniatura), Drive o qualsevol web
  async function desDEnllac(u) {
    u = (u || await H.pregunta("Enganxa l'enllaç. Drive, YouTube, Vimeo, una imatge o qualsevol web.") || "").trim(); if (!u) return;
    if (!/^https?:\/\//i.test(u)) { if (/^[\w-]+(\.[\w-]+)+\//.test(u)) u = "https://" + u; else return H.toast("Ha de ser un enllaç (https://…)") }
    const pid = H.pj() === "-" ? "" : H.pj(), proyectos = pid ? [pid] : fp && fp !== "cap" ? [fp] : [], tags0 = tag ? [tag] : [];
    // el mateix arxiu o vídeo encara que l'enllaç canviï una mica (?usp=sharing, youtu.be…)
    const clau = x => { x = String(x || ""); const v = H.video(x), d = (x.match(/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/) || [])[1]; return v ? v.pl + ":" + v.id : d ? "drive:" + d : x.replace(/#.*$/, "").replace(/[?&](utm_\w+|usp|igsh|si|fbclid)=[^&]*/g, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.)?/i, "").toLowerCase() };
    const ja = (await H.col("ref")).find(x => (x.url || x.font) && clau(x.url || x.font) === clau(u));
    if (ja) { if (proyectos[0] && !(ja.proyectos || []).includes(proyectos[0])) { ja.proyectos = (ja.proyectos || []).concat(proyectos[0]); await H.put(ja, 1); H.toast("Ja era a la biblioteca: afegida al projecte") } else H.toast("Aquest enllaç ja hi és"); return pintar() }
    H.toast("Llegint l'enllaç…");
    const vd = H.video(u); let m = {};
    try { m = await H.api("GET", "oembed?tot=1&url=" + encodeURIComponent(u)) } catch (e) { if (e && e.offline) return H.toast("Sense connexió: per afegir enllaços cal internet") }
    // és una imatge directa: es baixa i es desa com les pujades (amb l'original al Drive si n'hi ha)
    if (!vd && m.imatge) try {
      const r = await fetch("/api/importar?img=" + encodeURIComponent(u)); if (!r.ok) throw 0;
      const bl = await r.blob(), nom = (decodeURIComponent(u.split(/[?#]/)[0].split("/").pop() || "referencia") || "referencia").slice(0, 80);
      const f = new File([bl], /\.\w{3,4}$/.test(nom) ? nom : nom + ".jpg", { type: bl.type || "image/jpeg" }), o = await MED.puja(f, { tipus: "ref", proj: pid }); if (!o) return;
      await H.put({ id: H.uid("ref"), titulo: f.name.replace(/\.\w+$/, ""), ...o, font: u, tags: tags0, proyectos }, 1); H.toast("Afegida"); return pintar();
    } catch (e) { }
    const plat = vd ? vd.pl : m.plat || (/drive\.google|docs\.google/.test(u) ? "Drive" : "Web");
    let titol = m.titol || "", img = "", host = ""; try { host = new URL(u).hostname.replace(/^www\./, "") } catch (e) { }
    const th = m.thumb || (vd && vd.thumb) || "";
    if (th) try { // miniatura: només al hub (no cal al Drive)
      const r = await fetch("/api/importar?img=" + encodeURIComponent(th)); if (!r.ok) throw 0;
      const bl = await r.blob(); let x = null; try { x = await MED.redueix(new File([bl], "m.jpg", { type: bl.type })) } catch (e) { }
      img = (await H.api("POST", "archivo?nombre=" + encodeURIComponent("miniatura.jpg"), new File([x ? x.blob : bl], "miniatura.jpg", { type: "image/jpeg" }))).id;
    } catch (e) { }
    await H.put({ id: H.uid("ref"), titulo: titol || (plat === "Drive" ? "Arxiu del Drive" : host || "Enllaç"), url: u, plat, tipus: vd ? "Vídeo" : "Enllaç", ...(img ? { img } : {}), data: H.today(), tags: tags0, proyectos }, 1);
    H.toast(plat === "Drive" && !img ? "Afegida (si l'arxiu del Drive és privat, no se'n veu la miniatura)" : "Afegida"); pintar();
  }

  async function deBib() {
    const pid = H.pj(), ids = await MED.tria({ multi: 1 }); if (!ids.length) return;
    const ls = await H.col("ref"); let n = 0;
    for (const r of ls) if (ids.includes(r.img) && !(r.proyectos || []).includes(pid)) { r.proyectos = (r.proyectos || []).concat(pid); await H.put(r, 1); n++ }
    H.toast(n ? n + (n === 1 ? " referència afegida al projecte" : " referències afegides al projecte") : "Ja hi eren"); pintar();
  }
  async function esborraRef(r) { MED.esborra(r); if (r.pend && r.pend.id) H.api("DELETE", "archivo/" + r.pend.id).catch(() => { }); await H.del(r) }

  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-fk]"); if (!b) return; if (b.tagName === "A") e.preventDefault();
    const k = b.dataset.fk;
    if (k === "cfg") return hubShow("ajustos");
    if (k === "tag") { tag = b.dataset.v; return pintar() }
    if (k === "veure") return veure(b.dataset.id);
    if (k === "enllac") return desDEnllac();
    if (k === "pdf") { const pid = H.pj() === "-" ? "" : H.pj(); return PDFIMG.tria({ desti: { t: "ref", proj: pid || (fp && fp !== "cap" ? fp : "") }, fet: pintar }) }
    if (k === "bib") return deBib();
  });
  document.addEventListener("paste", e => { if (el.hidden || !document.getElementById("hsh").hidden || VW || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") || (document.activeElement || {}).isContentEditable) return; const fs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^(image|video)\//.test(f.type)); if (fs.length) { e.preventDefault(); return safata(fs) } const t = (e.clipboardData && e.clipboardData.getData("text") || "").trim(); if (/^https?:\/\/\S+$/i.test(t)) { e.preventDefault(); desDEnllac(t) } });
  el.addEventListener("input", e => { if (e.target.id === "rfq") { q = e.target.value.toLowerCase(); pintar() } });
  window.addEventListener("hub-sec", e => { if (e.detail !== "referencies") { SEL = null; tancaV() } });
  el.addEventListener("change", e => { const t = e.target; if (t.id === "rfup" && t.files.length) { const fs = [...t.files]; t.value = ""; puja(fs) } if (t.id === "rffp") { fp = t.value; pintar() } });
  const deFora = dt => !dt.types.includes(RMID) && (dt.types.includes("Files") || dt.types.includes("text/uri-list"));
  el.addEventListener("dragover", e => { if (deFora(e.dataTransfer)) { e.preventDefault(); el.classList.add("drop") } });
  el.addEventListener("dragleave", e => { if (!el.contains(e.relatedTarget)) el.classList.remove("drop") });
  el.addEventListener("drop", e => {
    el.classList.remove("drop"); const dt = e.dataTransfer; if (dt.types.includes(RMID)) return;
    const fs = [...dt.files].filter(f => /^(image|video)\//.test(f.type) || /\.(heic|mov|mp4|m4v|jpe?g|png|webp)$/i.test(f.name));
    if (fs.length) { e.preventDefault(); return safata(fs) }
    const u = (dt.getData("text/uri-list") || dt.getData("text/plain") || "").split("\n").find(l => /^https?:\/\//i.test(l.trim()));
    if (u) { e.preventDefault(); desDEnllac(u.trim()) }
  });
  // ---------- iPhone (≤ 760 px): veure i afegir referències com en una app ----------
  // Graella de dues columnes, filtres (tipus, projecte, etiquetes), botó + (Galeria, Càmera, Enganxar, Biblioteca/PDF, drecera),
  // safata de pujada amb etiquetes d'un toc, visor a pantalla completa (lliscar, pessigar, baixar per tancar) i seleccionar.
  // Les fotos i vídeos que arriben per la drecera «Referència al hub» porten `pend` (arxiu tal qual): `processa` en fa la
  // còpia lleugera, el fotograma i l'original al Drive amb MED.puja, com si s'haguessin pujat des d'aquí.
  const MQ = matchMedia("(max-width:760px)");
  MQ.addEventListener("change", () => { if (!el.hidden) pintar() });
  let tipF = "", cerca = false, SEL = null, LV = [], LP = null, supClic = 0, VW = null, PROC = false, ULTS = null;
  const RMID = "application/x-hub-ref", fi = matchMedia("(hover:hover) and (pointer:fine)");
  let MIDA = 230; try { MIDA = +localStorage.getItem("rm-mida") || 230 } catch (e) { }
  const esVid = r => r.tipus === "Vídeo", esLnk = r => !!r.url && !esVid(r), esImg = r => !r.url && !esVid(r);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, "") } catch (e) { return "" } };
  const thumbDe = r => r.img ? MED.url(r.img) : r.url && (H.video(r.url) || {}).thumb ? H.video(r.url).thumb : r.pend && /^image\//.test(r.pend.tipo) ? MED.url(r.pend.id) : "";
  const pidAra = () => H.pj() === "-" ? "" : H.pj();
  const projDesti = () => pidAra() || (fp && fp !== "cap" ? fp : "");
  const SVG = (d, w = 26) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    gal: SVG('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
    cam: SVG('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    clip: SVG('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    bib: SVG('<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5 3.8-1 3 15.5-3.8 1z"/>'),
    pdf: SVG('<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>'),
    cerca: SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 22)
  };
  function cssR() {
    if (document.getElementById("rm-css")) return;
    const st = document.createElement("style"); st.id = "rm-css";
    st.textContent = `
html:has(#s-referencies:not([hidden]) .rm),body:has(#s-referencies:not([hidden]) .rm){overflow-x:clip}
.rm{margin:-6px -12px 0;contain:inline-size;overflow-x:clip;padding-bottom:calc(150px + env(safe-area-inset-bottom,0px));-webkit-tap-highlight-color:transparent}
.rmh{display:flex;align-items:center;gap:4px;padding:0 6px 0 8px;min-height:44px}
.rmh h1{font-size:26px;font-weight:700;letter-spacing:-.02em;margin:0}
.rmlk{border:0;background:none;color:var(--tint,#007aff);font-size:16px;padding:8px 6px;cursor:pointer}
.rmic{border:0;background:none;color:var(--tint,#007aff);width:38px;height:38px;display:grid;place-items:center;cursor:pointer}
.rmq{margin:4px 8px 6px;width:calc(100% - 16px);border-radius:10px;background:var(--fill,rgba(118,118,128,.12));border:0;padding:9px 12px;font-size:16px}
.rmch{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:6px 8px 2px}
.rmch::-webkit-scrollbar{display:none}
.rmch button{flex:none;border:0;border-radius:16px;padding:6px 12px;font-size:14px;font-weight:500;background:var(--fill,rgba(118,118,128,.12));color:var(--ink);cursor:pointer;white-space:nowrap}
.rmch button.on{background:var(--ink);color:var(--bg)}
.rmtg button{font-size:13px;padding:5px 10px;font-weight:400}
.rmg{columns:2;column-gap:6px;padding:10px 6px 0}
.rmt{break-inside:avoid;margin:0 0 6px;border-radius:12px;overflow:hidden;position:relative;background:var(--fill,#eee);cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform .15s}
.rmt:active{transform:scale(.97)}
.rmt img,.rmt video{display:block;width:100%;height:auto;min-height:60px;object-fit:cover;pointer-events:none;background:var(--fill)}
.rmt .rmtx{display:none}
.rmt.sense{min-height:120px;display:flex;flex-direction:column;justify-content:flex-end;padding:12px;background:var(--card)}
.rmt.sense img,.rmt.sense video{display:none}
.rmt.sense .rmtx{display:block}.rmtx b{display:block;font-size:14px;font-weight:600;line-height:1.25;overflow-wrap:anywhere;color:var(--ink)}.rmtx small{display:block;font-size:12px;color:var(--mut);margin-top:3px}
.rmb{position:absolute;left:6px;top:6px;font-style:normal;font-size:11px;font-weight:600;padding:2px 7px;border-radius:7px;background:rgba(0,0,0,.55);color:#fff;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.rmt.sense .rmb{position:static;align-self:flex-start;margin-bottom:auto;background:var(--fill);color:var(--mut)}
.rmpd{position:absolute;right:6px;bottom:6px;font-style:normal;font-size:10px;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.55);color:#fff}
.rmck{position:absolute;right:7px;top:7px;width:24px;height:24px;border-radius:12px;border:2px solid #fff;background:rgba(0,0,0,.25);color:#fff;display:grid;place-items:center;font-size:14px;font-weight:700}
.rmt.on .rmck{background:var(--tint,#007aff)}.rmt.on{outline:3px solid var(--tint,#007aff);outline-offset:-3px}
.rmbuit{padding:40px 24px;text-align:center;color:var(--mut);font-size:15px}
.rmfab{position:fixed;right:18px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:20;width:58px;height:58px;border-radius:29px;border:0;background:var(--tint,#007aff);color:#fff;font-size:32px;font-weight:300;line-height:1;box-shadow:0 8px 24px rgba(0,0,0,.22);cursor:pointer;display:grid;place-items:center}
.rmfab:active{transform:scale(.94)}
@media(min-width:761px){.rmfab{display:none!important}}
.rmsb{position:fixed;left:12px;right:12px;box-sizing:border-box;bottom:calc(86px + env(safe-area-inset-bottom,0px));z-index:20;display:flex;align-items:center;gap:6px;padding:8px 8px 8px 16px;border-radius:24px;background:var(--lgBg,var(--card));-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);box-shadow:0 6px 22px rgba(0,0,0,.16);border:.5px solid var(--sep,rgba(0,0,0,.08));font-size:14px}
.rmsb span{flex:1;min-width:0;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rmsb button{flex:none;border:0;background:var(--fill);color:var(--tint,#007aff);font-size:14px;font-weight:600;padding:8px 12px;border-radius:18px;cursor:pointer}
.rmsb button.x{color:#ff3b30}.rmsb button:disabled{opacity:.4}
#hshc:has(.rms) > .top > .t{display:none}
.rms h2{margin:2px 0 14px;font-size:22px}
.rmsh{display:flex;align-items:center;justify-content:space-between;margin:2px 0 12px}.rmsh h2{margin:0}
.rmbig{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rmbig>*{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:96px;border-radius:16px;border:0;background:var(--fill2,rgba(118,118,128,.08));color:var(--ink);font-size:15px;font-weight:500;cursor:pointer;margin:0;text-transform:none;letter-spacing:0}
.rmbig i{color:var(--tint,#007aff);font-style:normal;display:grid}
.rmbig>*:active{transform:scale(.97)}
.rmrow{display:flex;align-items:center;gap:10px;margin-top:10px;padding:13px 14px;border-radius:14px;background:var(--fill2,rgba(118,118,128,.08));font-size:15px;cursor:pointer;color:var(--ink)}
.rmrow span{flex:1}.rmrow small{display:block;font-size:12px;color:var(--mut);margin-top:2px}.rmrow em{font-style:normal;color:var(--mut)}
.rmsf{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:4px 0 14px}
.rmsf div{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:var(--fill)}
.rmsf img,.rmsf video{width:100%;height:100%;object-fit:cover;display:block}
.rmsf i{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:20px;color:#fff;background:rgba(0,0,0,.35)}
.rmsf .ok i{background:transparent;align-items:end;justify-items:end;padding:4px}
.rmsf .ok i::after{content:"✓";width:20px;height:20px;border-radius:10px;background:#34c759;display:grid;place-items:center;font-size:12px;font-weight:700}
.rmsf .puja i::after{content:"";width:22px;height:22px;border-radius:11px;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:rmgir .8s linear infinite}
@keyframes rmgir{to{transform:rotate(360deg)}}
.rmst{font-size:13px;color:var(--mut);margin:0 0 6px}
.rmtgs{display:flex;flex-wrap:wrap;gap:6px}
.rmtgs button{border:0;border-radius:16px;padding:7px 12px;font-size:14px;background:var(--fill,#eee);color:var(--ink);cursor:pointer}
.rmtgs button.on{background:var(--tint,#007aff);color:#fff}
.rmv{position:fixed;inset:0;z-index:70;background:#000;color:#fff;display:flex;flex-direction:column;opacity:0;transition:opacity .22s;touch-action:none;-webkit-user-select:none;user-select:none}
.rmv.in{opacity:1}
.rmvt{display:flex;align-items:center;justify-content:space-between;padding:calc(env(safe-area-inset-top,0px) + 6px) 10px 6px;font-size:14px;color:rgba(255,255,255,.8)}
.rmvt button{width:40px;height:40px;border-radius:20px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:17px;cursor:pointer}
.rmvk{flex:1;display:flex;min-height:0;will-change:transform}
.rmvs{flex:0 0 100%;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;overflow:hidden;position:relative;padding:0 4px}
.rmvs img,.rmvs video{max-width:100%;max-height:100%;object-fit:contain;display:block}
.rmvs .rmvi{transform-origin:center;will-change:transform}
.rmvp{position:relative;width:100%}.rmvp img{width:100%}.rmvp span{position:absolute;inset:0;display:grid;place-items:center;font-size:44px;text-shadow:0 2px 12px rgba(0,0,0,.5)}
.rmvp iframe{width:100%;aspect-ratio:16/9;border:0;display:block}
.rmvl{padding:24px;text-align:center}.rmvl b{display:block;font-size:20px}.rmvl small{color:rgba(255,255,255,.6)}
.rmvo{color:#fff;background:rgba(255,255,255,.16);border-radius:20px;padding:9px 16px;text-decoration:none;font-size:15px;font-weight:500}
.rmvc{padding:8px 16px 2px;font-size:14px;min-height:20px}.rmvc b{display:block;font-weight:600;overflow-wrap:anywhere}.rmvc small{display:block;color:rgba(255,255,255,.65);margin-top:2px;overflow-wrap:anywhere}
.rmvb{display:flex;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 10px)}
.rmvb button{flex:1;border:0;border-radius:14px;padding:12px 0;background:rgba(255,255,255,.14);color:#fff;font-size:15px;font-weight:500;cursor:pointer}
.rmvb button.x{color:#ff6961}

.rmov,.rmqd,.rmmida,.rmadd,.rmdr,.rmdica,.rmva,.rmvd{display:none}
.rmck{display:none}.rmck.vis{display:grid}
.rmvw{flex:1;display:flex;min-height:0;position:relative;overflow:hidden}
.rmvm{flex:1;min-width:0;display:flex;position:relative;overflow:hidden}.rmvm .rmvk{flex:1;min-width:0}
@media(min-width:761px){
  .rm{margin:0;contain:none;padding-bottom:90px}
  .rmh{padding:0;gap:10px;min-height:52px}.rmh h1{font-size:30px}
  .rmmob{display:none!important}
  .rmqd{display:block;width:240px;margin:0;border-radius:10px;background:var(--fill,rgba(118,118,128,.12));border:0;padding:8px 12px;font-size:14px}
  .rmmida{display:flex;align-items:center;gap:6px;color:var(--mut);margin:0;text-transform:none;letter-spacing:0}.rmmida input{width:110px;margin:0}
  .rmadd{display:inline-flex;margin:0}
  .rmch{padding:8px 0 2px;flex-wrap:wrap}
  .rmdica{display:inline-block;align-self:center;font-size:12px;color:var(--mut);margin-left:6px}
  .rmdr{display:block;font-size:12px;color:var(--mut);margin:18px 0 0}
  .rmg{columns:var(--rmw,230px) auto;column-gap:12px;padding:14px 0 0}
  .rmt{margin-bottom:12px;border-radius:14px}
  .rmt:active{transform:none}
  .rmov{display:block;position:absolute;left:0;right:0;bottom:0;padding:28px 12px 10px;background:linear-gradient(transparent,rgba(0,0,0,.62));color:#fff;opacity:0;transition:opacity .18s;pointer-events:none}
  .rmov b{display:block;font-size:13px;font-weight:600;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rmov small{display:block;font-size:11px;opacity:.85;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rmt:hover .rmov{opacity:1}
  .rmt .rmck{display:grid;opacity:0;transition:opacity .15s;cursor:pointer}
  .rmt:hover .rmck,.rmt.on .rmck,.rmck.vis{opacity:1}
  .rmt:hover{box-shadow:0 6px 20px rgba(0,0,0,.12)}
  .rmarr .rmt{transition:none}
  .rmtg button.rmsobre{background:var(--tint,#007aff);color:#fff;transform:scale(1.08)}
  .rmarr .rmtg button{outline:1.5px dashed var(--tint,#007aff);outline-offset:1px}
  .rmsb{left:50%;right:auto;transform:translateX(-50%);bottom:28px;width:auto;min-width:440px}
  .rmfab{display:none}
  #s-referencies.drop .rm::before{content:"";position:fixed;inset:16px;border:3px dashed var(--tint,#007aff);border-radius:24px;background:color-mix(in srgb,var(--tint,#007aff) 8%,transparent);z-index:30;pointer-events:none}
  #s-referencies.drop .rm::after{content:attr(data-drop);position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);font-size:22px;font-weight:600;color:var(--tint,#007aff);background:var(--card);padding:14px 22px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.15);z-index:31;pointer-events:none}
  .rmbig .rmcam{display:none}
  .rmv{background:#0c0c0e}
  .rmvc,.rmvb{display:none}
  .rmva{display:grid;place-items:center;position:absolute;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:23px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:28px;cursor:pointer;z-index:2}
  .rmva:hover{background:rgba(255,255,255,.26)}.rmva.e{left:16px}.rmva.d{right:16px}
  .rmvs{padding:12px 76px}
  .rmvd{display:flex;flex-direction:column;gap:6px;width:340px;flex:none;background:var(--card);color:var(--ink);padding:18px;overflow-y:auto;border-radius:16px 0 0 0}
  .rmvd label{font-size:12px;color:var(--mut);margin:10px 0 0;text-transform:none;letter-spacing:0}
  .rmvd .rmvt1{font-size:18px;font-weight:600;border:0;background:transparent;padding:4px 0;margin:0}
  .rmvd textarea,.rmvd input{margin:0}
  .rmvh{color:var(--tint,#007aff);font-size:14px;text-decoration:none}
  .rmvtg{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .rmvtg span{display:inline-flex;align-items:center;gap:2px;background:var(--fill);border-radius:14px;padding:4px 4px 4px 10px;font-size:13px}
  .rmvtg span button{border:0;background:none;color:var(--mut);font-size:15px;cursor:pointer;padding:0 4px}
  .rmvtg input{flex:1;min-width:90px;border:0;background:transparent;font-size:13px;padding:4px}
  .rmvdb{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.rmvdb .del{margin:0 0 0 auto}
  .rmvk1{margin-top:auto;font-size:11px;color:var(--mut)}
}
`;
    document.head.appendChild(st);
  }
  const tileM = r => {
    const t = thumbDe(r), on = SEL && SEL.has(r.id), pv = r.pend && /^video\//.test(r.pend.tipo);
    const med = t ? `<img src="${E(t)}" alt="" loading="lazy" onerror="this.closest('.rmt').classList.add('sense')">` : pv ? `<video src="${MED.url(r.pend.id)}#t=0.1" muted playsinline preload="metadata"></video>` : "";
    const durT = r.dur ? " " + Math.floor(r.dur / 60) + ":" + String(Math.round(r.dur % 60)).padStart(2, "0") : "";
    const bdg = esVid(r) ? "▶" + (durT || (r.plat ? " " + E(r.plat) : "")) : esLnk(r) ? "↗ " + E(r.plat && r.plat !== "Web" ? r.plat : host(r.url)) : "";
    const tt = tags(r);
    return `<div class="rmt${med ? "" : " sense"}${on ? " on" : ""}" data-fk="mveu" data-id="${r.id}" draggable="${fi.matches ? "true" : "false"}">${med}${bdg ? `<i class="rmb">${bdg}</i>` : ""}<div class="rmtx"><b>${E(r.titulo || r.nom || "")}</b>${r.url ? `<small>${E(host(r.url))}</small>` : ""}</div>${med ? `<div class="rmov"><b>${E(r.titulo || r.nom || "")}</b>${tt.length ? `<small>${tt.map(t => "# " + E(t)).join("  ")}</small>` : ""}</div>` : ""}${r.pend ? `<i class="rmpd">Preparant…</i>` : ""}<span class="rmck${SEL ? " vis" : ""}" data-fk="msel1" data-id="${r.id}" title="Seleccionar">${on ? "✓" : ""}</span></div>`;
  };
  function pintaM(o) {
    cssR();
    const ls = o.ls.filter(r => !tipF || (tipF === "img" ? esImg(r) : tipF === "vid" ? esVid(r) : esLnk(r))); if (!VW) LV = ls; ULTS = ls;
    const graella = ls.length ? `<div class="rmg">${ls.map(tileM).join("")}</div>` : `<div class="rmbuit">${o.base.length ? "Res amb aquest filtre." : "Encara no hi ha referències.<br>Toca <b>+</b> per afegir-ne de la galeria, la càmera o un enllaç."}</div>`;
    // escrivint a la cerca: només es refà la graella (si no, el teclat es tancaria)
    const gw = el.querySelector("#rmgw"); if (gw && document.activeElement && document.activeElement.id === "rfq") { gw.innerHTML = graella; return }
    const fil = [["", "Totes"], ["img", "Imatges"], ["vid", "Vídeos"], ["lnk", "Enllaços"]], pnom = fp === "cap" ? "Sense projecte" : fp ? ((o.meus.find(p => p.id === fp) || {}).titulo || "Projecte") : "Projecte";
    el.innerHTML = `<div class="rm" style="--rmw:${MIDA}px" data-drop="${E(o.pnom ? "Deixa-ho anar per afegir-ho a " + o.pnom : "Deixa-ho anar per afegir-ho a la biblioteca")}">
      <div class="rmh"><h1>Referències</h1><span style="flex:1"></span>
        <input class="rmqd" id="rfq" type="search" placeholder="Cerca" value="${E(q)}">
        <label class="rmmida" title="Mida de les miniatures">${SVG('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', 16)}<input type="range" id="rmmida" min="140" max="420" step="10" value="${MIDA}"></label>
        ${SEL ? `<button class="rmlk" data-fk="mfisel" style="font-weight:600">Fet</button>` : `<button class="rmic rmmob" data-fk="mcerca" aria-label="Cercar">${IC.cerca}</button>${o.ls.length ? `<button class="rmlk" data-fk="msel">Seleccionar</button>` : ""}`}
        <button class="b rmadd" data-fk="mnou">+ Afegir</button></div>
      ${cerca || q ? `<input class="rmq rmmob" id="rfq" type="search" placeholder="Cerca" value="${E(q)}" enterkeyhint="search">` : ""}
      <div class="rmch">${fil.map(([v, l]) => `<button class="${tipF === v ? "on" : ""}" data-fk="mtip" data-v="${v}">${l}</button>`).join("")}${o.pid ? "" : `<button class="${fp ? "on" : ""}" data-fk="mproj">${E(pnom)} ▾</button>`}</div>
      ${o.tg.length ? `<div class="rmch rmtg">${o.tg.map(t => `<button class="${tag === t ? "on" : ""}" data-fk="tag" data-v="${tag === t ? "" : E(t)}" data-tg="${E(t)}"># ${E(t)}</button>`).join("")}<span class="rmdica">Arrossega-hi referències per etiquetar-les</span></div>` : ""}
      <div id="rmgw">${graella}</div>
      ${o.dr ? `<p class="rmdr">${o.dr.connectat ? `Originals al Drive${o.carp ? ` · <a href="${E(o.carp)}" target="_blank" rel="noopener">obrir la carpeta</a>` : ""}` : `Es desen en versió lleugera · <a href="#" data-fk="cfg">connectar el Drive</a> per guardar-ne els originals`} · arrossega fitxers o enllaços aquí, o enganxa'ls amb ⌘V</p>` : ""}
      ${SEL ? `<div class="rmsb"><span>${SEL.size ? SEL.size + (SEL.size === 1 ? " seleccionada" : " seleccionades") : "Toca per seleccionar"}</span><button data-fk="msetq" ${SEL.size ? "" : "disabled"}>Etiquetar</button><button data-fk="msproj" ${SEL.size ? "" : "disabled"}>A un projecte</button><button class="x" data-fk="msdel" ${SEL.size ? "" : "disabled"}>${o.pid ? "Treure" : "Eliminar"}</button></div>` : `<button class="rmfab" data-fk="mnou" aria-label="Afegir referències">+</button>`}
    </div>`;
    if (cerca && !q && !fi.matches) { const i = el.querySelector(".rmq#rfq"); if (i) i.focus() }
  }

  // ---------- afegir ----------
  function fullNou() {
    const pid = pidAra();
    H.sheet(`<div class="rms"><div class="rmsh"><h2>Afegir referències</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div>
      <div class="rmbig">
        <label><i>${IC.gal}</i>Galeria<input type="file" accept="image/*,video/*" multiple id="rmgal" hidden></label>
        <label class="rmcam"><i>${IC.cam}</i>Càmera<input type="file" accept="image/*,video/*" capture="environment" id="rmcam" hidden></label>
        <button data-rm="paste"><i>${IC.clip}</i>Enganxar enllaç</button>
        ${pid ? `<button data-rm="bib"><i>${IC.bib}</i>De la biblioteca</button>` : `<button data-rm="pdf"><i>${IC.pdf}</i>Fotos d'un PDF</button>`}
      </div>
      ${pid ? `<div class="rmrow" data-rm="pdf"><span>Fotos d'un PDF</span><em>›</em></div>` : ""}
      <div class="rmrow" data-rm="drec"><span>Des d'Instagram, Fotos o Safari<small>Compartir → «Referència al hub»</small></span><em>›</em></div></div>`);
  }
  async function safata(fs) {
    const pr = projDesti(), st = fs.map(() => ""), urls = fs.map(f => URL.createObjectURL(f)), docs = [], T = new Set(tag ? [tag] : []);
    const totes = await H.col("ref"), freq = {}; totes.forEach(r => tags(r).forEach(t => freq[t] = (freq[t] || 0) + 1));
    const llista = () => [...new Set([...T, ...Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b))])].slice(0, 24);
    const pinta = () => {
      const c = document.getElementById("rmsaf"); if (!c) return; const fet = st.filter(x => x === "ok").length, err = st.filter(x => x === "err").length, acabat = st.every(x => x === "ok" || x === "err");
      c.innerHTML = `<div class="rmsh"><h2>${acabat ? (fet ? (fet === 1 ? "Afegida" : fet + " afegides") : "No s'ha pogut") : `Pujant ${Math.min(fet + err + 1, fs.length)} de ${fs.length}…`}</h2><button class="b" data-k="cerrar">Fet</button></div>
        <div class="rmsf">${fs.map((f, i) => `<div class="${st[i]}">${/^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name) ? `<video src="${urls[i]}#t=0.1" muted playsinline preload="metadata"></video>` : `<img src="${urls[i]}" alt="">`}<i>${st[i] === "err" ? "!" : ""}</i></div>`).join("")}</div>
        <p class="rmst">Etiquetes${fs.length > 1 ? " per a totes" : ""}</p>
        <div class="rmtgs">${llista().map(t => `<button class="${T.has(t) ? "on" : ""}" data-rm="stag" data-v="${E(t)}"># ${E(t)}</button>`).join("")}<button data-rm="snou">+ Nova</button></div>
        <p class="em" style="margin-top:14px">${pr ? "Van a les referències d'aquest projecte" : "Van a la biblioteca"}. Pots tancar aquest full: es continuen pujant.</p>`;
    };
    const posaTags = () => docs.forEach(d => { d.tags = [...T]; H.put(d) });
    SAF = { T, pinta, posaTags };
    H.sheet(`<div class="rms" id="rmsaf"></div>`, () => { SAF = null; setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 60000); pintar() }); pinta();
    for (const [i, f] of fs.entries()) {
      st[i] = "puja"; pinta();
      let o = null; try { o = await MED.puja(f, { tipus: "ref", proj: pr, lloc: [...T][0] || "" }) } catch (e) { }
      if (!o) { st[i] = "err"; pinta(); continue }
      const d = { id: H.uid("ref"), titulo: f.name.replace(/\.\w+$/, ""), ...o, tags: [...T], proyectos: pr ? [pr] : [] };
      await H.put(d, 1); docs.push(d); st[i] = "ok"; pinta();
    }
    const n = st.filter(x => x === "ok").length; if (!document.getElementById("rmsaf")) H.toast(n ? `${n} ${n === 1 ? "referència afegida" : "referències afegides"}` : "No s'ha afegit res");
  }
  let SAF = null;
  async function fullDrecera() {
    let base = ""; try { base = (await H.api("GET", "drecera")).url.replace(/\?u=$/, "") } catch (e) { }
    const cp = (t, v) => `<div class="ls" style="margin:6px 0 10px"><code style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(v || "")}</code>${v ? `<button class="b2" data-rm="cp" data-v="${E(v)}">${t}</button>` : ""}</div>`;
    H.sheet(`<div class="rms"><div class="rmsh"><h2>Referència al hub</h2><button class="b" data-k="cerrar">Fet</button></div>
      <p class="em" style="margin-top:0">Des de qualsevol app: Compartir → l'atajo → tries el projecte i ja és aquí. Es fan una sola vegada a l'app Atajos.</p>
      ${base ? "" : `<p class="em">Abans, crea l'enllaç secret a Configuració → Dreceres.</p>`}
      <h3>1 · Enllaços (Instagram, TikTok, YouTube, Pinterest, Safari…)</h3>
      <ol class="pasos">
        <li>Atajos → <b>+</b> → nom <b>Referència al hub</b>. A la ⓘ: <b>«Mostrar en hoja de compartir»</b>, i a «Recibir» deixa només <b>URL</b> i <b>Texto</b>.</li>
        <li><b>«Obtener contenido de URL»</b> amb aquest enllaç (dona la llista de projectes):</li></ol>
      ${cp("Copiar", base && base + "?rl=1")}
      <ol class="pasos" start="3">
        <li><b>«Dividir texto»</b> per <b>Saltos de línea</b>.</li>
        <li><b>«Elegir de la lista»</b>; a «Mensaje» posa «A quin projecte?».</li>
        <li><b>«Obtener contenido de URL»</b> amb aquest altre enllaç. Obre-la: Método <b>POST</b>, Cuerpo de la solicitud <b>JSON</b>, i afegeix dos camps de Texto: <b>p</b> = «Elemento elegido» i <b>u</b> = «Entrada del atajo».</li></ol>
      ${cp("Copiar", base && base + "?rf=1")}
      <ol class="pasos" start="6"><li><b>«Mostrar notificación»</b> amb «Contenido de la URL».</li></ol>
      <h3 style="margin-top:18px">2 · Fotos i vídeos de la galeria</h3>
      <ol class="pasos">
        <li>Mantén premut l'atajo anterior → <b>Duplicar</b> → nom <b>Referència des de Fotos</b>. A la ⓘ, a «Recibir» deixa només <b>Imágenes</b> i <b>Contenido multimedia</b>.</li>
        <li>Després d'«Elegir de la lista», afegeix <b>«Codificar URL»</b> amb «Elemento elegido».</li>
        <li>Esborra l'últim «Obtener contenido de URL» i posa <b>«Repetir con cada elemento»</b> amb «Entrada del atajo».</li>
        <li>A dins, <b>«Obtener contenido de URL»</b>: enganxa aquest enllaç i, just al final, afegeix la variable «URL codificada». Obre-la: Método <b>POST</b>, Cuerpo <b>Archivo</b> → «Elemento de repetición».</li></ol>
      ${cp("Copiar", base && base + "?rf=1&p=")}
      <ol class="pasos" start="5"><li>La notificació, després de «Fin de repetir», amb «Resultados de repetición».</li>
        <li>A Fotos, tria una o més fotos o vídeos → Compartir → <b>Referència des de Fotos</b>.</li></ol>
      <p class="em">Cada arxiu pot fer fins a 95 MB (un vídeo d'1080p, uns 90 segons). Les fotos i vídeos es preparen sols el primer cop que obres Referències al mòbil: còpia lleugera, miniatura i l'original al Drive si està connectat.</p></div>`);
  }

  // ---------- visor a pantalla completa ----------
  function obreVisor(id) {
    const i = LV.findIndex(r => r.id === id); if (i < 0) return;
    tancaV(1); const o = document.createElement("div"); o.className = "rmv"; document.body.appendChild(o);
    VW = { o, i, p: new Map() }; document.documentElement.style.overflow = "hidden"; pintaV(); requestAnimationFrame(() => o.classList.add("in"));
  }
  function tancaV(ara) {
    if (!VW) return; const o = VW.o; VW = null; document.documentElement.style.overflow = "";
    o.querySelectorAll("video").forEach(v => v.pause()); if (ara) return o.remove();
    o.classList.remove("in"); setTimeout(() => o.remove(), 240);
  }
  const slideV = r => {
    if (!r) return `<div class="rmvs"></div>`;
    const vd = r.url && H.video(r.url), t = thumbDe(r), vid = r.video ? MED.url(r.video) : r.pend && /^video\//.test(r.pend.tipo) ? MED.url(r.pend.id) : "";
    const m = vid ? `<video src="${vid}" ${r.img ? `poster="${MED.url(r.img)}"` : ""} controls playsinline preload="metadata"></video>`
      : vd ? `<div class="rmvp" data-v="play" data-e="${E(vd.embed)}">${t ? `<img src="${E(t)}" alt="">` : ""}<span>▶</span></div>`
        : t ? `<img class="rmvi" src="${E(t)}" alt="" draggable="false">` : `<div class="rmvl"><b>${E(r.titulo || "")}</b><small>${E(host(r.url || ""))}</small></div>`;
    return `<div class="rmvs">${m}${r.url && !vd ? `<a class="rmvo" href="${E(r.url)}" target="_blank" rel="noopener">Obrir ${r.plat && r.plat !== "Web" ? "a " + E(r.plat) : "l'enllaç"} ↗</a>` : ""}</div>`;
  };
  function pintaV() {
    const { o, i } = VW, r = LV[i];
    o.innerHTML = `<div class="rmvt"><button data-v="x" aria-label="Tancar">✕</button><span>${i + 1} de ${LV.length}</span><span style="width:40px"></span></div>
      <div class="rmvw"><div class="rmvm"><div class="rmvk">${slideV(LV[i - 1])}${slideV(r)}${slideV(LV[i + 1])}</div>
        ${i > 0 ? `<button class="rmva e" data-v="prev" aria-label="Anterior">‹</button>` : ""}${i < LV.length - 1 ? `<button class="rmva d" data-v="next" aria-label="Següent">›</button>` : ""}</div>
        ${panellV(r)}</div>
      <div class="rmvc"><b>${E(r.titulo || "")}</b>${tags(r).length ? `<small>${tags(r).map(t => "# " + E(t)).join("   ")}</small>` : ""}${r.nota ? `<small>${E(r.nota)}</small>` : ""}</div>
      <div class="rmvb"><button data-v="info">Detalls</button><button data-v="share">Compartir</button><button class="x" data-v="del">Eliminar</button></div>`;
    VW.k = o.querySelector(".rmvk"); VW.sc = 1; VW.tx = 0; VW.ty = 0; posaV(0);
  }
  // escriptori: panell de la dreta per retocar-la sense sortir del visor
  const panellV = r => {
    const fitx = r.video || r.img || (r.pend && r.pend.id);
    return `<aside class="rmvd"><input class="rmvt1" data-vf="titulo" value="${E(r.titulo || "")}" placeholder="Títol">
      ${r.url ? `<a class="rmvh" href="${E(r.url)}" target="_blank" rel="noopener">${E(r.plat && r.plat !== "Web" ? r.plat : host(r.url))} ↗</a>` : ""}
      <label>Etiquetes</label><div class="rmvtg">${tags(r).map(t => `<span># ${E(t)}<button data-v="tagx" data-t="${E(t)}" aria-label="Treure">×</button></span>`).join("")}<input data-vtag placeholder="+ etiqueta" list="rmvtl"></div>
      <label>Nota</label><textarea data-vf="nota" rows="4" placeholder="Per què t'agrada, on la faries servir…">${E(r.nota || "")}</textarea>
      ${!r.url ? `<label>D'on surt</label><input data-vf="font" value="${E(r.font || "")}" placeholder="Pel·lícula, enllaç…">` : ""}
      <div class="rmvdb">${fitx && !r.url ? `<a class="b2" href="${MED.url(fitx)}" download="${E((r.titulo || "referencia").replace(/[\\/:*?"<>|]/g, ""))}">Descarregar</a>` : ""}${r.drive && r.drive.url ? `<a class="b2" href="${E(r.drive.url)}" target="_blank" rel="noopener">Original al Drive</a>` : ""}<button class="b2" data-v="info">Projectes i més</button><button class="del" data-v="del">Eliminar</button></div>
      <p class="rmvk1">← → per passar · Esc per tancar</p><datalist id="rmvtl">${[...new Set(LV.flatMap(tags))].map(t => `<option value="${E(t)}">`).join("")}</datalist></aside>`;
  };
  const posaV = (dx, anim) => { VW.k.style.transition = anim ? "transform .3s cubic-bezier(.2,.9,.25,1)" : "none"; VW.k.style.transform = `translateX(calc(-100% + ${dx}px))` };
  const imgV = () => VW && VW.k.children[1] && VW.k.children[1].querySelector(".rmvi");
  const zoomV = () => { const im = imgV(); if (im) im.style.transform = VW.sc > 1 ? `translate(${VW.tx}px,${VW.ty}px) scale(${VW.sc})` : "" };
  function passaV(d) {
    const n = VW.i + d; if (n < 0 || n >= LV.length) return posaV(0, true);
    posaV(-d * VW.k.clientWidth, true); const v = VW; setTimeout(() => { if (VW !== v) return; v.i = n; pintaV() }, 300);
  }
  document.addEventListener("pointerdown", e => {
    if (!VW || !e.target.closest(".rmv .rmvk") || (e.pointerType === "mouse" && e.target.closest("video"))) return; const p = VW.p; p.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (p.size === 2) { const [a, b] = [...p.values()]; VW.g = { m: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), s0: VW.sc }; return }
    if (p.size === 1) { VW.g = { m: "", x: e.clientX, y: e.clientY, tx: VW.tx, ty: VW.ty, t: Date.now() }; VW.mog = 0 }
  });
  document.addEventListener("pointermove", e => {
    if (!VW || !VW.g || !VW.p.has(e.pointerId)) return; VW.p.set(e.pointerId, { x: e.clientX, y: e.clientY }); const g = VW.g;
    if (g.m === "pinch") { if (VW.p.size < 2) return; const [a, b] = [...VW.p.values()]; VW.sc = Math.min(5, Math.max(1, g.s0 * Math.hypot(a.x - b.x, a.y - b.y) / (g.d0 || 1))); if (VW.sc === 1) { VW.tx = VW.ty = 0 } return zoomV() }
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.m) { if (Math.hypot(dx, dy) < 10) return; VW.mog = 1; g.m = VW.sc > 1 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "sw" : dy > 0 ? "baixa" : "x" }
    if (g.m === "pan") { VW.tx = g.tx + dx; VW.ty = g.ty + dy; zoomV() }
    if (g.m === "sw") posaV((VW.i === 0 && dx > 0) || (VW.i === LV.length - 1 && dx < 0) ? dx / 3 : dx);
    if (g.m === "baixa") { const f = Math.max(0, dy); VW.k.style.transition = "none"; VW.k.style.transform = `translateX(-100%) translateY(${f}px) scale(${1 - Math.min(f, 400) / 1600})`; VW.o.style.backgroundColor = `rgba(0,0,0,${1 - Math.min(f, 300) / 400})` }
  });
  const fiV = e => {
    if (!VW || !VW.p.has(e.pointerId)) return; VW.p.delete(e.pointerId); const g = VW.g; if (!g) return;
    if (g.m === "pinch") { if (!VW.p.size) VW.g = null; else { const [a] = [...VW.p.values()]; VW.g = { m: "pan", x: a.x, y: a.y, tx: VW.tx, ty: VW.ty } } return }
    if (VW.p.size) return; VW.g = null; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.m === "sw") { const w = VW.k.clientWidth, rap = Math.abs(dx) / Math.max(1, Date.now() - g.t) > .5; return dx < -w / 5 || (rap && dx < -30) ? passaV(1) : dx > w / 5 || (rap && dx > 30) ? passaV(-1) : posaV(0, true) }
    if (g.m === "baixa") { if (dy > 110) return tancaV(); VW.o.style.backgroundColor = ""; return posaV(0, true) }
    if (!g.m && e.type === "pointerup" && imgV() && e.target.closest(".rmvi")) { // doble toc: zoom
      if (VW.dt && Date.now() - VW.dt < 300) { VW.dt = 0; VW.sc = VW.sc > 1 ? 1 : 2.5; VW.tx = VW.ty = 0; const im = imgV(); im.style.transition = "transform .25s"; zoomV(); setTimeout(() => { if (im) im.style.transition = "" }, 260) } else VW.dt = Date.now();
    }
  };
  document.addEventListener("input", e => { if (!VW || !VW.o.contains(e.target)) return; const f = e.target.dataset.vf, r = LV[VW.i]; if (!f || !r) return; r[f] = e.target.value; H.put(r); if (f === "titulo") { const c = VW.o.querySelector(".rmvc b"); if (c) c.textContent = r.titulo } });
  document.addEventListener("keydown", async e => {
    if (!VW || !e.target.matches || !e.target.matches("[data-vtag]") || e.key !== "Enter") return; e.preventDefault();
    const t = e.target.value.trim().replace(/^#\s*/, ""), r = LV[VW.i]; if (!t || !r) return; if (!tags(r).includes(t)) { r.tags = tags(r).concat(t); await H.put(r, 1) }
    e.target.value = ""; e.target.insertAdjacentHTML("beforebegin", `<span># ${E(t)}<button data-v="tagx" data-t="${E(t)}" aria-label="Treure">×</button></span>`);
  });
  document.addEventListener("wheel", e => { if (!VW || !e.ctrlKey || !imgV()) return; e.preventDefault(); VW.sc = Math.min(5, Math.max(1, VW.sc * (1 - e.deltaY * .01))); if (VW.sc === 1) VW.tx = VW.ty = 0; zoomV() }, { passive: false });
  document.addEventListener("pointerup", fiV); document.addEventListener("pointercancel", fiV);
  document.addEventListener("keydown", e => { if (!VW || document.querySelector(".hdlg")) return; if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "")) { if (e.key === "Escape") document.activeElement.blur(); return } if (e.key === "Escape") tancaV(); if (e.key === "ArrowRight") passaV(1); if (e.key === "ArrowLeft") passaV(-1) });
  document.addEventListener("click", async e => {
    if (!VW || !VW.o.contains(e.target)) return;
    if (fi.matches && e.target.classList.contains("rmvs") && !VW.mog) return tancaV(); // clic al fons
    const b = e.target.closest("[data-v]"); if (!b) return; const r = LV[VW.i], k = b.dataset.v;
    if (k === "x") return tancaV();
    if (k === "prev") return passaV(-1);
    if (k === "next") return passaV(1);
    if (k === "tagx") { r.tags = tags(r).filter(t => t !== b.dataset.t); await H.put(r, 1); return b.parentElement.remove() }
    if (k === "play") { b.removeAttribute("data-v"); b.innerHTML = `<iframe src="${E(b.dataset.e)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`; return }
    if (k === "info") { tancaV(1); return veure(r.id) }
    if (k === "share") {
      try {
        if (r.url) return await navigator.share({ title: r.titulo || "", url: r.url });
        const id = r.video || r.img || (r.pend && r.pend.id); if (!id) return;
        const bl = await (await fetch(MED.url(id))).blob(), f = new File([bl], (r.titulo || "referencia").replace(/[\\/:*?"<>|]/g, "") + (bl.type.includes("video") ? ".mp4" : ".jpg"), { type: bl.type });
        if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] });
        H.toast("Aquest aparell no pot compartir l'arxiu");
      } catch (er) { if (er && er.name !== "AbortError") H.toast("No s'ha pogut compartir") }
      return;
    }
    if (k === "del") {
      const pid = pidAra();
      if (pid && (r.proyectos || []).length > 1) { if (!await H.confirma("També és d'altres projectes. Treure-la només d'aquest?", { ok: "Treure-la" })) return; r.proyectos = r.proyectos.filter(x => x !== pid); await H.put(r, 1) }
      else { if (!await H.confirma("Eliminar aquesta referència?", { ok: "Eliminar", perill: 1 })) return; await esborraRef(r) }
      LV.splice(VW.i, 1); if (!LV.length) return tancaV(); VW.i = Math.min(VW.i, LV.length - 1); pintaV();
    }
  });

  // ---------- tocs a la graella ----------
  el.addEventListener("click", async e => {
    if (!el.querySelector(".rm")) return;
    const b = e.target.closest("[data-fk]"); if (!b) return; const k = b.dataset.fk;
    if (k === "msel1") { e.stopPropagation(); return togSel(b.dataset.id, e) }
    if (k === "mveu") { if (Date.now() - supClic < 600) return; const id = b.dataset.id; if (SEL || e.metaKey || e.ctrlKey || e.shiftKey) return togSel(id, e); return obreVisor(id) }
    if (k === "mtip") { tipF = b.dataset.v; return pintar() }
    if (k === "mcerca") { cerca = !cerca; if (!cerca) q = ""; return pintar() }
    if (k === "msel") { SEL = new Set(); return pintar() }
    if (k === "mfisel") { SEL = null; return pintar() }
    if (k === "mnou") return fullNou();
    if (k === "mproj") { const ps = (await H.col("proyecto")).filter(H.meu); return H.sheet(`<div class="rms"><h2>Projecte</h2>${[["", "Tots els projectes"], ["cap", "Sense projecte"]].concat(ps.map(p => [p.id, p.titulo || "Sense títol"])).map(([v, l]) => `<div class="rmrow" data-rm="fp" data-v="${E(v)}"><span>${E(l)}</span><em>${fp === v ? "✓" : ""}</em></div>`).join("")}</div>`) }
    if (k === "msetq" && SEL && SEL.size) {
      const t = ((await H.pregunta(`Etiqueta per a ${SEL.size === 1 ? "la referència" : "les " + SEL.size + " referències"}`, tag || "")) || "").trim(); if (!t) return;
      for (const r of (await H.col("ref")).filter(x => SEL.has(x.id))) if (!tags(r).includes(t)) { r.tags = tags(r).concat(t); await H.put(r, 1) }
      H.toast("Etiquetades «" + t + "»"); SEL = null; return pintar();
    }
    if (k === "msproj" && SEL && SEL.size) { const ps = (await H.col("proyecto")).filter(H.meu); return H.sheet(`<div class="rms"><div class="rmsh"><h2>Afegir a un projecte</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div>${ps.map(p => `<div class="rmrow" data-rm="aproj" data-v="${E(p.id)}"><span>${E(p.titulo || "Sense títol")}</span><em>›</em></div>`).join("")}</div>`) }
    if (k === "msdel" && SEL && SEL.size) {
      const pid = pidAra(), ls = (await H.col("ref")).filter(x => SEL.has(x.id));
      if (!await H.confirma(`${pid ? "Treure" : "Eliminar"} ${ls.length === 1 ? "aquesta referència" : "aquestes " + ls.length + " referències"}?`, { ok: pid ? "Treure" : "Eliminar", perill: 1 })) return;
      for (const r of ls) { if (pid && (r.proyectos || []).length > 1) { r.proyectos = r.proyectos.filter(x => x !== pid); await H.put(r, 1) } else await esborraRef(r) }
      SEL = null; return pintar();
    }
  });
  // seleccionar: cercle, ⌘/Ctrl+clic (una), Maj+clic (un tram), ⌘A (totes), Esc (cap), Supr (treure/eliminar)
  let ULTSEL = null;
  function togSel(id, e) {
    SEL = SEL || new Set();
    if (e && e.shiftKey && ULTSEL && ULTS) { const a = ULTS.findIndex(x => x.id === ULTSEL), b = ULTS.findIndex(x => x.id === id); if (a >= 0 && b >= 0) ULTS.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => SEL.add(x.id)) }
    else SEL.has(id) ? SEL.delete(id) : SEL.add(id);
    ULTSEL = id; if (!SEL.size && fi.matches) SEL = null; pintar();
  }
  document.addEventListener("keydown", e => {
    if (el.hidden || VW || !document.getElementById("hsh").hidden || document.querySelector(".hdlg") || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") || (document.activeElement || {}).isContentEditable) return;
    if (e.key === "Escape" && SEL) { SEL = null; return pintar() }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a" && ULTS && ULTS.length) { e.preventDefault(); SEL = new Set(ULTS.map(x => x.id)); return pintar() }
    if ((e.key === "Backspace" || e.key === "Delete") && SEL && SEL.size) { e.preventDefault(); const b = el.querySelector("[data-fk=msdel]"); if (b) b.click() }
  });
  el.addEventListener("input", e => { if (e.target.id === "rmmida") { MIDA = +e.target.value; const m = el.querySelector(".rm"); if (m) m.style.setProperty("--rmw", MIDA + "px"); try { localStorage.setItem("rm-mida", MIDA) } catch (er) { } } });
  // arrossegar referències a una etiqueta (amb les seleccionades, si n'és una)
  el.addEventListener("dragstart", e => {
    const t = e.target.closest && e.target.closest(".rmt"); if (!t) return;
    const ids = SEL && SEL.has(t.dataset.id) ? [...SEL] : [t.dataset.id];
    e.dataTransfer.setData(RMID, JSON.stringify(ids)); e.dataTransfer.effectAllowed = "copy"; el.classList.add("rmarr");
  });
  el.addEventListener("dragend", () => { el.classList.remove("rmarr"); el.querySelectorAll(".rmsobre").forEach(x => x.classList.remove("rmsobre")) });
  el.addEventListener("dragover", e => { const c = e.target.closest && e.target.closest("[data-tg]"); if (!c || !e.dataTransfer.types.includes(RMID)) return; e.preventDefault(); el.querySelectorAll(".rmsobre").forEach(x => x !== c && x.classList.remove("rmsobre")); c.classList.add("rmsobre") });
  el.addEventListener("drop", async e => {
    const c = e.target.closest && e.target.closest("[data-tg]"); if (!c || !e.dataTransfer.types.includes(RMID)) return; e.preventDefault();
    let ids = []; try { ids = JSON.parse(e.dataTransfer.getData(RMID)) } catch (er) { return } const t = c.dataset.tg; let n = 0;
    for (const x of (await H.col("ref")).filter(x => ids.includes(x.id))) if (!tags(x).includes(t)) { x.tags = tags(x).concat(t); await H.put(x, 1); n++ }
    H.toast(n ? `${n === 1 ? "Etiquetada" : n + " etiquetades"} «${t}»` : "Ja la tenien"); el.classList.remove("rmarr"); pintar();
  });

  // mantenir premut una miniatura (amb el dit): entra a seleccionar (com a Fotos)
  el.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return; const t = e.target.closest(".rmt"); if (!t) return;
    LP = { x: e.clientX, y: e.clientY, h: setTimeout(() => { LP = null; supClic = Date.now(); SEL = SEL || new Set(); SEL.add(t.dataset.id); if (navigator.vibrate) navigator.vibrate(10); pintar() }, 480) };
  });
  el.addEventListener("pointermove", e => { if (LP && Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 8) { clearTimeout(LP.h); LP = null } });
  ["pointerup", "pointercancel"].forEach(t => el.addEventListener(t, () => { if (LP) { clearTimeout(LP.h); LP = null } }));
  el.addEventListener("contextmenu", e => { if (!fi.matches && e.target.closest(".rmt")) e.preventDefault() });
  // fulls (afegir, safata, projecte, drecera)
  const hsh = document.getElementById("hsh");
  hsh.addEventListener("click", async e => {
    const b = e.target.closest("[data-rm]"); if (!b) return; const k = b.dataset.rm;
    if (k === "paste") { let t = ""; try { t = (await navigator.clipboard.readText() || "").trim() } catch (er) { } H.cerrar(); return desDEnllac(/https?:\/\//i.test(t) ? (t.match(/https?:\/\/\S+/) || [t])[0] : "") }
    if (k === "bib") { H.cerrar(); return deBib() }
    if (k === "pdf") { H.cerrar(); return PDFIMG.tria({ desti: { t: "ref", proj: projDesti() }, fet: pintar }) }
    if (k === "drec") return fullDrecera();
    if (k === "cp") { try { await navigator.clipboard.writeText(b.dataset.v); H.toast("Copiat") } catch (er) { H.toast("No s'ha pogut copiar") } return }
    if (k === "fp") { fp = b.dataset.v; tag = ""; H.cerrar(); return pintar() }
    if (k === "aproj" && SEL) { const v = b.dataset.v; let n = 0; for (const x of (await H.col("ref")).filter(x => SEL.has(x.id))) if (!(x.proyectos || []).includes(v)) { x.proyectos = (x.proyectos || []).concat(v); await H.put(x, 1); n++ } H.cerrar(); H.toast(n ? `${n === 1 ? "Afegida" : n + " afegides"} al projecte` : "Ja hi eren"); SEL = null; return pintar() }
    if (k === "stag" && SAF) { const t = b.dataset.v; SAF.T.has(t) ? SAF.T.delete(t) : SAF.T.add(t); SAF.posaTags(); return SAF.pinta() }
    if (k === "snou" && SAF) { const s0 = SAF, t = ((await H.pregunta("Etiqueta nova", "")) || "").trim(); if (!t) return; s0.T.add(t); s0.posaTags(); return s0.pinta() }
  });
  hsh.addEventListener("change", e => { const t = e.target; if ((t.id === "rmgal" || t.id === "rmcam") && t.files.length) { const fs = [...t.files]; t.value = ""; safata(fs) } });

  // ---------- arribades per la drecera: preparar-les ----------
  const pot = (f, video) => new Promise(ok => {
    const u = URL.createObjectURL(f), m = document.createElement(video ? "video" : "img"); let fet = 0;
    const fi = v => { if (fet++) return; URL.revokeObjectURL(u); ok(v) };
    if (video) { m.muted = true; m.preload = "metadata"; m.onloadedmetadata = () => fi(true) } else m.onload = () => fi(true);
    m.onerror = () => fi(false); m.src = u; setTimeout(() => fi(false), 15000);
  });
  async function processa(ls) {
    if (PROC) return; const pd = ls.filter(r => r.pend && r.pend.id); if (!pd.length) return; PROC = true;
    try {
      for (const r of pd) {
        const p = r.pend, video = /^video\//.test(p.tipo);
        try {
          const rs = await fetch(MED.url(p.id)); if (!rs.ok) continue;
          const f = new File([await rs.blob()], p.nom || (video ? "video.mp4" : "foto.jpg"), { type: p.tipo });
          if (!await pot(f, video)) continue; // aquest navegador no el sap llegir (p. ex. HEIC a Chrome): ja ho farà l'iPhone
          const o = await MED.puja(f, { tipus: "ref", proj: (r.proyectos || [])[0] || "" }); if (!o) continue;
          const nr = (await H.col("ref")).find(x => x.id === r.id); if (!nr || !nr.pend) continue;
          const { data: _d, ...res } = o; Object.assign(nr, res); delete nr.pend; await H.put(nr, 1);
          H.api("DELETE", "archivo/" + p.id).catch(() => { });
        } catch (e) { }
      }
    } finally { PROC = false }
  }

  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pintar() });
  window.addEventListener("hub-sec", e => { if (e.detail === "referencies") { if (H.pj()) fp = ""; pintar() } });
})();
