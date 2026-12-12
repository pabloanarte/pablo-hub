// Briefing amb l'artista (projectes de tipus Videoclip): les preguntes de la reunió i les respostes, al Resum del projecte.
// Preguntes: doc `ajust:brief` {preg:[{id,t}]} (editables, iguals per a tots els videoclips; si no n'hi ha, DEF).
// Respostes: al projecte, `p.brief` {id de la pregunta: text}. Es desa mentre s'escriu, també sense connexió (sw.js).
window.BRIEF = (() => {
  const E = s => H.E(s);
  const DEF = [
    ["genere", "Gènere?"],
    ["canco", "De què va la cançó? Què vols que transmeti?"],
    ["refmus", "Referències de la música?"],
    ["refvc", "Videoclips que t'agradin?"],
    ["guies", "Hi ha altres videoclips o una estètica de l'àlbum que s'hagi de seguir? O tinc llibertat total?"],
    ["idea", "Tens alguna idea o imatge al cap?"],
    ["estetica", "Estètica: colors, roba, llocs que t'agradin?"],
    ["sortir", "Voleu sortir vosaltres? Us fa res sortir?"],
    ["format", "Format: horitzontal, vertical, versions curtes per a xarxes?"],
    ["material", "Material que tinguis (tant de llum com de so)"],
    ["aporta", "Què podeu aportar: llocs, amics, cotxes, roba…?"],
    ["presu", "Pressupost"],
    ["dates", "Dates? Aprox?"],
    ["llanc", "Quan surt la cançó?"],
    ["master", "Tens la cançó acabada (màster) per al playback?"],
    ["decideix", "Qui més decideix (mànager, segell)? Amb qui parlo?"]
  ].map(([id, t]) => ({ id, t }));
  async function doc() { const a = await H.col("ajust"); return a.find(x => x.id === "ajust:brief") }
  // preguntes noves de DEF que s'afegeixen una sola vegada a les llistes ja editades (si després es treuen, no tornen)
  const NOVES = ["guies"];
  async function preguntes() {
    const d = await doc(); if (!d || !Array.isArray(d.preg)) return DEF;
    const fetes = d.noves || [], falten = NOVES.filter(id => !fetes.includes(id));
    if (falten.length) {
      falten.forEach(id => { if (d.preg.some(q => q.id === id)) return; const i = DEF.findIndex(q => q.id === id), ant = DEF[i - 1], j = ant ? d.preg.findIndex(q => q.id === ant.id) : -1; d.preg.splice(j < 0 ? d.preg.length : j + 1, 0, { ...DEF[i] }) });
      d.noves = fetes.concat(falten); H.put(d, 1);
    }
    return d.preg;
  }
  // Editor de preguntes: una fila per pregunta (cada una guarda el seu id, així en canviar el text no es perd cap resposta)
  const fila = q => `<div class="bfrow" data-id="${E(q.id)}"><input value="${E(q.t)}" placeholder="Pregunta"><button class="b2" data-bfk="amunt" title="Amunt" aria-label="Amunt">↑</button><button class="b2" data-bfk="avall" title="Avall" aria-label="Avall">↓</button><button class="b2" data-bfk="treu" title="Treure" aria-label="Treure">✕</button></div>`;
  let alDesar = null;
  async function editaPreguntes(fet) {
    const pr = await preguntes();
    H.sheet(`<h2>Preguntes del briefing</h2><p class="em" style="margin-top:0">Són les mateixes per a tots els videoclips. Pots canviar el text sense perdre les respostes que ja tens.</p>
      <div id="bfpreg">${pr.map(fila).join("")}</div>
      <button class="b2" data-bfk="afegeix" style="margin-top:4px">+ Afegir una pregunta</button>
      <div class="sfoot"><button class="b2" data-bfk="def">Tornar a les de sempre</button><button class="b" data-bfk="desa">Desar</button></div>`);
    alDesar = fet;
  }
  document.getElementById("hsh").addEventListener("click", async e => {
    const b = e.target.closest("[data-bfk]"), box = document.getElementById("bfpreg"); if (!b || !box) return;
    const k = b.dataset.bfk, r = b.closest(".bfrow");
    if (k === "amunt" && r.previousElementSibling) return r.previousElementSibling.before(r);
    if (k === "avall" && r.nextElementSibling) return r.nextElementSibling.after(r);
    if (k === "treu") return r.remove();
    if (k === "afegeix") { box.insertAdjacentHTML("beforeend", fila({ id: "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: "" })); return box.lastElementChild.querySelector("input").focus() }
    if (k === "def") { if (await H.confirma("Tornar a les preguntes de sempre? Les que hagis afegit desapareixen de la llista (les respostes no s'esborren).")) box.innerHTML = DEF.map(fila).join(""); return }
    if (k !== "desa") return;
    const preg = [...box.querySelectorAll(".bfrow")].map(x => ({ id: x.dataset.id, t: x.querySelector("input").value.trim() })).filter(q => q.t);
    const d = (await doc()) || { id: "ajust:brief" }; d.preg = preg; await H.put(d, 1);
    H.cerrar(); H.toast("Preguntes desades"); alDesar && alDesar();
  });

  // és un videoclip? (el tipus es pot haver reanomenat: «Videoclips», «Vídeo musical»…; sense tipus, pel títol)
  const es = p => !!p && (/v[ií]deo ?clip|v[ií]deo musical|music video/i.test(p.categoria || "") || (!p.categoria && /v[ií]deo ?clip/i.test(p.titulo || "")));
  return { es, preguntes, DEF, editaPreguntes };
})();
