// Proyectos. Para añadir un campo: una línea en "campos".
(() => {
  const EST = ["Idea", "Desenvolupament", "Finançament", "Preproducció", "Rodatge", "Postproducció", "Distribució", "Acabat"];
  // llargs: només aquestes fases (4 des. 2026), que es marquen a la targeta
  const EST_LL = ["Desenvolupament", "Preproducció", "Producció", "Distribució", "Acabat"];
  const ORD = ["Idea", "Desenvolupament", "Finançament", "Preproducció", "Rodatge", "Producció", "Postproducció", "Distribució", "Acabat"];
  const CE = { "Producció": "#ff375f", "Idea": "#8e8e93", "Desenvolupament": "#ff9f0a", "Finançament": "#af52de", "Preproducció": "#5ac8fa", "Rodatge": "#ff375f", "Postproducció": "#0a84ff", "Distribució": "#30b27a", "Acabat": "#000" };
  let CX = null; // el que el hub ja sap, per a la barra de progrés de cada projecte (passos.js)
  const col = H.coleccion({
    sec: "proyectos", tipo: "proyecto", nuevo: "Projecte",
    // Pestanyes: els meus projectes (direcció o guió) i a part els que he fet com a equip (ajudant de direcció, script)
    tabs2: { f: "rol", sense: 1, op: ["Direcció i guió", "Com a equip"], fn: (d, v) => v === "Com a equip" ? !H.meu(d) : H.meu(d), nou: v => ({ rol: v === "Com a equip" ? ["Ajudant de direcció"] : ["Direcció"] }) },
    ordenable: 1,
    tabs: { f: "categoria", llista: "proj_cat", op: ["Llarg", "Curt", "Videoclip", "Publicitat"] },
    campos: [
      { f: "titulo", tipo: "titulo" },
      { f: "altres", l: "Altres títols (anglès, de treball…), separats per comes", tipo: "text", ph: "p. ex. Rave To The Grave" },
      { f: "poster", l: "Pòster", tipo: "archivos", unic: 1, ajuda: "Vertical, com un cartell. JPG o PNG, màxim 25 MB." },
      { f: "categoria", l: "Tipus de projecte", tipo: "pills", llista: "proj_cat", op: ["Llarg", "Curt", "Videoclip", "Publicitat"] },
      { f: "rol", l: "El meu rol", tipo: "pills", multi: 1, op: ["Direcció", "Guió", "Ajudant de direcció", "Script"], col: { "Direcció": "#000", "Guió": "#000", "Ajudant de direcció": "#0a84ff", "Script": "#af52de" }, ajuda: "Si només hi ets d'ajudant de direcció o script, va a «Com a equip» i no surt als dossiers, festivals ni a la resta del hub." },
      { f: "estado", l: "Estat", tipo: "pills", op: EST, opsDoc: d => d.categoria === "Llarg" ? EST_LL : EST, col: CE },
      { f: "anio", l: "Any", tipo: "number" },
      { f: "logline", l: "Logline", tipo: "textarea", rows: 2, si: d => d.categoria !== "Videoclip" },
      { f: "artista", l: "Artista", tipo: "text", ph: "Nom de l'artista o grup", si: d => d.categoria === "Videoclip" },
      { f: "album", l: "Àlbum", tipo: "text", ph: "Nom de l'àlbum o EP", si: d => d.categoria === "Videoclip" },
      { f: "archivos", l: "Arxius (cançó, referències, guió, fotos…)", tipo: "archivos" },
      { f: "enlaces", l: "Enllaços (guió, carpeta, Vimeo…)", tipo: "links" }
    ],
    orden: (a, b) => ORD.indexOf(a.estado) - ORD.indexOf(b.estado) || (a.titulo || "").localeCompare(b.titulo || ""),
    cartell: 1,
    // els acabats, a part i a sota
    grupos: vis => [["", vis.filter(d => d.estado !== "Acabat")], ["Acabats", vis.filter(d => d.estado === "Acabat")]],
    obre: d => window.HUB ? HUB.obreProjecte(d.id) : H.abrir("proyecto", d.id),
    fila: d => { const pr = CX ? PAS.progres(d, CX) : null, fee = PAS.feeTxt(d), nt = PAS.valorat(d) ? PAS.fmtNota(PAS.nota(d)) : "";
      return { img: d.poster && d.poster[0] ? "/api/archivo/" + d.poster[0].id : "", etq: H.etqProj(d), t: d.titulo, s: [d.categoria, H.rols(d).join(", "), d.estado, d.anio].filter(Boolean).join(" · "), c: CE[d.estado],
        meta: nt || fee ? `${nt ? `<span>${H.E(nt)}</span>` : ""}${fee ? `<span class="${fee === "Sense fee" ? "" : "eur"}">${H.E(fee)}</span>` : ""}` : "",
        ...(d.categoria === "Llarg" ? { pie: fases(d) } : {}),
        ...(d.categoria !== "Llarg" && pr && pr.tot ? { bar: pr.f, barT: `${PAS.faseActual(d, CX)} · ${pr.n}/${pr.tot}` } : {}) } },
    extra: d => H.relacionados(d.id)
  });
  // fases d'un llarg: cinc trams; el clic en canvia l'estat sense obrir el projecte
  function fases(d) { const i = EST_LL.indexOf(d.estado), c = d.estado === "Acabat" ? "var(--ink)" : CE[d.estado] || "#8e8e93";
    return `<div class="pcbt"><div class="llf" role="radiogroup" aria-label="Fase">${EST_LL.map((e, j) => `<button data-k="pfase" data-id="${H.E(d.id)}" data-v="${H.E(e)}" role="radio" aria-checked="${j === i}" title="${H.E(e)}" aria-label="${H.E(e)}"><i style="${j <= i ? `background:${c}` : ""}"></i></button>`).join("")}</div><small class="pcfase">${H.E(i >= 0 ? d.estado : (d.estado || "Sense fase") + " · tria una fase")}</small></div>` }
  // Documents que no són de cap projecte (dossiers, guions, plans, calendaris…): s'hi entra com si fos un projecte més
  const el = document.getElementById("s-proyectos");
  el.addEventListener("click", async e => { const b = e.target.closest('[data-k="pfase"]'); if (!b) return; e.stopPropagation();
    const d = (await H.col("proyecto")).find(x => x.id === b.dataset.id); if (!d || d.estado === b.dataset.v) return; d.estado = b.dataset.v; await H.put(d, 1); col.pintar() }, true);
  const box = document.createElement("div"); el.querySelector(".hl").after(box);
  async function orfes() {
    const l = await Promise.all(["deck", "gt", "pdr", "desg"].map(t => H.col(t))), n = l.reduce((a, x) => a + x.filter(d => !d.proyecto).length, 0);
    box.innerHTML = n ? `<p style="margin-top:22px"><button class="b2" data-k="orfes">Documents sense projecte (${n})</button></p>` : "";
  }
  box.addEventListener("click", e => { if (e.target.closest('[data-k="orfes"]') && window.HUB) HUB.obreProjecte("-", "decks") });
  H.onChange(() => { if (!el.hidden) orfes() }); orfes();
  const carregaCX = async () => { try { const c = await PAS.ctx(); const nou = !CX; CX = c; if (nou) col.pintar() } catch (e) { } };
  H.onChange(() => { if (!el.hidden) PAS.ctx(true).then(c => { CX = c; col.pintar() }).catch(() => { }) }); carregaCX();
})();
