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
      return { t, s: [d.album ? (d.album.video ? "🎬 Àlbum" : "🖼 Àlbum") : d.plat || "", d.etiqueta, d.titulo ? r.primera.slice(0, 80) : "", r.total ? `☑ ${r.fet}/${r.total}` : "", (d.archivos || []).length ? "📎 " + d.archivos.length : ""].filter(Boolean).join(" · "), c: COL[d.etiqueta] || "#ffcc00" } }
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
  if (nb) nb.insertAdjacentHTML("beforebegin", `<button class="b2" data-bs="album">Àlbum de l'iPhone</button>`);
  el.addEventListener("click", e => { if (e.target.closest('[data-bs="album"]')) fitxa() });
  // en entrar a Brainstorm (i, mentre hi ets, cada 3 minuts)
  new MutationObserver(() => { if (!el.hidden) sincronitza() }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
  setInterval(() => { if (!el.hidden && document.visibilityState === "visible") sincronitza() }, 3 * 60e3);
  setTimeout(() => sincronitza(), 4000);

  async function fitxa() {
    const c = await cfgDoc();
    const estat = c.error ? `<p class="em" style="color:#ff3b30">${E(c.error)}</p>` : c.ultim ? `<p class="em">Connectat${c.nom ? " a «" + E(c.nom) + "»" : ""} · revisat ${E(new Date(c.ultim).toLocaleString("ca-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))} · ${(c.vistos || []).length} elements</p>` : "";
    H.sheet(`<h2 style="margin-top:4px">Àlbum de l'iPhone</h2>
      <p class="em" style="margin-top:0">El que afegeixis a aquest àlbum compartit apareix sol al Brainstorm com una nota (en entrar a la secció i cada pocs minuts). Els vídeos es queden a iCloud: el hub no els copia, només els mostra.</p>
      <ol class="pasos">
        <li>Fotos → Àlbums → <b>+</b> → «Nuevo álbum compartido». Nom: <b>Brainstorm</b>. No cal convidar ningú.</li>
        <li>Obre l'àlbum → icona de persones → activa <b>«Sitio web público»</b> → «Compartir enlace» → Copiar.</li>
        <li>Enganxa'l aquí i desa.</li>
        <li>Des d'ara: a una gravació de pantalla, Compartir → «Añadir a álbum compartido» → Brainstorm. Si hi escrius un comentari, serà el títol de la nota.</li>
      </ol>
      <label>Enllaç de l'àlbum</label><input id="bsurl" value="${E(c.url || "")}" placeholder="https://photos.icloud.com/shared/album/…">
      ${estat}
      <div class="sfoot">${c.url ? `<button class="del" data-bs="treu">Desconnectar</button>` : "<span></span>"}<button class="b" data-bs="desa">Desar i revisar ara</button></div>
      <p class="em" style="margin-top:14px">Qualsevol persona amb l'enllaç pot veure l'àlbum. Les notes que esborris al hub no tornen. Aquesta connexió fa servir la mateixa via que la web d'iCloud dels àlbums, que no és oficial: si un dia Apple la canvia, l'àlbum seguirà al mòbil però deixarà d'arribar aquí.</p>`);
    const box = document.getElementById("hshc");
    box.onclick = async e => {
      const b = e.target.closest("[data-bs]"); if (!b) return;
      const d = Object.assign({}, await cfgDoc(), { id: "ajust:album" });
      if (b.dataset.bs === "treu") { if (!await H.confirma("Desconnectar l'àlbum? Les notes que ja han arribat es queden.", { ok: "Desconnectar" })) return; d.url = ""; delete d.error; await H.put(d, 1); return fitxa() }
      if (b.dataset.bs === "desa") {
        const u = document.getElementById("bsurl").value.trim(); if (!/(#|\/album\/)[A-Za-z0-9]{10,}/.test(u)) return H.avisa("Aquest enllaç no sembla d'un àlbum compartit. Ha de ser com https://photos.icloud.com/shared/album/B0… o https://www.icloud.com/sharedalbum/#B0…");
        d.url = u; delete d.error; await H.put(d, 1); b.disabled = true; b.textContent = "Revisant…";
        const r = await sincronitza(true); if (r && r.nous === 0) H.toast("Connectat. Encara no hi ha res de nou"); fitxa();
      }
    };
  }
})();
