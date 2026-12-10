// Pestanya «Web» de cada projecte (2 des. 2026): la fitxa del projecte per a pabloanarte.com.
// Dades: p.web {titulo, artista (videoclip: artista; publicitat: marca o client), tipo, rol, nota (ficció), video (Vimeo, YouTube o Drive),
//  poster (ruta a la web, p. ex. img/…jpg), texto, publicat (ISO de l'última publicació), fest ("es"/"en": afegir les seleccions i
//  premis de Festivals al final del text en publicar; només ficció), festPub (la llista que hi havia en l'última publicació)}.
// Secció de la web segons el tipus del projecte: Llarg/Curt → «ficcion», Videoclip → «videoclips», Publicitat → «publicidad»
// (la web encara no la mostra: es desa a contenido.json perquè hi sigui quan es vulgui ensenyar). Cada entrada publicada des d'aquí
// porta `hub` = id del projecte, així en tornar a publicar s'actualitza al mateix lloc (i, si canvia el tipus, canvia de secció).
// Les entrades que ja hi eren abans es reconeixen pel títol (H.titols).
window.FWEB = (() => {
  const E = H.E, WEBU = "https://pabloanarte.com";
  const SEC = { "Llarg": "ficcion", "Curt": "ficcion", "Videoclip": "videoclips", "Publicitat": "publicidad" };
  const NOMS = { ficcion: "Ficció", videoclips: "Videoclips", publicidad: "Publicitat" };
  const secDe = p => SEC[p.categoria] || (window.BRIEF && BRIEF.es(p) ? "videoclips" : "ficcion");
  const doc = async pid => (await H.col("proyecto")).find(x => x.id === pid);
  const net = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  // valors per defecte a partir del projecte
  const def = p => { const r = H.rols(p).map(x => ({ "Direcció": "dirección", "Guió": "guion", "Ajudant de direcció": "ayudante de dirección", "Script": "script" }[x])).filter(Boolean);
    return { titulo: p.titulo || "", tipo: p.categoria === "Llarg" ? "largometraje" : "cortometraje", rol: r.sort((a, b) => (a === "guion" ? -1 : 0) - (b === "guion" ? -1 : 0)).join(", ") || "dirección", nota: p.estado === "Distribució" ? "actualmente en distribución" : "", artista: p.categoria === "Videoclip" ? p.artista || "" : "", video: (p.pk || {}).trailer || "", poster: "", texto: ((p.pk || {}).sin || {}).es || p.logline || "" } };
  const w = p => ({ ...def(p), ...(p.web || {}) });
  const trobaA = (W, p) => { const ts = H.titols(p).map(net); for (const s of ["ficcion", "videoclips", "publicidad"]) { const l = W[s] || [], i = l.findIndex(x => x.hub === p.id); if (i >= 0) return { s, i } } for (const s of ["ficcion", "videoclips", "publicidad"]) { const l = W[s] || [], i = l.findIndex(x => !x.hub && ts.includes(net(x.titulo))); if (i >= 0) return { s, i } } return null };
  let WC = null; // la web, carregada un cop per veure si el projecte ja hi és

  // festivals i premis que van al text de la web (si p.web.fest = "es" | "en"); `festPub` = els que hi havia en l'última publicació
  const festText = async (p, d) => { if (!d.fest || !window.LLOR) return ""; const l = LLOR.linies(await LLOR.de(p.id), d.fest); return l.length ? l.join("\n") : "" };
  async function pinta(el, p, v, viu) {
    const s = secDe(p), d = w(p), pub = s === "publicidad", fl = window.LLOR && s === "ficcion" ? await LLOR.de(p.id) : [], ft = await festText(p, d); if (!viu()) return;
    let ja = null; if (WC) ja = trobaA(WC.data, p);
    const f = (k, l, ph = "", ta) => `<label>${l}</label>${ta ? `<textarea data-fw="${k}" rows="5" placeholder="${E(ph)}">${E(d[k] || "")}</textarea>` : `<input data-fw="${k}" value="${E(d[k] || "")}" placeholder="${E(ph)}">`}`;
    el.innerHTML = `<div class="fwd dash">
      <div class="card" style="grid-column:1/-1"><h3>pabloanarte.com · ${NOMS[s]}</h3>
        <p class="em" style="margin-top:0">${pub ? "La web encara no té apartat de publicitat: es desa a la llista de publicitat de la web perquè ja hi sigui quan la vulguis ensenyar." : `Surt a l'apartat «${NOMS[s]}» de la web. Es fa servir el que hi ha a sota.`}</p>
        <p id="fwest" style="margin:0 0 12px">${!WC ? `<span class="em">Mirant si ja és a la web…</span>` : ja ? `<span class="artok"><i class="dot" style="background:#30b27a"></i>${ja.s === "publicidad" ? "Desat a la llista de publicitat" : "Surt a la web"}${ja.s !== s ? ` (a «${NOMS[ja.s]}»: en publicar es mourà a «${NOMS[s]}»)` : ""}</span>${d.publicat ? ` <span class="em">· última publicació ${E(H.fecha(d.publicat.slice(0, 10)))}</span>` : ""}` : `<span class="em">Encara no és a la web.</span>`}</p>
        <div class="ls"><button class="b" data-fwk="pub">${ja ? "Actualitzar a la web" : pub ? "Desar a la web (publicitat)" : "Publicar a la web"}</button>${ja ? `<button class="del" data-fwk="treu">Treure de la web</button>` : ""}<span style="flex:1"></span>${pub ? "" : `<a class="ln" href="${WEBU}/#${s === "videoclips" ? "videoclips" : "fiction"}" target="_blank" rel="noopener">Veure la web ↗</a>`}</div></div>
      <div class="card"><h3>Què hi surt</h3>
        ${f("titulo", "Títol")}
        ${s === "ficcion" ? f("tipo", "Tipus, tal com surt a la web", "cortometraje") + f("rol", "Rol, tal com surt a la web", "guion, dirección") + f("nota", "Nota", "actualmente en distribución") : f("artista", pub ? "Marca o client" : "Artista")}
        ${f("video", "Vídeo: enllaç de Vimeo, YouTube o Google Drive", "https://vimeo.com/…")}
        ${f("texto", "Text", s === "ficcion" ? "Sinopsi o unes línies sobre el projecte" : "Unes línies sobre el projecte", 1)}
      </div>
      <div class="card"><h3>Pòster o portada</h3>
        <div class="fwpos">${d.poster ? `<img src="${WEBU}/${E(d.poster)}" alt="">` : `<span>Sense imatge</span>`}</div>
        <div class="ls" style="margin-top:10px"><label class="b2" style="cursor:pointer">Pujar una imatge<input type="file" accept="image/*" data-fwup="1" hidden></label>${p.poster && p.poster[0] ? `<button class="b2" data-fwk="poshub">Fer servir el pòster del projecte</button>` : ""}${d.poster ? `<button class="x" data-fwk="postreu" title="Treure">×</button>` : ""}</div>
        <small class="em">Imatge si no hi ha vídeo, o portada del vídeo. Es puja a la web en triar-la; surt al projecte quan prems «Publicar» o «Actualitzar».</small></div>
      ${s === "ficcion" ? `<div class="card"><h3>Festivals i premis</h3>
        ${fl.length ? `<pre class="pkfm">${E(LLOR.linies(fl, d.fest || "es").join("\n"))}</pre>` : `<p class="em" style="margin-top:0">Quan aquest projecte tingui seleccions o premis a Festivals, sortiran aquí sols.</p>`}
        <label>Afegir-los a la web, al final del text</label><div class="seg" style="flex-wrap:wrap;gap:6px;margin:0">${[["", "No"], ["es", "En castellà"], ["en", "En anglès"]].map(([k, l]) => `<button class="t ${(d.fest || "") === k ? "on" : ""}" data-fwk="fest" data-v="${k}">${l}</button>`).join("")}</div>
        ${d.publicat && (d.festPub || "") !== ft ? `<p class="em" style="margin:10px 0 0"><b style="color:var(--ink)">Hi ha canvis de festivals que encara no són a la web.</b> Prem «Actualitzar a la web».</p>` : ""}</div>` : ""}
    </div>`;
    el.querySelectorAll(".fwd textarea").forEach(t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px" });
    if (!WC) { try { WC = await H.api("GET", "web"); if (viu()) pinta(el, await doc(p.id), v, viu) } catch (e) { const x = el.querySelector("#fwest"); if (x && viu()) x.innerHTML = `<span class="em">${e && e.error === "sin-token" ? "Falta connectar el hub amb GitHub (GITHUB_TOKEN)." : "No he pogut llegir la web ara mateix."}</span>` } }
  }

  async function puja(f) { // un arxiu a la web (carpeta img)
    if (f.size > 25 * 1024 * 1024) { H.toast("L'arxiu passa de 25 MB"); return "" }
    H.toast("Pujant…");
    const r = await fetch(`/api/web/subir?carpeta=img&nombre=${encodeURIComponent(f.name || "poster.jpg")}`, { method: "POST", body: f });
    const d = await r.json().catch(() => ({})); if (!r.ok) { H.toast(d.error || "No s'ha pogut pujar"); return "" } return d.ruta;
  }
  // publica (o treu) l'entrada del projecte a contenido.json; si algú l'ha canviat mentrestant, ho torna a provar un cop
  async function publica(p, treu) {
    const s = secDe(p), d = w(p);
    for (let k = 0; k < 2; k++) {
      const W = (await H.api("GET", "web")), data = W.data, ja = trobaA(data, p);
      let pos = null; if (ja) { if (ja.s === s) pos = ja.i; data[ja.s].splice(ja.i, 1) }
      if (!treu) {
        const e = s === "ficcion" ? { titulo: d.titulo, tipo: d.tipo, rol: d.rol, video: d.video, poster: d.poster, nota: d.nota } : { titulo: d.titulo, artista: d.artista, video: d.video, poster: d.poster };
        const ft = s === "ficcion" ? await festText(p, d) : "", tx = [(d.texto || "").trim(), ft].filter(Boolean).join("\n\n");
        if (tx) e.texto = tx;
        e.hub = p.id;
        const l = data[s] = data[s] || []; pos == null ? l.unshift(e) : l.splice(pos, 0, e);
      }
      try { const r = await H.api("PUT", "web", { data, sha: W.sha }); WC = { data, sha: r.sha }; return true } catch (e) { if (!(e && e.error === "conflicto")) throw e }
    }
    throw { error: "conflicto" };
  }

  function connecta(el, pid, repinta) {
    const dins = t => t.closest && t.closest(".fwd");
    el.addEventListener("input", async e => { const t = e.target; if (!dins(t) || !t.dataset.fw) return; const p = await doc(pid()); if (!p) return; p.web = { ...w(p), ...(p.web || {}), [t.dataset.fw]: t.value }; H.put(p) });
    el.addEventListener("change", async e => { const t = e.target; if (!dins(t) || !t.dataset.fwup || !t.files[0]) return; const r = await puja(t.files[0]); if (!r) return; const p = await doc(pid()); p.web = { ...w(p), ...(p.web || {}), poster: r }; await H.put(p, 1); H.toast("Pujada. Prem «Actualitzar a la web» perquè surti."); repinta() });
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-fwk]"); if (!b || !dins(b)) return; const k = b.dataset.fwk, p = await doc(pid()); if (!p) return;
      if (k === "fest") { p.web = { ...w(p), ...(p.web || {}), fest: b.dataset.v }; await H.put(p, 1); return repinta() }
      if (k === "postreu") { p.web = { ...w(p), ...(p.web || {}), poster: "" }; await H.put(p, 1); return repinta() }
      if (k === "poshub") { b.disabled = true; try { const bl = await (await fetch("/api/archivo/" + p.poster[0].id)).blob(), r = await puja(new File([bl], p.poster[0].nombre || "poster.jpg", { type: bl.type })); if (r) { p.web = { ...w(p), ...(p.web || {}), poster: r }; await H.put(p, 1); H.toast("Pòster pujat a la web") } } catch (er) { H.toast("No s'ha pogut pujar") } return repinta() }
      if (k === "treu") { if (!await H.confirma("Treure aquest projecte de la web?", { ok: "Treure", perill: 1 })) return; b.disabled = true; try { await publica(p, true); p.web = { ...(p.web || {}), publicat: "" }; await H.put(p, 1); H.toast("Tret de la web. Es veurà en 1–2 minuts.") } catch (er) { H.toast("No s'ha pogut treure") } return repinta() }
      if (k === "pub") {
        const d = w(p); if (!d.titulo.trim()) return H.toast("Falta el títol");
        b.disabled = true; b.textContent = "Publicant…";
        try { await publica(p); p.web = { ...d, ...(p.web || {}), publicat: new Date().toISOString(), festPub: secDe(p) === "ficcion" ? await festText(p, d) : "" }; await H.put(p, 1); H.toast(secDe(p) === "publicidad" ? "Desat a la web (publicitat)" : "Publicat. La web s'actualitza en 1–2 minuts.") }
        catch (er) { H.toast(er && er.error === "sin-token" ? "Falta connectar el hub amb GitHub" : er && er.error === "conflicto" ? "La web ha canviat des d'un altre lloc. Torna-ho a provar." : "No s'ha pogut publicar") }
        return repinta();
      }
    });
  }
  return { pinta, connecta, secDe };
})();
