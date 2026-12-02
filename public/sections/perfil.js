// El meu perfil: dades, xarxes, biofilmografia (es/en/ca), formació, foto i CV (doc ajust:perfil, perfil.js).
// Es desa mentre s'escriu. La biofilmografia surt al Presskit dels projectes on ets director.
(() => {
  const el = document.getElementById("s-perfil"), E = H.E;
  const LL = [["es", "Castellà"], ["en", "Anglès"], ["ca", "Català"]];
  let lang = "es";
  const inp = (d, k, l, ph = "", t = "text") => `<div style="flex:1;min-width:200px"><label>${l}</label><input data-pf="${k}" type="${t}" value="${E(d[k] || "")}" placeholder="${ph ? "p. ex. " + E(ph) : ""}"></div>`;
  const arx = (d, k, l, acc, ajuda) => { const a = (d[k] || [])[0];
    return `<div class="pfarx"><div style="flex:1;min-width:0"><b>${l}</b><small class="em" style="display:block">${a ? `<a href="/api/archivo/${E(a.id)}" target="_blank" style="color:inherit">${E(a.nombre || "Arxiu")}</a>` : E(ajuda)}</small></div>
      <label class="b2" style="cursor:pointer">${a ? "Canviar" : "Pujar"}<input type="file" accept="${acc}" data-pfa="${k}" hidden></label>${a ? `<button class="x" data-pfx="${k}" title="Treure">×</button>` : ""}</div>` };
  async function pintar() {
    const d = await PERFIL.get(), b = d.bio || {}, foto = (d.foto || [])[0];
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
      <div class="card"><h3>Formació</h3><textarea data-pf="formacio" rows="5" placeholder="ESCAC — Grau en Cinematografia, màster en Direcció…">${E(d.formacio || "")}</textarea></div>
      <div class="card"><h3>CV</h3>${arx(d, "cv", "Currículum", ".pdf,application/pdf,.doc,.docx", "Puja el teu CV en PDF")}</div>
    </div>`;
    el.querySelectorAll("textarea").forEach(creix);
  }
  const creix = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px" };
  el.addEventListener("input", async e => {
    const t = e.target; if (t.tagName === "TEXTAREA") creix(t);
    if (!t.dataset.pf && !t.dataset.pfb) return;
    const d = await PERFIL.get();
    if (t.dataset.pf) d[t.dataset.pf] = t.value; else d.bio = { ...(d.bio || {}), [t.dataset.pfb]: t.value };
    H.put(d);
  });
  el.addEventListener("click", async e => {
    const l = e.target.closest("[data-pfl]"); if (l) { lang = l.dataset.pfl; return pintar() }
    const x = e.target.closest("[data-pfx]"); if (x) { if (!await H.confirma("Treure aquest arxiu?", { ok: "Treure" })) return; const d = await PERFIL.get(); (d[x.dataset.pfx] || []).forEach(a => H.api("DELETE", "archivo/" + a.id).catch(() => { })); d[x.dataset.pfx] = []; await H.put(d, 1); pintar() }
  });
  el.addEventListener("change", async e => {
    const t = e.target, f = t.files && t.files[0]; if (!t.dataset.pfa || !f) return;
    if (f.size > 25 * 1024 * 1024) return H.toast("Màxim 25 MB");
    H.toast("Pujant…");
    try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f), d = await PERFIL.get(); (d[t.dataset.pfa] || []).forEach(x => H.api("DELETE", "archivo/" + x.id).catch(() => { })); d[t.dataset.pfa] = [a]; await H.put(d, 1); H.toast("Pujat"); pintar() } catch (er) { H.toast("No s'ha pogut pujar") }
  });
  H.onChange(() => { if (!el.hidden && !el.contains(document.activeElement)) pintar() });
  window.addEventListener("hub-sec", e => { if (e.detail === "perfil") pintar() });
  pintar();
})();
