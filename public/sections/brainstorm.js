// Brainstorm (secció pròpia del menú des del 10 des. 2026): idees de videoclips, pel·lis, escenes… com Notes de l'iPhone.
// El text (`texto`) és el camp «nota» de nota.js: línies, llistes de verificació («☐/☑») i amb punts («•»); els enllaços escrits surten a sota.
// Entrades automàtiques: drecera «Al Brainstorm» (?b=enllaç; nota amb `enlaces`, `thumb`, `plat`) i àlbum compartit d'iCloud
// (ajust:album; cada element nou = `idea:alb-<guid>` amb `album` {guid, video}; el vídeo es veu des d'iCloud, no ocupa espai al hub).
(() => {
  const E = H.E;
  const ETQ = ["Videoclip", "Llarg", "Curt", "Escena", "Personatge", "Imatge", "Publicitat", "Altres"];
  const COL = { Videoclip: "#af52de", Llarg: "#ff3b30", Curt: "#ff9500", Escena: "#34c759", Personatge: "#5ac8fa", Imatge: "#ffcc00", Publicitat: "#007aff" };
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
    if (d.thumb) { const u = String(d.enlaces || "").split("\n")[0].trim(); return `<div class="bsmed"><a href="${E(H.url(u))}" target="_blank" rel="noopener"><img src="${E(d.thumb)}" alt="" loading="lazy"></a>${d.plat ? `<small>${E(d.plat)} · toca per obrir-ho</small>` : ""}</div>` }
    return "";
  }
  const C = H.coleccion({
    sec: "brainstorm", tipo: "idea", nuevo: "Nota",
    tabs: { f: "etiqueta", op: ETQ },
    defecto: () => ({ fecha: H.today() }),
    cap,
    campos: [
      { f: "titulo", tipo: "titulo", ph: "Títol" },
      { f: "texto", tipo: "nota", ph: "Escriu la idea…" },
      { f: "etiqueta", l: "Què és", tipo: "pills", op: ETQ },
      { f: "proyecto", l: "Projecte", tipo: "proyecto" },
      { f: "archivos", l: "Gravacions, fotos i àudios", tipo: "archivos" },
      { f: "enlaces", l: "Enllaços", tipo: "links" }
    ],
    orden: (a, b) => (b.fecha || "").localeCompare(a.fecha || ""),
    fila: d => { const r = NOTA.resum(d.texto), t = d.titulo || r.primera || "Nota";
      return { t, s: [d.album ? (d.album.video ? "🎬 Àlbum" : "🖼 Àlbum") : d.drive ? (d.drive.video ? "🎬 Drive" : "🖼 Drive") : d.plat || "", d.etiqueta, d.titulo ? r.primera.slice(0, 80) : "", r.total ? `☑ ${r.fet}/${r.total}` : "", (d.archivos || []).length ? "📎 " + d.archivos.length : ""].filter(Boolean).join(" · "), c: COL[d.etiqueta] || "#ffcc00" } }
  });

  // ---- àlbum compartit de l'iPhone ----
  const el = document.getElementById("s-brainstorm");
  const st = document.createElement("style");
  st.textContent = `.bsmed{margin:10px 0 4px}.bsmed video,.bsmed img{display:block;max-width:100%;max-height:70vh;border-radius:12px;background:#000}.bsmed small{display:block;margin-top:4px;color:var(--mut)}`;
  document.head.appendChild(st);
  const cfgDoc = async () => { try { return (await H.api("GET", "doc/" + encodeURIComponent("ajust:album"))).data || {} } catch (e) { return {} } };
  let sync0 = 0;
  async function sincronitza(forca) {
    if (!forca && Date.now() - sync0 < 3 * 60e3) return; sync0 = Date.now();
    const c = await cfgDoc(); if (!c.url) return null;
    try { const r = await H.api("POST", "album/sync", {}); if (r.nous) { await H.col("idea", true); H.refresca(); H.toast(r.nous === 1 ? "1 cosa nova de l'àlbum" : r.nous + " coses noves de l'àlbum") } return r }
    catch (e) { if (forca) H.toast((e && e.error) || "No s'ha pogut llegir l'àlbum"); return e }
  }
  const bar = el.querySelector(".bar"), nb = bar && bar.querySelector('[data-k="nuevo"]');
  if (nb) nb.insertAdjacentHTML("beforebegin", `<button class="b2" data-bs="album">Des de l'iPhone</button>`);
  el.addEventListener("click", e => { if (e.target.closest('[data-bs="album"]')) fitxa() });
  // en entrar a Brainstorm (i, mentre hi ets, cada 3 minuts)
  new MutationObserver(() => { if (!el.hidden) sincronitza() }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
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
      <p class="em" style="margin-top:0">Per si vols enviar-ho directe al hub (màxim 25 MB) o enllaços. Les dues surten al menú Compartir.</p>
      <h3>Gravacions i fotos → «Gravació al hub»</h3>
      <ol class="pasos">
        <li>Atajos → <b>+</b> → nom <b>Gravació al hub</b>. A la ⓘ de baix, activa <b>«Mostrar en hoja de compartir»</b> i deixa només <b>Imágenes</b> i <b>Contenido multimedia</b>.</li>
        <li>Acció <b>«Codificar contenido multimedia»</b> amb l'entrada de l'atajo; obre-la i tria <b>720p</b> (així gairebé tot cap en els 25 MB).</li>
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
