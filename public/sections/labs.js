// Laboratoris i residències (pestanya dels llargs, 4 des. 2026). Cada lab o residència és una carpeta que Pablo crea a mà
// (no hi surten les del vigilant fins que no se'ls posa el projecte): cartell, estat, dates i arxius de qualsevol tipus
// (PDF, Affinity, InDesign, Pages…). Són convocatòries (`convocatoria:`) de tipus «Lab / residència» amb `proyecto`,
// així les dates límit continuen sortint a Avui i a Festivals. Camps propis: `poster` [arxiu] i `carpeta` [{id, nombre, tipo, size, data}].
// Estats (els mateixos valors que Festivals): Per presentar = Oberta (vermell, cartell envoltat de vermell), Presentat = Presentada (groc),
// Seleccionat/Premiat = Acceptada (verd), Rebutjat/Descartat = Rebutjada (gris, a part i a sota, com els projectes acabats).
(() => {
  const { E } = H, el = document.getElementById("s-labs");
  const LAB = "Lab / residència", MAX = 95 * 1024 * 1024;
  const NIV = [
    { k: "o", l: "Oberta", est: "Per presentar", f: 1 / 3 },
    { k: "p", l: "Presentada", est: "Presentat", f: 2 / 3 },
    { k: "a", l: "Acceptada", est: "Seleccionat", f: 1 },
    { k: "r", l: "Rebutjada", est: "Rebutjat", f: 1 }
  ];
  // cap estat triat (5 des. 2026): convocatòries que encara no han obert i que Pablo ja va preparant. Valor «Sense obrir»:
  // no és «Per presentar», així no surten com a terminis a Avui, al calendari ni al resum diari
  const CAP = { k: "n", l: "Encara no oberta", est: "Sense obrir", f: 0 };
  const ORDRE = [NIV[0], NIV[1], NIV[2], CAP, NIV[3]];
  const niv = d => d.estado === CAP.est ? CAP : ["Seleccionat", "Premiat"].includes(d.estado) ? NIV[2] : ["Rebutjat", "Descartat"].includes(d.estado) ? NIV[3] : d.estado === "Presentat" ? NIV[1] : NIV[0];
  const nomNiv = d => d.estado === "Descartat" ? "Descartada" : niv(d).l;
  const src = a => "/api/archivo/" + a.id;
  const mida = n => !n ? "" : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1).replace(".", ",") + " MB";
  const ext = n => ((String(n || "").match(/\.([a-z0-9]{1,6})$/i) || [])[1] || "").toLowerCase();
  // etiqueta i color de cada tipus d'arxiu
  const TIP = [
    [/^pdf$/, "PDF", "#e5484d"], [/^(af|afdesign|afpub|afphoto)$/, "AF", "#7b61ff"], [/^(indd|idml|indt)$/, "ID", "#ff3d8b"],
    [/^pages$/, "PG", "#ff9f0a"], [/^(key|numbers)$/, null, "#ff9f0a"], [/^(doc|docx|rtf|odt)$/, "DOC", "#0a84ff"], [/^(xls|xlsx|csv)$/, "XLS", "#30b27a"],
    [/^(ppt|pptx)$/, "PPT", "#ff6a00"], [/^(psd|ai|eps|svg)$/, null, "#31a8ff"], [/^(mov|mp4|m4v|avi)$/, "VÍD", "#5e5ce6"],
    [/^(mp3|wav|aif|aiff|m4a)$/, "ÀUD", "#bf5af2"], [/^(zip|rar|7z)$/, "ZIP", "#8e8e93"], [/^(txt|md|fdx|fountain)$/, null, "#636366"]
  ];
  const tip = a => { const x = ext(a.nombre), t = TIP.find(([r]) => r.test(x)); return { e: t ? (t[1] || x.toUpperCase().slice(0, 4)) : (x.toUpperCase().slice(0, 4) || "ARX"), c: t ? t[2] : "#8e8e93" } };
  const visible = a => /^(image\/|application\/pdf|video\/|audio\/)/.test(a.tipo || "") || ["pdf", "jpg", "jpeg", "png", "gif", "webp", "mp4", "mov", "mp3", "wav"].includes(ext(a.nombre));
  const dia = d => d ? new Date(d + "T12:00:00").toLocaleDateString("ca-ES", { day: "numeric", month: "short" }).replace(/\.$/, "") : "";
  const ordre = (a, b) => ORDRE.indexOf(niv(a)) - ORDRE.indexOf(niv(b)) || (a.limite || "9").localeCompare(b.limite || "9") || (a.titulo || "").localeCompare(b.titulo || "");

  // tipus de convocatòria (camp `classe`), surt a baix del cartell automàtic
  const CLS = ["Laboratori", "Residència", "Subvenció", "Beca", "Pitching"];
  // cartell automàtic (sense cartell pujat): el comú del hub (H.cartellGen), amb el tipus a baix
  const gen = d => H.cartellGen(d.titulo, d.classe);
  const imgOGen = d => d.poster && d.poster[0] ? `<img src="${src(d.poster[0])}" alt="" loading="lazy" data-gen="${E(gen(d))}" onerror="this.outerHTML=this.dataset.gen;H.ajustaCartells()">` : gen(d);
  const ajusta = () => H.ajustaCartells(el);
  new ResizeObserver(() => ajusta()).observe(el);
  // enllaços de la carpeta (10 des. 2026): web de la convocatòria, bases i inscripció
  const ENLL = [["web", "Web"], ["bases", "Bases"], ["inscripcio", "Inscripció"]];
  // resolució en text lliure (10 des. 2026: no sol haver-hi data); les antigues amb data (`evento`) es mostren com a text
  const resol = d => d.resol != null ? d.resol : d.evento ? dia(d.evento) : "";
  let obert = null, ver = 0;
  const labs = async pid => (await H.col("convocatoria")).filter(d => d.tipo === LAB && d.proyecto === pid);

  // ---------- Graella de carpetes ----------
  async function llista() {
    const v = ++ver, pid = H.pj();
    if (!pid || pid === "-") {
      const ps = (await H.col("proyecto")).filter(p => p.categoria === "Llarg" && H.meu(p)); if (v !== ver) return;
      el.innerHTML = `<p class="em">Els laboratoris i les residències són dins de cada llarg. Tria'n un:</p>` + ps.map(p => `<div class="r" data-k="lbproj" data-id="${E(p.id)}"><div class="g"><b>${E(p.titulo || "Sense títol")}</b></div></div>`).join("");
      return;
    }
    const l = (await labs(pid)).sort(ordre); if (v !== ver) return;
    const viu = l.filter(d => niv(d) !== NIV[3]), fora = l.filter(d => niv(d) === NIV[3]);
    const targeta = d => { const n = niv(d), q = (d.carpeta || []).length, sub = [n === NIV[0] && d.limite && "Límit " + dia(d.limite), n === NIV[1] && resol(d) && "Resolució " + resol(d), (d.demanen || []).length && n !== NIV[3] ? `${llestos(d)}/${d.demanen.length} llestos` : q ? q + (q > 1 ? " arxius" : " arxiu") : "Carpeta buida"].filter(Boolean).join(" · ");
      return `<div class="pcar lbc lb-${n.k}" data-k="lbo" data-id="${E(d.id)}"><div class="pcim">${imgOGen(d)}</div>
        <div class="g"><b>${E(d.titulo || "Sense títol")}</b><small>${E(sub)}</small><div class="pcbt"><div class="pbar"><i style="width:${Math.round(n.f * 100)}%;background:var(--lbc)"></i></div><small class="pcfase">${E(nomNiv(d))}</small></div></div></div>` };
    el.innerHTML = `<div class="bar"><span class="em">Una carpeta per a cada laboratori o residència on presentes aquest projecte.</span><span style="flex:1"></span><button class="b" data-k="lbnou">+ Laboratori o residència</button></div>
      <div class="hl hlc">${l.length ? viu.map(targeta).join("") + (fora.length ? `<h2>Rebutjades <span>${fora.length}</span></h2>` + fora.map(targeta).join("") : "") : `<p class="em">Encara no n'hi ha cap. Prem «+ Laboratori o residència» per crear-ne la carpeta.</p>`}</div>`;
    ajusta();
  }

  // ---------- Dins d'una carpeta ----------
  async function obre(id) {
    const v = ++ver, d = (await H.col("convocatoria")).find(x => x.id === id); if (v !== ver) return;
    if (!d) { obert = null; return llista() }
    obert = d; pinta();
  }
  // ---------- Què demanen: cada document amb les pàgines que demanen («2», «1-3», «màx. 5»), l'arxiu que hi correspon i si ja el tens ----------
  const SUG = ["Logline", "Sinopsi", "Tractament", "Guió", "Memòria de direcció", "Nota d'intencions", "Carta de motivació", "Biofilmografia", "Referències visuals", "Pla de treball", "Pressupost"];
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // pàgines demanades → [mínim, màxim]; un sol número = com a màxim aquest
  const rang = t => { if (/car[àa]cter|paraul|palabr|word/i.test(t || "")) return null; const n = (String(t || "").match(/\d+/g) || []).map(Number); if (!n.length) return null;
    if (/m[ií]n|almenys|al menys|como m[ií]nimo/i.test(t) && n.length === 1) return [n[0], Infinity];
    return n.length > 1 ? [Math.min(n[0], n[1]), Math.max(n[0], n[1])] : [0, n[0]] };
  const txtRang = r => r[1] === Infinity ? `mínim ${r[0]}` : r[0] ? `de ${r[0]} a ${r[1]}` : `màxim ${r[1]}`;
  const estatDoc = (q, d) => { const a = (d.carpeta || []).find(x => x.id === q.arxiu), r = rang(q.pag);
    if (!a) return { t: "", ok: null };
    if (!r) return { t: a.pag != null ? a.pag + " pàg." : "", ok: true };
    if (a.pag == null) return { t: /\.pdf$/i.test(a.nombre || "") ? "No he pogut comptar les pàgines" : "", ok: null };
    const ok = a.pag >= r[0] && a.pag <= r[1]; return { t: ok ? `${a.pag} pàg.` : `${a.pag} pàg. · en demanen ${txtRang(r)}`, ok } };
  const comptaPag = async (blob, nom) => { if (!/\.pdf$/i.test(nom || "") && blob.type !== "application/pdf") return null;
    try { const pdfjs = await import("/vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs"; return (await pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise).numPages } catch (e) { return null } };
  const llestos = d => (d.demanen || []).filter(q => q.fet).length;
  const demanen = d => { const l = d.demanen || [], fs = d.carpeta || [];
    return `<div class="card lbdem"><div class="ls" style="margin-bottom:4px"><h3 style="margin:0">Què demanen</h3>${l.length ? `<span class="em lbcnt">${llestos(d)} de ${l.length} llestos</span>` : ""}</div>
      ${l.length ? `<div class="pbar lbdbar"><i style="width:${Math.round(llestos(d) / l.length * 100)}%;background:${H.progCol(llestos(d) / l.length)}"></i></div>` : `<p class="em" style="margin:4px 0 10px">Apunta cada document que demanen i, si cal, les pàgines: «2» (com a màxim 2) o «1-3». Marca'l quan el tinguis.</p>`}
      ${l.map((q, i) => { const st = estatDoc(q, d); return `<div class="lbq ${q.fet ? "fet" : ""}"><input type="checkbox" data-dqk="${i}" ${q.fet ? "checked" : ""} aria-label="Ja el tinc">
        <input class="lbqn" data-dq="${i}" data-f="nom" value="${E(q.nom || "")}" placeholder="Document">
        <input class="lbqp" data-dq="${i}" data-f="pag" value="${E(q.pag || "")}" placeholder="Pàgines" title="«2» = com a màxim 2 · «1-3» = d'1 a 3 · «mínim 10»">
        <select class="lbqa" data-dqa="${i}"><option value="">${fs.length ? "Arxiu…" : "Sense arxius"}</option>${fs.map(a => `<option value="${E(a.id)}" ${a.id === q.arxiu ? "selected" : ""}>${E(a.nombre)}</option>`).join("")}</select>
        <small class="lbqs ${st.ok === false ? "mal" : st.ok ? "bo" : ""}">${E(st.t)}</small><button class="x" data-k="lbqq" data-i="${i}" title="Treure">×</button></div>` }).join("")}
      <div class="ls lbsug">${SUG.filter(x => !l.some(q => norm(q.nom) === norm(x))).map(x => `<button class="t" data-k="lbqs" data-v="${E(x)}">+ ${E(x)}</button>`).join("")}<button class="t" data-k="lbqs" data-v="">+ Un altre</button></div></div>` };
  const pintaDem = () => { const c = el.querySelector(".lbdem"); if (c && obert) c.outerHTML = demanen(obert) };
  // arxiu nou: si el seu nom s'assembla a un document de la llista que encara no en té, s'hi vincula
  const clau = t => (norm(t).match(/[a-z]+/) || [""])[0].slice(0, 5);
  const vincula = (d, a) => { const n = norm(a.nombre), q = (d.demanen || []).find(q => !q.arxiu && clau(q.nom).length >= 4 && n.includes(clau(q.nom)));
    if (!q) return; q.arxiu = a.id; if (estatDoc(q, d).ok) q.fet = true };
  const arxius = d => { const fs = d.carpeta || [];
    return `<div class="card lbarx"><div class="ls" style="margin-bottom:6px"><h3 style="margin:0">Arxius${fs.length ? ` <span class="mut" style="font-weight:400">${fs.length}</span>` : ""}</h3><span style="flex:1"></span><label class="b" style="cursor:pointer">+ Pujar arxius<input type="file" multiple data-k="lbup" hidden></label></div>
        ${fs.map((a, i) => { const t = tip(a); return `<div class="r lbfi"><i class="lbx" style="--c:${t.c}">${E(t.e)}</i><a class="g" href="${src(a)}" ${visible(a) ? `target="_blank"` : `download="${E(a.nombre || "arxiu")}"`} style="color:inherit;text-decoration:none"><b>${E(a.nombre || "Arxiu")}</b><small>${E([mida(a.size), a.data && dia(a.data)].filter(Boolean).join(" · "))}</small></a><a class="b2 lbdl" href="${src(a)}" download="${E(a.nombre || "arxiu")}" title="Descarregar" aria-label="Descarregar"><span>Descarregar</span></a><button class="x" data-k="lbq" data-i="${i}" title="Treure">×</button></div>` }).join("")}
        <div class="mddrop lbdrop">${fs.length ? "Arrossega-hi més arxius" : "Arrossega aquí el dossier i la resta d'arxius (PDF, Affinity, InDesign, Pages…)"}<br><small class="em">Màxim 95 MB cadascun</small></div></div>` };
  // repinta només la llista d'arxius (no es perd el que s'està escrivint a les notes)
  const pintaArx = () => { const c = el.querySelector(".lbarx"); if (c && obert) c.outerHTML = arxius(obert) };
  function pinta() {
    const d = obert, n = niv(d), ps = d.poster && d.poster[0];
    el.innerHTML = `<div class="bar tb"><button class="b2" data-k="lbtorna">← Laboratoris i residències</button><span style="flex:1"></span><button class="del" data-k="lbdel">Eliminar la carpeta</button></div>
      <div class="lbf">
        <div class="lbpw"><label class="pcim lbpos lb-${n.k}" title="${ps ? "Canviar el cartell" : "Pujar el cartell"}">${imgOGen(d)}<input type="file" accept="image/*" data-k="lbpost" hidden></label>
          ${ps ? `<button class="b2" data-k="lbqpost" style="margin-top:8px">Treure el cartell</button>` : `<label class="b2 lbpup" style="margin-top:8px;cursor:pointer">Pujar el cartell<input type="file" accept="image/*" data-k="lbpost" hidden></label>`}</div>
        <div class="lbd">
          <textarea class="big lbtit" rows="1" data-f="titulo" placeholder="Nom del laboratori o la residència">${E(d.titulo || "")}</textarea>
          <div class="seg lbcl" role="radiogroup" aria-label="Tipus">${CLS.concat(d.classe && !CLS.includes(d.classe) ? [d.classe] : []).map(c => `<button class="t ${d.classe === c ? "on" : ""}" role="radio" aria-checked="${d.classe === c}" data-k="lbcls" data-v="${E(c)}">${E(c)}</button>`).join("")}<button class="t lbcla" data-k="lbcls" data-v="">+ Altres</button></div>
          <div class="lbst" role="radiogroup" aria-label="Estat">${NIV.map(x => `<button class="lbs lb-${x.k} ${x === n ? "on" : ""}" role="radio" aria-checked="${x === n}" data-k="lbest" data-v="${x.k}">${E(x === NIV[3] && d.estado === "Descartat" ? "Descartada" : x.l)}</button>`).join("")}</div>
          <small class="em lbsth">${n === CAP ? "Cap estat triat: encara no és oberta. Tria'n un quan obri." : "Torna a clicar l'estat triat per desmarcar-lo si encara no és oberta."}</small>
          <div class="pbar big lbbar"><i class="lb-${n.k}" style="width:${Math.round(n.f * 100)}%;background:var(--lbc)"></i></div>
          <div class="lbcamps">
            <div><label>Data límit</label><input type="date" data-f="limite" value="${E(d.limite || "")}"></div>
            <div><label>Resolució</label><input data-f="resol" value="${E(resol(d))}" placeholder="p. ex. mitjans - finals de gener"></div>
          </div>
          ${ENLL.map(([f, l]) => `<label>${l}</label><div class="row"><input data-f="${f}" value="${E(d[f] || "")}" placeholder="https://"><a class="ln" target="_blank" rel="noopener" href="${E(H.url(d[f] || ""))}" ${d[f] ? "" : "hidden"}>Obrir</a></div>`).join("")}
          <label>Notes</label><textarea data-f="notas" rows="3" placeholder="Què demanen, contactes, com ha anat…">${E(d.notas || "")}</textarea>
        </div>
      </div>
      ${demanen(d)}
      ${arxius(d)}`;
    const tt = el.querySelector(".lbtit"); tt && alca(tt); ajusta();
  }

  const alca = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px" };
  async function puja(files) {
    const d = obert; if (!d) return; let n = 0;
    for (const f of files) {
      if (f.size > MAX) { H.toast(f.name + " passa de 95 MB"); continue }
      H.toast("Pujant " + f.name + "…");
      try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f), pg = await comptaPag(f, f.name); Object.assign(a, { data: H.today() }); if (pg) a.pag = pg; d.carpeta = (d.carpeta || []).concat(a); vincula(d, a); n++; await H.put(d, 1); if (obert === d) { pintaArx(); pintaDem() } }
      catch (e) { H.toast(e && e.offline ? "Sense connexió: per pujar arxius cal internet" : "No s'ha pogut pujar " + f.name) }
    }
    if (n) H.toast(n > 1 ? n + " arxius pujats" : "Pujat");
  }
  async function cartell(f) {
    const d = obert; if (!d || !f) return;
    if (!/^image\//.test(f.type)) return H.toast("Ha de ser una imatge");
    if (f.size > MAX) return H.toast("Passa de 95 MB");
    H.toast("Pujant el cartell…");
    try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f); (d.poster || []).forEach(x => H.api("DELETE", "archivo/" + x.id).catch(() => { })); d.poster = [a]; await H.put(d, 1); if (obert === d) pinta() }
    catch (e) { H.toast("No s'ha pogut pujar el cartell") }
  }

  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k, d = obert;
    if (k === "lbproj") return HUB.obreProjecte(b.dataset.id, "labs");
    if (k === "lbo") return obre(b.dataset.id);
    if (k === "lbnou") {
      const t = await H.pregunta("Nom del laboratori o la residència", ""); if (t == null || !String(t).trim()) return;
      const n = { id: H.uid("convocatoria"), titulo: String(t).trim(), tipo: LAB, estado: "Per presentar", proyecto: H.pj(), carpeta: [] };
      await H.put(n, 1); return obre(n.id);
    }
    if (!d) return;
    if (k === "lbtorna") { obert = null; return llista() }
    if (k === "lbcls") { let v = b.dataset.v; if (!v) { v = await H.pregunta("Quin tipus de convocatòria és?", ""); if (v == null || !String(v).trim()) return; v = String(v).trim() } d.classe = d.classe === v ? "" : v; await H.put(d, 1); return pinta() }
    // tornar a clicar l'estat triat el desmarca (cap estat: encara no oberta)
    if (k === "lbest") { const x = NIV.find(x => x.k === b.dataset.v); d.estado = niv(d) === x ? CAP.est : x.est; await H.put(d, 1); return pinta() }
    if (k === "lbqpost" && await H.confirma("Treure el cartell?", { ok: "Treure", perill: 1 })) { (d.poster || []).forEach(x => H.api("DELETE", "archivo/" + x.id).catch(() => { })); d.poster = []; await H.put(d, 1); return pinta() }
    if (k === "lbq") { const a = d.carpeta[+b.dataset.i]; if (!a || !await H.confirma(`Treure «${a.nombre}» de la carpeta? No es pot desfer.`, { ok: "Treure", perill: 1 })) return; H.api("DELETE", "archivo/" + a.id).catch(() => { }); d.carpeta = d.carpeta.filter(x => x !== a); (d.demanen || []).forEach(q => { if (q.arxiu === a.id) delete q.arxiu }); await H.put(d, 1); pintaDem(); return pintaArx() }
    if (k === "lbqs") { (d.demanen = d.demanen || []).push({ id: H.uid("q").split(":").pop(), nom: b.dataset.v, pag: "", fet: false }); H.put(d, 1); pintaDem(); const l = el.querySelectorAll(b.dataset.v ? ".lbqp" : ".lbqn"); l.length && l[l.length - 1].focus(); return }
    if (k === "lbqq") { d.demanen.splice(+b.dataset.i, 1); H.put(d, 1); return pintaDem() }
    if (k === "lbdel") {
      const q = (d.carpeta || []).length;
      if (!await H.confirma(`Eliminar la carpeta «${d.titulo || "Sense títol"}»${q ? ` i els seus ${q} arxius` : ""}? No es pot desfer.`, { ok: "Eliminar", perill: 1 })) return;
      await H.del(d); obert = null; // H.del també esborra els arxius de la carpeta i el cartell
      H.toast("Eliminada"); return llista();
    }
  });
  el.addEventListener("input", e => {
    const t = e.target, f = t.dataset.f; if (!obert || !f) return;
    if (t.dataset.dq) { obert.demanen[+t.dataset.dq][f] = t.value; return H.put(obert) }
    if (f === "titulo") { t.value = t.value.replace(/\n/g, " "); alca(t); const g = el.querySelector(".lbpos .lbgt"); if (g) { g.textContent = t.value || "Sense títol"; ajusta() } }
    if (f === "resol") delete obert.evento; // en escriure-la, la data antiga deixa d'existir (no surt al calendari)
    obert[f] = t.value; H.put(obert);
    if (ENLL.some(x => x[0] === f)) { const a = t.parentNode.querySelector("a"); a.href = H.url(t.value); a.hidden = !t.value }
  });
  el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList.contains("lbtit")) { e.preventDefault(); e.target.blur() } });
  window.addEventListener("resize", () => { const t = el.querySelector(".lbtit"); t && alca(t) });
  el.addEventListener("change", e => {
    const t = e.target; if (!obert) return;
    if (t.dataset.dq && t.dataset.f === "pag") { const st = estatDoc(obert.demanen[+t.dataset.dq], obert), o = t.parentNode.querySelector(".lbqs"); if (o) { o.textContent = st.t; o.className = "lbqs " + (st.ok === false ? "mal" : st.ok ? "bo" : "") } return }
    if (t.dataset.dqk) { obert.demanen[+t.dataset.dqk].fet = t.checked; H.put(obert, 1); return pintaDem() }
    if (t.dataset.dqa) { const d = obert, q = d.demanen[+t.dataset.dqa], a = (d.carpeta || []).find(x => x.id === t.value); q.arxiu = t.value || undefined;
      (async () => { if (a && a.pag == null && /\.pdf$/i.test(a.nombre || "")) { try { const pg = await comptaPag(await (await fetch(src(a))).blob(), a.nombre); if (pg) a.pag = pg } catch (er) { } }
        if (a && estatDoc(q, d).ok) q.fet = true; await H.put(d, 1); if (obert === d) pintaDem() })(); return }
    if (!t.files) return;
    if (t.dataset.k === "lbup" && t.files.length) { const fs = [...t.files]; t.value = ""; puja(fs) }
    if (t.dataset.k === "lbpost" && t.files[0]) { const f = t.files[0]; t.value = ""; cartell(f) }
  });
  // arrossegar arxius: al cartell, el cartell; a la resta de la carpeta, arxius
  el.addEventListener("dragover", e => { if (![...(e.dataTransfer.types || [])].includes("Files")) return; e.preventDefault(); if (obert) el.classList.add("lbsobre") });
  el.addEventListener("dragleave", e => { if (!el.contains(e.relatedTarget)) el.classList.remove("lbsobre") });
  el.addEventListener("drop", e => {
    el.classList.remove("lbsobre"); if (!e.dataTransfer.files.length) return; e.preventDefault();
    if (!obert) return H.toast("Obre una carpeta per afegir-hi arxius");
    // carpetes i paquets del Mac (Pages, Keynote, Final Cut…) no es poden pujar tal qual
    const dirs = [...(e.dataTransfer.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(x => x && x.isDirectory).map(x => x.name);
    if (dirs.length) H.toast(dirs.join(", ") + ": és una carpeta o un paquet; comprimeix-lo en .zip i puja'l");
    const fs = [...e.dataTransfer.files].filter(f => !dirs.includes(f.name)); if (!fs.length) return;
    if (e.target.closest(".lbpos") && fs.length === 1 && /^image\//.test(fs[0].type)) return cartell(fs[0]);
    puja(fs);
  });

  window.addEventListener("hub-sec", e => { if (e.detail !== "labs") return; if (obert && obert.proyecto === H.pj()) return obre(obert.id); obert = null; llista() });
  H.onChange(() => { if (!el.hidden && !obert) llista() });
  window.LABS = { obre, ajusta };
  if (!el.hidden) llista();
})();
