// El meu perfil: dades, xarxes, biofilmografia (es/en/ca), formació, foto i CV (doc ajust:perfil, perfil.js).
// Es desa mentre s'escriu. La biofilmografia surt al Presskit dels projectes on ets director.
// Filmografia (10 des. 2026, LLOR a llorers.js): es fa sola; aquí es pot treure un projecte o canviar-ne el nom del tipus (d.filmo).
(() => {
  const el = document.getElementById("s-perfil"), E = H.E;
  const LL = [["es", "Castellà"], ["en", "Anglès"], ["ca", "Català"]];
  let lang = "es", flang = "es";
  const inp = (d, k, l, ph = "", t = "text") => `<div style="flex:1;min-width:200px"><label>${l}</label><input data-pf="${k}" type="${t}" value="${E(d[k] || "")}" placeholder="${ph ? "p. ex. " + E(ph) : ""}"></div>`;
  const arx = (d, k, l, acc, ajuda) => { const a = (d[k] || [])[0];
    return `<div class="pfarx"><div style="flex:1;min-width:0"><b>${l}</b><small class="em" style="display:block">${a ? `<a href="/api/archivo/${E(a.id)}" target="_blank" style="color:inherit">${E(a.nombre || "Arxiu")}</a>` : E(ajuda)}</small></div>
      <label class="b2" style="cursor:pointer">${a ? "Canviar" : "Pujar"}<input type="file" accept="${acc}" data-pfa="${k}" hidden></label>${a ? `<button class="x" data-pfx="${k}" title="Treure">×</button>` : ""}</div>` };
  async function pintar() {
    const [d, fl] = await Promise.all([PERFIL.get(), LLOR.projectes()]), b = d.bio || {}, foto = (d.foto || [])[0], cfg = d.filmo || {};
    el.innerHTML = `<div class="dash pfd">
      <div class="card"><h3>Dades</h3>
        <div class="pfcap">${foto ? `<img src="/api/archivo/${E(foto.id)}" alt="">` : `<span>PA</span>`}<div style="flex:1;min-width:0">${arx(d, "foto", "Foto", "image/*", "Una foto teva per als presskits i dossiers")}</div></div>
        <div class="ls" style="gap:12px">${inp(d, "nom", "Nom (com surt als crèdits)")}${inp(d, "nomComplet", "Nom complet")}</div>
        <div class="ls" style="gap:12px">${inp(d, "naixement", "Naixement (lloc i any)")}${inp(d, "ciutat", "On vius")}</div>
        <div class="ls" style="gap:12px">${inp(d, "email", "Correu", "", "email")}${inp(d, "tel", "Telèfon", "", "tel")}</div>
      </div>
      <div class="card"><h3>Xarxes i enllaços</h3>
        <div class="ls" style="gap:12px">${inp(d, "web", "Web")}${inp(d, "ig", "Instagram", "@…")}</div>
        <div class="ls" style="gap:12px">${inp(d, "vimeo", "Vimeo", "https://vimeo.com/…")}${inp(d, "imdb", "IMDb", "https://www.imdb.com/name/…")}</div>
        <div class="ls" style="gap:12px">${inp(d, "letterboxd", "Letterboxd")}${inp(d, "linkedin", "LinkedIn")}</div>
        <label>Altres (un per línia)</label><textarea data-pf="altres" rows="2">${E(d.altres || "")}</textarea>
      </div>
      <div class="card" style="grid-column:1/-1"><h3>Biofilmografia</h3>
        <p class="em" style="margin-top:0">Surt al Presskit de tots els projectes on ets director. Si la canvies aquí, canvia a tots; si la canvies dins d'un projecte, només canvia en aquell.</p>
        <div class="seg" style="margin:0 0 10px">${LL.map(([k, l]) => `<button class="t ${lang === k ? "on" : ""}" data-pfl="${k}">${l}</button>`).join("")}</div>
        <textarea data-pfb="${lang}" rows="9" placeholder="${lang === "en" ? "Pablo Anarte (Terrassa, 1998) is a film director…" : lang === "ca" ? "Pablo Anarte (Terrassa, 1998) és director de cinema…" : "Pablo Anarte (Terrassa, 1998) es director de cine…"}">${E(b[lang] || "")}</textarea>
      </div>
      <div class="card" style="grid-column:1/-1"><h3>Filmografia</h3>
        <p class="em" style="margin-top:0">Es fa sola amb els teus llargs i curts (a partir de Desenvolupament) i els videoclips acabats on fas direcció o guió, amb les seleccions i premis de Festivals. Surt al Presskit, darrere la biofilmografia. Desmarca el que no hi vulguis, o canvia com s'anomena en cada idioma (p. ex. «largometraje no calificado»).</p>
        <div class="seg" style="margin:0 0 10px">${LL.map(([k, l]) => `<button class="t ${flang === k ? "on" : ""}" data-pffl="${k}">${l}</button>`).join("")}</div>
        ${fl.length ? fl.map(x => { const c = cfg[x.p.id] || {}; return `<div class="pffr${c.off ? " off" : ""}"><input type="checkbox" data-pff="${E(x.p.id)}" ${c.off ? "" : "checked"} title="Posar-lo a la filmografia"><div class="g"><b>${E(x.p.titulo || "Sense títol")}</b><small class="em">${E(LLOR.linia(x, flang, cfg).replace(/^.*? — /, ""))}</small></div><input data-pffn="${E(x.p.id)}" title="Com s'anomena a la filmografia en aquest idioma (si ho deixes buit, el tipus de projecte)" value="${E((c.nl || {})[flang] ?? c.nota ?? "")}" placeholder="${E(LLOR.tr(LLOR.T.cat[x.p.categoria], flang))}"></div>` }).join("") : `<p class="em">Encara no hi ha cap projecte teu per posar-hi.</p>`}
        ${fl.length ? `<div class="ls" style="margin-top:10px"><button class="b2" data-pfk="copiafilmo">Copiar la filmografia</button></div>` : ""}
      </div>
      <div class="card"><h3>Formació</h3><textarea data-pf="formacio" rows="5" placeholder="ESCAC — Grau en Cinematografia, màster en Direcció…">${E(d.formacio || "")}</textarea></div>
      <div class="card"><h3>CV</h3>${arx(d, "cv", "Currículum", ".pdf,application/pdf,.doc,.docx", "Puja el teu CV en PDF")}</div>
    </div>`;
    el.querySelectorAll("textarea").forEach(creix);
  }
  const creix = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px" };
  el.addEventListener("input", async e => {
    const t = e.target; if (t.tagName === "TEXTAREA") creix(t);
    if (t.dataset.pffn) { const d = await PERFIL.get(), f = d.filmo = { ...(d.filmo || {}) }; const o = f[t.dataset.pffn] = { ...(f[t.dataset.pffn] || {}) }; if (o.nota != null && !o.nl) o.nl = { es: o.nota, en: o.nota, ca: o.nota }; delete o.nota; o.nl = { ...(o.nl || {}), [flang]: t.value }; H.put(d); const s = t.closest(".pffr").querySelector("small"), x = (await LLOR.projectes()).find(y => y.p.id === t.dataset.pffn); if (s && x) s.textContent = LLOR.linia(x, flang, f).replace(/^.*? — /, ""); return }
    if (!t.dataset.pf && !t.dataset.pfb) return;
    const d = await PERFIL.get();
    if (t.dataset.pf) d[t.dataset.pf] = t.value; else d.bio = { ...(d.bio || {}), [t.dataset.pfb]: t.value };
    H.put(d);
  });
  el.addEventListener("click", async e => {
    const l = e.target.closest("[data-pfl]"); if (l) { lang = l.dataset.pfl; return pintar() }
    const fl = e.target.closest("[data-pffl]"); if (fl) { flang = fl.dataset.pffl; return pintar() }
    const ff = e.target.closest("[data-pff]"); if (ff) { const d = await PERFIL.get(), f = d.filmo = { ...(d.filmo || {}) }; f[ff.dataset.pff] = { ...(f[ff.dataset.pff] || {}), off: !ff.checked }; await H.put(d, 1); return pintar() }
    if (e.target.closest('[data-pfk="copiafilmo"]')) { const t = await LLOR.filmografia(flang); try { await navigator.clipboard.writeText(t); H.toast("Copiada") } catch (er) { await H.pregunta("Copia la filmografia:", t) } return }
    const x = e.target.closest("[data-pfx]"); if (x) { if (!await H.confirma("Treure aquest arxiu?", { ok: "Treure" })) return; const d = await PERFIL.get(); (d[x.dataset.pfx] || []).forEach(a => H.api("DELETE", "archivo/" + a.id).catch(() => { })); d[x.dataset.pfx] = []; await H.put(d, 1); pintar() }
  });
  el.addEventListener("change", async e => {
    const t = e.target, f = t.files && t.files[0]; if (!t.dataset.pfa || !f) return;
    if (f.size > 95 * 1024 * 1024) return H.toast("Màxim 95 MB");
    H.toast("Pujant…");
    try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f), d = await PERFIL.get(); (d[t.dataset.pfa] || []).forEach(x => H.api("DELETE", "archivo/" + x.id).catch(() => { })); d[t.dataset.pfa] = [a]; await H.put(d, 1); H.toast("Pujat"); pintar() } catch (er) { H.toast("No s'ha pogut pujar") }
  });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pintar() });
  window.addEventListener("hub-sec", e => { if (e.detail === "perfil") pintar() });
  pintar();
})();
