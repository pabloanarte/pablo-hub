// Compartir amb l'artista (videoclips): targeta «Amb l'artista» al Resum i pàgina pública /a/<token> (functions/a/[token].js).
// Dades: p.art = {atok, actiu, pw, lang (ca/es/en), inc:{canco, dates, reunions, dossier, refs, notes}, deck (id del dossier), preg (còpia de
// les preguntes del briefing; ja no es fa servir des del 2 des. 2026), vist (ISO de l'últim cop que s'han llegit els missatges)}. Missatges de l'artista: doc artmsg:<id sense «proyecto:»>
// {l:[{id, d, nom, text, ok}]}, només els escriu l'API pública. Mai surten pressupost, fee, valoració, passos ni l'equip; de les notes (p.notes), només les marcades amb `art`.
window.ART = (() => {
  const E = H.E;
  const INC = [["canco", "Cançó", "per escoltar-la des de la pàgina"], ["dates", "Dates clau", "assajos, proves, rodatge, entrega i estrena del calendari, amb el detall que hi hagis escrit (no recces, muntatge ni la resta)"], ["reunions", "Reunions del projecte", "data i hora, sense títol ni apunts; desmarca-ho si n'hi ha d'internes"], ["dossier", "Dossier", ""], ["refs", "Referències", "imatges i enllaços, sense les notes"], ["notes", "Notes", "només les que marquis a sota (o a la pestanya Notes amb «La veu l'artista»)"]];
  const LANG = [["ca", "Català"], ["es", "Castellà"], ["en", "Anglès"]];
  const tok = () => [...crypto.getRandomValues(new Uint8Array(20))].map(x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
  const url = a => location.origin + "/a/" + a.atok + (a.lang && a.lang !== "ca" ? "?l=" + a.lang : "");
  const msgsDe = async pid => { const d = (await H.col("artmsg", true).catch(() => [])).find(x => x.id === "artmsg:" + pid.replace(/^proyecto:/, "")); return d && Array.isArray(d.l) ? d.l : [] };
  // nous = posteriors a l'últim cop llegits. MOST: en marcar-los llegits al Resum, durant 2 minuts encara es veuen com a nous (que el repintat no els faci desaparèixer)
  const MOST = {}, vistDe = p => { const m = p && MOST[p.id]; return m && Date.now() - m.t < 120000 ? m.v : p && p.art && p.art.vist };
  const nous = (p, l) => { const v = vistDe(p); return l.filter(m => !v || m.d > v) };
  const quan = d => { const x = new Date(d); return x.toLocaleDateString("ca-ES", { day: "numeric", month: "short" }) + " · " + x.toLocaleTimeString("ca-ES", { hour: "2-digit", minute: "2-digit" }) };
  const fila = m => `<div class="r"><i class="dot" style="background:${m.ok ? "#30b27a" : "#0a84ff"}"></i><div class="g"><b>${E(m.nom || "Artista")}${m.ok ? " · Tot bé ✓" : ""}</b><small>${E(quan(m.d))}</small>${m.text ? `<p class="artm">${E(m.text)}</p>` : ""}</div></div>`;

  // targeta del Resum (es pinta buida i s'omple amb els missatges: ajusta)
  const card = p => `<div class="card" id="artc" data-pid="${E(p.id)}"><h3>Amb l'artista</h3><div class="artc">${cos(p, [])}</div></div>`;
  function cos(p, l) {
    const a = p.art, n = nous(p, l);
    if (!a || !a.atok) return `<p class="em" style="margin:0 0 12px">Una pàgina per a l'artista amb la cançó, les dates clau, el dossier, les referències i les notes que triïs. Res del pressupost.</p><button class="b" data-art="obre">Compartir amb l'artista</button>`;
    return `<p style="margin:0 0 10px">${a.actiu ? `<span class="artok"><i class="dot" style="background:#30b27a"></i>Compartit</span>${a.pw ? " · amb contrasenya" : ""}` : `<span class="em">Enllaç desactivat</span>`}</p>
      ${n.length ? `<h2>${n.length === 1 ? "1 missatge nou" : n.length + " missatges nous"}</h2>${n.slice(-3).reverse().map(fila).join("")}${n.length > 3 ? `<p class="em" style="margin:6px 0 0">+${n.length - 3} més a «Enllaç i què veu»</p>` : ""}` : l.length ? `<p class="em" style="margin:0 0 10px">${l.length === 1 ? "1 missatge" : l.length + " missatges"}, cap de nou.</p>` : ""}
      <div class="ls" style="margin-top:10px"><button class="b2" data-art="obre">${a.actiu ? "Enllaç i què veu" : "Configurar"}</button>${a.actiu ? `<button class="b2" data-art="copia">Copiar l'enllaç</button>` : ""}</div>`;
  }
  async function ajusta(el, p) {
    const c = el.querySelector("#artc"); if (!c || !p.art || !p.art.atok) return;
    const l = await msgsDe(p.id); if (!document.body.contains(c)) return; c.querySelector(".artc").innerHTML = cos(p, l);
    // vistos aquí, compten com a llegits (la propera vegada ja no surten com a nous, ni a Avui)
    const n = l.filter(m => !p.art.vist || m.d > p.art.vist); if (n.length) { MOST[p.id] = { v: p.art.vist || "", t: Date.now() }; const q = (await H.col("proyecto")).find(x => x.id === p.id); if (q && q.art) { q.art.vist = l.at(-1).d; await H.put(q, 1) } }
  }

  // full de configuració
  async function obre(pid) {
    const ps = await H.col("proyecto"), p0 = ps.find(x => x.id === pid); if (!p0) return;
    const nou = !p0.art || !p0.art.atok;
    if (window.NOTES) await NOTES.migra(p0);
    const a = JSON.parse(JSON.stringify({ atok: tok(), actiu: true, pw: "", lang: "ca", ...(p0.art || {}) })); // còpia: res es desa fins a «Fet»
    a.inc = { canco: 1, dates: 1, reunions: 1, dossier: 1, refs: 1, notes: 1, ...(a.inc || {}) }; delete a.inc.brief; const deck0 = a.deck || "";
    const nts = (p0.notes || []).filter(n => String(n.text || "").trim()), nsel = new Set(nts.filter(n => n.art).map(n => n.id)); nsel.vistes = new Set(nts.map(n => n.id)); // notes que veu l'artista (es desen en «Fet»)
    const dks = (await H.col("deck")).filter(d => d.proyecto === pid).sort((x, y) => (y.mod || 0) - (x.mod || 0));
    if (!a.deck && dks[0]) a.deck = dks[0].id;
    const l = await msgsDe(pid);
    const pinta = () => {
      H.sheet(`<h2 style="margin-top:0">Amb l'artista</h2>
        <label class="ck"><input type="checkbox" data-af="actiu" ${a.actiu ? "checked" : ""}> Enllaç actiu</label>
        <div class="row" style="margin-top:8px"><input readonly value="${E(url(a))}" onclick="this.select()"><button class="b2" data-art="copia">Copiar</button><a class="b2" href="${E(url(a))}" target="_blank" rel="noopener" style="text-decoration:none">Obrir</a></div>
        <label>Idioma de la pàgina</label><div class="seg">${LANG.map(([k, t]) => `<button class="t ${a.lang === k ? "on" : ""}" data-al="${k}">${t}</button>`).join("")}</div>
        <label>Contrasenya (opcional)</label><input data-af="pw" value="${E(a.pw || "")}" placeholder="Sense contrasenya" autocomplete="off">
        <label>Què veu</label>
        ${INC.map(([k, t, d]) => `<label class="ck"><input type="checkbox" data-ai="${k}" ${a.inc[k] ? "checked" : ""}> <span><b>${t}</b>${k === "dossier" ? (dks.length ? `</span></label><div style="margin:6px 0 0 28px"><select data-af="deck">${dks.map(d => `<option value="${E(d.id)}" ${a.deck === d.id ? "selected" : ""}>${E(d.titulo || "Dossier")}</option>`).join("")}</select><small class="em" id="artdpw" style="display:block;margin-top:4px"></small></div>` : ` <small class="em">encara no hi ha cap dossier</small></span></label>`) : `${d ? ` <small class="em">${E(d)}</small>` : ""}</span></label>${k === "notes" ? `<div style="margin:2px 0 6px 28px">${nts.length ? nts.map(n => `<label class="ck"><input type="checkbox" data-an="${E(n.id)}" ${nsel.has(n.id) ? "checked" : ""}> <span>${E(n.titol || (n.reunio ? "Reunió" : "Nota"))}${n.data ? ` <small class="em">${E(H.fecha(n.data))}</small>` : ""}</span></label>`).join("") : `<small class="em">Encara no hi ha notes al projecte.</small>`}</div>` : ""}`}`).join("")}
        ${l.length ? `<label>Missatges</label>${l.slice().reverse().map(fila).join("")}` : ""}
        <div class="sfoot">${nou ? `<span></span>` : `<button class="del" data-art="treu">Deixar de compartir</button>`}<button class="b" data-art="desa">${nou ? "Compartir" : "Fet"}</button></div>`);
      const box = document.getElementById("hshc");
      // avís si el dossier triat ja estava compartit amb una altra contrasenya
      const avis = () => { const s = box.querySelector("#artdpw"); if (!s) return; const d = dks.find(x => x.id === a.deck), c = d && d.compartir; s.textContent = c && c.actiu && !c.deArt && (c.pw || "") !== (a.pw || "") ? " · aquest dossier ja és compartit amb una altra contrasenya: l'artista l'haurà d'escriure" : "" };
      box.oninput = box.onchange = e => { const t = e.target; if (t.dataset.af) a[t.dataset.af] = t.type === "checkbox" ? t.checked : t.value; if (t.dataset.ai) a.inc[t.dataset.ai] = t.checked ? 1 : 0; if (t.dataset.an) { t.checked ? nsel.add(t.dataset.an) : nsel.delete(t.dataset.an) } if (t.dataset.af === "actiu") box.querySelector("input[readonly]").value = url(a); avis() };
      avis();
      box.onclick = async e => {
        const lg = e.target.closest("[data-al]"); if (lg) { a.lang = lg.dataset.al; box.querySelectorAll("[data-al]").forEach(b => b.classList.toggle("on", b === lg)); box.querySelector("input[readonly]").value = url(a); box.querySelector('a[target="_blank"]').href = url(a); return }
        const b = e.target.closest("[data-art]"); if (!b) return;
        if (b.dataset.art === "copia") { await copia(url(a)); return }
        if (b.dataset.art === "treu") { if (!await H.confirma("Deixar de compartir amb l'artista? L'enllaç deixarà de funcionar.", { ok: "Deixar de compartir", perill: 1 })) return; const p = (await H.col("proyecto")).find(x => x.id === pid); p.art = { ...(p.art || {}), actiu: false }; await tancaDossier(p.art.deck); await H.put(p, 1); H.cerrar(); return HUB.obreProjecte(pid) }
        if (b.dataset.art === "desa") { await desa(pid, a, deck0, nsel); H.cerrar(); if (nou) { await copia(url(a), "Compartit. Enllaç copiat") } HUB.obreProjecte(pid) }
      };
    };
    pinta();
    // en obrir-ho, els missatges queden llegits
    if (l.length && !nou) { const p = (await H.col("proyecto")).find(x => x.id === pid); p.art = { ...p.art, vist: l.at(-1).d }; a.vist = p.art.vist; await H.put(p, 1) }
  }
  async function copia(t, msg) { try { await navigator.clipboard.writeText(t); H.toast(msg || "Enllaç copiat") } catch (e) { await H.pregunta("Copia l'enllaç", t) } }
  // un dossier que s'havia compartit des d'aquí (deArt) es torna a tancar quan ja no es comparteix amb l'artista
  async function tancaDossier(id) { const d = id && (await H.col("deck")).find(x => x.id === id); if (d && d.compartir && d.compartir.deArt && d.compartir.actiu) { d.compartir.actiu = false; await H.put(d, 1) } }
  async function desa(pid, a, deck0, nsel) {
    if (deck0 && (deck0 !== a.deck || !a.inc.dossier || !a.actiu)) await tancaDossier(deck0);
    const p = (await H.col("proyecto")).find(x => x.id === pid); if (!p) return;
    p.art = { ...a, vist: (p.art && p.art.vist) || a.vist || "" };
    if (nsel) (p.notes || []).filter(n => String(n.text || "").trim()).forEach(n => { if (nsel.has(n.id)) n.art = 1; else if (nsel.vistes && nsel.vistes.has(n.id)) delete n.art }); // només les que sortien a la llista
    // el dossier triat es comparteix (amb la mateixa contrasenya) si encara no ho estava
    if (a.actiu && a.inc.dossier && a.deck) {
      const d = (await H.col("deck")).find(x => x.id === a.deck);
      if (d && !(d.compartir && d.compartir.actiu)) { d.compartir = { token: (d.compartir && d.compartir.token) || tok().slice(0, 20), baixar: true, ...(d.compartir || {}), actiu: true, pw: a.pw || "", deArt: 1 }; await H.put(d, 1) }
      else if (d && d.compartir.deArt && d.compartir.pw !== (a.pw || "")) { d.compartir.pw = a.pw || ""; await H.put(d, 1) } // compartit des d'aquí: segueix la contrasenya de l'artista
    }
    await H.put(p, 1);
  }
  function connecta(el) {
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-art]"), c = e.target.closest("#artc"); if (!b || !c || !el.contains(c)) return;
      if (b.dataset.art === "obre") obre(c.dataset.pid);
      if (b.dataset.art === "copia") H.col("proyecto").then(ps => { const p = ps.find(x => x.id === c.dataset.pid); if (p && p.art) copia(url(p.art)) });
    });
  }
  // Avui: missatges nous dels artistes
  async function pendents() {
    const [ps, ms] = await Promise.all([H.col("proyecto"), H.col("artmsg", true).catch(() => [])]);
    return ps.filter(p => p.art && p.art.atok && p.art.actiu && p.categoria === "Videoclip").map(p => { const d = ms.find(x => x.id === "artmsg:" + p.id.replace(/^proyecto:/, "")); return [p, (d && Array.isArray(d.l) ? d.l : []).filter(m => !p.art.vist || m.d > p.art.vist)] }).filter(([, l]) => l.length);
  }
  return { card, ajusta, connecta, obre, pendents, fila };
})();
