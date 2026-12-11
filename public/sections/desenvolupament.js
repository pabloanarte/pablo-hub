// Desenvolupament de projectes (sobretot llargs): versions del guió i del tractament, lectures i notes rebudes,
// i què demana cada convocatòria o ajuda, marcant què ja està llest. Un document "dev:<id del projecte>" per projecte.
// (10 des. 2026) «Comparar versions»: dues versions amb PDF o Final Draft, escena per escena (DESG.llegeix + DESG.desglossa;
// les escenes s'aparellen per capçalera i, si en canvia la capçalera però el text s'assembla, com a canviades) i, dins de cada
// escena, línia per línia (diff de Myers). Sense capçaleres d'escena (tractaments), es compara tot el text per paràgrafs.
// Registre de la propietat intel·lectual a cada versió: v.reg {on, num, data, cert (arxiu)}, i avís si la darrera versió
// del guió o del tractament amb arxiu no està registrada.
(() => {
  const { E } = H, el = document.getElementById("s-desenvolupament");
  let p = null, d = null, ver = 0;
  const save = () => H.put(d);
  const TIPUS = ["Idea", "Sinopsi", "Tractament", "Escaleta", "Guió", "Memòria de direcció", "Dossier"];
  // Plantilles orientatives (cal revisar sempre les bases de cada any)
  const PLANT = {
    "Residència de l'Acadèmia de Cine": ["Sinopsi breu", "Tractament o primera versió de guió", "Memòria / carta de motivació", "Currículum i filmografia", "Enllaços a treballs anteriors", "Pla de treball durant la residència"],
    "Ajut al desenvolupament (ICEC)": ["Sinopsi", "Tractament o guió", "Memòria de direcció", "Pressupost de desenvolupament", "Pla de finançament", "Calendari", "Currículums de l'equip", "Documentació de la productora"],
    "Ajut a l'escriptura de guió": ["Sinopsi", "Tractament", "Escaleta o primera seqüència dialogada", "Memòria", "Currículum del guionista"],
    "Laboratori o residència (genèric)": ["Logline", "Sinopsi", "Nota d'intencions", "Bio i filmografia", "Referències visuals", "Carta de motivació"],
    "Llista en blanc": []
  };
  async function lista() {
    if (H.pj() && H.pj() !== "-") return obre(H.pj());
    const v = ++ver, [ps, ds] = await Promise.all([H.col("proyecto"), H.col("dev")]); if (v !== ver) return; p = d = null;
    const dev = ps.filter(x => ["Llarg", "Curt"].includes(x.categoria) && H.meu(x) && !["Distribució", "Acabat"].includes(x.estado));
    const altres = ps.filter(x => !dev.includes(x) && ds.some(y => y.id === "dev:" + x.id.split(":")[1]));
    const fila = x => { const o = ds.find(y => y.id === "dev:" + x.id.split(":")[1]) || {}, u = (o.versions || []).slice().sort((a, b) => (b.data || "").localeCompare(a.data || ""))[0], pend = (o.convs || []).flatMap(c => c.docs || []).filter(z => !z.fet).length;
      return `<div class="r" data-k="obre" data-id="${x.id}"><i class="dot" style="background:#ff9f0a"></i><div class="g"><b>${E(x.titulo || "Sense títol")}</b><small>${[x.categoria, x.estado, u ? `última versió: ${u.tipus || ""} ${u.versio || ""} (${H.fecha(u.data)})` : "sense versions", (o.lectures || []).length ? o.lectures.length + " lectures" : "", pend ? pend + " documents per preparar" : ""].filter(Boolean).map(E).join(" · ")}</small></div></div>` };
    el.innerHTML = `<p class="em" style="margin:0 0 14px">Llargs i curts teus en idea o desenvolupament. Per afegir-ne un, crea'l a Projectes.</p>` + (dev.length ? dev.map(fila).join("") : `<p class="em">No hi ha cap projecte en desenvolupament.</p>`) + (altres.length ? `<h2>Altres</h2>` + altres.map(fila).join("") : "");
  }
  async function obre(pid) {
    ++ver; p = (await H.col("proyecto")).find(x => x.id === pid); if (!p) return;
    const id = "dev:" + pid.split(":")[1]; d = (await H.col("dev")).find(x => x.id === id);
    if (!d) { d = { id, versions: [], lectures: [], convs: [] }; H.put(d, 1) }
    pinta();
  }
  const ta = (k, i, f, v, ph = "", rows = 1) => `<textarea rows="${rows}" data-l="${k}" data-i="${i}" data-f="${f}" placeholder="${E(ph)}">${E(v || "")}</textarea>`;
  async function pinta() {
    const vs = d.versions.slice().map((v, i) => [v, i]).sort((a, b) => (b[0].data || "").localeCompare(a[0].data || "") || b[1] - a[1]), cs = (await H.col("convocatoria")).filter(c => c.proyecto === p.id && c.tipo === "Lab / residència");
    el.innerHTML = `<div class="bar tb">${H.pj() ? "" : `<button class="b2" data-k="torna">← Desenvolupament</button><b style="font-size:20px">${E(p.titulo || "")}</b>`}<span class="em">${E([p.categoria, p.estado].filter(Boolean).join(" · "))}</span><span style="flex:1"></span><button class="b2" data-k="proj">Fitxa del projecte</button></div>
      ${p.logline ? `<p style="font-size:17px;max-width:900px;margin:4px 0 18px">${E(p.logline)}</p>` : ""}
      ${["Llarg", "Curt"].includes(p.categoria) ? tractament() : ""}
      <div class="card"><h3>Versions</h3><p class="em" style="margin:0 0 8px">Cada versió del tractament, de l'escaleta o del guió, amb l'arxiu i què ha canviat.</p>
        ${vs.length ? `<div class="cits"><table class="ctab"><thead><tr><th style="width:13%">Data</th><th style="width:15%">Tipus</th><th style="width:8%">Versió</th><th>Què ha canviat</th><th style="width:20%">Arxiu</th><th style="width:112px">Registre</th><th style="width:34px"></th></tr></thead><tbody>${vs.map(([v, i]) => `<tr><td><input type="date" data-l="versions" data-i="${i}" data-f="data" value="${E(v.data || "")}" style="border:0;background:none"></td><td><select data-l="versions" data-i="${i}" data-f="tipus" style="border:0;background:none">${TIPUS.map(t => `<option ${t === v.tipus ? "selected" : ""}>${t}</option>`).join("")}</select></td><td>${ta("versions", i, "versio", v.versio, "v1")}</td><td>${ta("versions", i, "canvis", v.canvis, "Canvis principals")}</td>
          <td>${v.arxiu ? `<a class="ln" href="/api/archivo/${E(v.arxiu.id)}" target="_blank">${E(v.arxiu.nombre)}</a>${v.pag ? ` <small>${v.pag} pàg.${(() => { const ant = d.versions.filter(y => y !== v && y.pag && (y.tipus || "Guió") === (v.tipus || "Guió") && (y.data || "") < (v.data || "")).sort((a, b) => (b.data || "").localeCompare(a.data || ""))[0]; const dif = ant ? v.pag - ant.pag : 0; return ant && dif ? ` (${dif > 0 ? "+" : ""}${dif})` : "" })()}</small>` : ""} <button class="x" data-k="qarx" data-i="${i}" title="Treure l'arxiu">×</button>` : `<label class="b2" style="cursor:pointer;font-size:13px">Pujar<input type="file" data-k="arx" data-i="${i}" hidden></label>`}</td><td><button class="dvreg${esReg(v) ? " on" : ""}" data-k="reg" data-i="${i}" title="${esReg(v) ? E([v.reg.on, v.reg.num, v.reg.data && H.fecha(v.reg.data)].filter(Boolean).join(" · ")) : "Apuntar on l'has registrat"}">${esReg(v) ? "✓ Registrat" : "Registre"}</button></td><td><button class="x" data-k="treu" data-l="versions" data-i="${i}" title="Treure">×</button></td></tr>`).join("")}</tbody></table></div>` : ""}
        <div class="ls" style="margin-top:8px"><button class="b2" data-k="nova" data-l="versions">+ Versió</button>${comparables().length > 1 ? `<button class="b2" data-k="compara">Comparar versions</button>` : ""}</div>
        ${avisReg()}</div>
      <div class="card"><h3>Lectures i notes</h3><p class="em" style="margin:0 0 8px">Qui ho ha llegit, sobre quina versió, què t'ha dit i què en fas.</p>
        ${d.lectures.length ? `<div class="cits"><table class="ctab"><thead><tr><th style="width:13%">Data</th><th style="width:15%">Qui</th><th style="width:10%">Versió</th><th>Notes rebudes</th><th style="width:26%">Què en faig</th><th style="width:34px"></th></tr></thead><tbody>${d.lectures.map((l, i) => `<tr><td><input type="date" data-l="lectures" data-i="${i}" data-f="data" value="${E(l.data || "")}" style="border:0;background:none"></td><td>${ta("lectures", i, "qui", l.qui, "Nom")}</td><td>${ta("lectures", i, "versio", l.versio, "Guió v2")}</td><td>${ta("lectures", i, "notes", l.notes, "", 2)}</td><td>${ta("lectures", i, "accio", l.accio, "", 2)}</td><td><button class="x" data-k="treu" data-l="lectures" data-i="${i}" title="Treure">×</button></td></tr>`).join("")}</tbody></table></div>` : ""}
        <button class="b2" data-k="nova" data-l="lectures" style="margin-top:8px">+ Lectura</button></div>
      <div class="card"><h3>Convocatòries i ajudes</h3><p class="em" style="margin:0 0 8px">Què demana cada una i què ja tens llest. Les plantilles són orientatives: revisa sempre les bases d'aquell any.</p>
        ${d.convs.map((c, ci) => { const fets = (c.docs || []).filter(x => x.fet).length; return `<div class="dcv"><div class="ls"><input data-cv="${ci}" data-f="nom" value="${E(c.nom || "")}" style="flex:1;font-weight:700;min-width:200px"><input type="date" data-cv="${ci}" data-f="limit" value="${E(c.limit || "")}" style="width:auto" title="Data límit"><span class="em">${fets}/${(c.docs || []).length} llestos</span><button class="x" data-k="qcv" data-i="${ci}" title="Treure">×</button></div>
          ${(c.docs || []).map((x, xi) => `<div class="ls dck"><input type="checkbox" data-k="fet" data-c="${ci}" data-i="${xi}" ${x.fet ? "checked" : ""}><input data-dc="${ci}" data-i="${xi}" value="${E(x.nom || "")}" style="flex:1;${x.fet ? "text-decoration:line-through;color:var(--mut)" : ""}"><button class="x" data-k="qdoc" data-c="${ci}" data-i="${xi}" title="Treure">×</button></div>`).join("")}
          <button class="b2" data-k="ndoc" data-c="${ci}" style="margin-top:6px">+ Document</button></div>` }).join("")}
        <div class="ls" style="margin-top:12px"><select id="dv-pl" style="width:auto">${Object.keys(PLANT).map(k => `<option>${E(k)}</option>`).join("")}${cs.map(c => `<option value="conv:${c.id}">${E(c.titulo || "")} (laboratori o residència)</option>`).join("")}</select><button class="b2" data-k="ncv">+ Afegir convocatòria</button></div></div>
      <div class="card"><h3>Notes de desenvolupament</h3><textarea data-dn="notes" rows="6" placeholder="Idees, dubtes, escenes que falten…">${E(d.notes || "")}</textarea></div>`;
    el.querySelectorAll(".ctab textarea").forEach(alca);
  }
  // ---------- Registre de la propietat intel·lectual ----------
  const REG = ["Safe Creative", "Registre de la Propietat Intel·lectual", "WGA", "SGAE", "DAMA", "Altres"];
  const esReg = v => !!v.reg && !!(String(v.reg.on || "").trim() || String(v.reg.num || "").trim());
  const darreres = () => ["Guió", "Tractament"].map(t => d.versions.map((x, i) => [x, i]).filter(([x]) => (x.tipus || "Guió") === t && x.arxiu).sort((a, b) => (b[0].data || "").localeCompare(a[0].data || "") || b[1] - a[1])[0]).filter(Boolean);
  function avisReg() {
    const sense = darreres().filter(([x]) => !esReg(x)), fets = d.versions.filter(esReg);
    return (sense.length ? `<div class="dvav"><b>${sense.map(([x]) => `${E(x.tipus || "Guió")} ${E(x.versio || "")}`.trim()).join(" i ")}: ${sense.length > 1 ? "les darreres versions no estan registrades" : "la darrera versió no està registrada"}.</b> Abans d'enviar-la a una convocatòria o a algú que no coneixes, registra-la (Safe Creative, Registre de la Propietat Intel·lectual…) i apunta-ho aquí amb «Registre».</div>` : "")
      + (fets.length ? `<p class="em" style="margin:10px 0 0">Registrades: ${fets.map(x => E([`${x.tipus || "Guió"} ${x.versio || ""}`.trim(), x.reg.on, x.reg.num].filter(Boolean).join(" · "))).join("; ")}</p>` : "");
  }
  function regFitxa(i) {
    const v = d.versions[i]; if (!v) return; const r = v.reg || {};
    H.sheet(`<h2 style="margin-top:0;font-size:20px;text-transform:none;letter-spacing:0">Registre · ${E(`${v.tipus || "Guió"} ${v.versio || ""}`.trim())}</h2>
      <p class="em" style="margin-top:0">On l'has registrat, amb quin número i quan. Pots pujar-hi el certificat.</p>
      <label>On</label><div class="seg" style="flex-wrap:wrap;gap:6px">${REG.map(o => `<button class="t ${r.on === o ? "on" : ""}" data-rg="on" data-v="${E(o)}">${E(o)}</button>`).join("")}</div>
      <label>Número o codi de registre</label><input data-rgf="num" value="${E(r.num || "")}" placeholder="p. ex. 2512104567890">
      <label>Data</label><input type="date" data-rgf="data" value="${E(r.data || "")}">
      <label>Certificat</label>${r.cert ? `<div class="ls"><a class="ln" href="/api/archivo/${E(r.cert.id)}" target="_blank">${E(r.cert.nombre)}</a><button class="x" data-rg="qcert" title="Treure">×</button></div>` : `<label class="b2" style="cursor:pointer">Pujar el certificat<input type="file" accept=".pdf,image/*" data-rgup="1" hidden></label>`}
      <div class="sfoot">${esReg(v) || r.cert ? `<button class="del" data-rg="treu">Treure el registre</button>` : "<span></span>"}<button class="b" data-k="cerrar">Fet</button></div>`, () => pinta());
    regI = i;
  }
  let regI = -1;
  const hsh = document.getElementById("hsh");
  hsh.addEventListener("click", async e => {
    const b = e.target.closest("[data-rg]"); if (!b || !d || regI < 0) return; const v = d.versions[regI]; if (!v) return; const r = v.reg = v.reg || {};
    if (b.dataset.rg === "on") { r.on = r.on === b.dataset.v ? "" : b.dataset.v; if (r.on && !r.data) r.data = H.today(); save(); return regFitxa(regI) }
    if (b.dataset.rg === "qcert") { if (!await H.confirma("Treure el certificat?", { ok: "Treure" })) return; H.api("DELETE", "archivo/" + r.cert.id).catch(() => { }); delete r.cert; save(); return regFitxa(regI) }
    if (b.dataset.rg === "treu") { if (!await H.confirma("Treure el registre d'aquesta versió?", { ok: "Treure" })) return; if (r.cert) H.api("DELETE", "archivo/" + r.cert.id).catch(() => { }); delete v.reg; save(); H.cerrar() }
  });
  hsh.addEventListener("input", e => { const t = e.target; if (!t.dataset.rgf || !d || regI < 0 || !d.versions[regI]) return; const v = d.versions[regI]; v.reg = { ...(v.reg || {}), [t.dataset.rgf]: t.value }; save() });
  hsh.addEventListener("change", async e => {
    const t = e.target; if (!t.dataset.rgup || !t.files[0] || !d || regI < 0) return; const f = t.files[0], v = d.versions[regI]; if (!v) return;
    if (f.size > 95 * 1024 * 1024) return H.toast("Passa de 95 MB");
    try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f); v.reg = { ...(v.reg || {}), cert: a }; await H.put(d, 1); H.toast("Certificat pujat"); regFitxa(regI) } catch (er) { H.toast("No s'ha pogut pujar") }
  });

  // ---------- Comparar versions ----------
  const comparables = () => d.versions.map((x, i) => [x, i]).filter(([x]) => x.arxiu && /\.(pdf|fdx)$/i.test(x.arxiu.nombre || "")).sort((a, b) => (b[0].data || "").localeCompare(a[0].data || "") || b[1] - a[1]);
  const nomV = x => [`${x.tipus || "Guió"} ${x.versio || ""}`.trim(), x.data && new Date(x.data + "T12:00").toLocaleDateString("ca-ES", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ");
  // diff de Myers entre dues llistes: [{t:"="|"-"|"+", a, b}] (a, b: posicions); null si és massa gran
  function myers(A, B) {
    const n = A.length, m = B.length, max = n + m; if (max > 12000) return null;
    const off = max + 1, v = new Int32Array(2 * max + 3), tr = []; v[off + 1] = 0;
    for (let D = 0; D <= max; D++) {
      if (D > 2500) return null;
      tr.push(v.slice(off - D - 1, off + D + 2)); // només la franja [-D-1, D+1]: la memòria creix amb D², no amb D·(n+m)
      for (let k = -D; k <= D; k += 2) {
        let x = k === -D || (k !== D && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1, y = x - k;
        while (x < n && y < m && A[x] === B[y]) { x++; y++ }
        v[off + k] = x;
        if (x >= n && y >= m) {
          const ops = []; let X = n, Y = m;
          for (let d2 = tr.length - 1; d2 >= 0; d2--) {
            const w = tr[d2], o2 = d2 + 1, kk = X - Y, pk = kk === -d2 || (kk !== d2 && w[o2 + kk - 1] < w[o2 + kk + 1]) ? kk + 1 : kk - 1, px = w[o2 + pk], py = px - pk;
            while (X > px && Y > py) { ops.push({ t: "=", a: X - 1, b: Y - 1 }); X--; Y-- }
            if (d2 > 0) { if (X === px) ops.push({ t: "+", b: Y - 1 }); else ops.push({ t: "-", a: X - 1 }) }
            X = px; Y = py;
          }
          return ops.reverse();
        }
      }
    }
    return null;
  }
  const nt = s => String(s || "").replace(/\s+/g, " ").trim();
  const clau = e => nt([e.intext, e.set, e.moment].join(" ")).toUpperCase();
  const linies = e => (e.text || []).slice(1).map(l => nt(l[1])).filter(Boolean);
  const sembla = (a, b) => { const A = new Set(a), B = new Set(b); if (!A.size && !B.size) return 1; let c = 0; A.forEach(x => { if (B.has(x)) c++ }); return c / Math.max(A.size, B.size) };
  // diff de línies (si és massa gran: tot fora i tot dins)
  const difL = (a, b) => myers(a, b) || [...a.map((_, i) => ({ t: "-", a: i })), ...b.map((_, i) => ({ t: "+", b: i }))];
  async function arxiu(x) { const r = await fetch("/api/archivo/" + x.arxiu.id); if (!r.ok) throw new Error("arxiu"); const bl = await r.blob(); return new File([bl], x.arxiu.nombre || "guio.pdf", { type: bl.type }) }
  let cmpA = -1, cmpB = -1;
  function compara() {
    const l = comparables(); if (l.length < 2) return H.toast("Calen dues versions amb el PDF o el Final Draft pujat");
    if (!l.some(([, i]) => i === cmpB)) cmpB = l[0][1];
    if (!l.some(([, i]) => i === cmpA) || cmpA === cmpB) { const b = d.versions[cmpB], ant = l.find(([x, i]) => i !== cmpB && (x.tipus || "Guió") === (b.tipus || "Guió") && (x.data || "") <= (b.data || "")) || l.find(([, i]) => i !== cmpB); cmpA = ant[1] }
    const sel = (k, v) => `<select data-cmp="${k}" style="width:100%">${l.map(([x, i]) => `<option value="${i}" ${i === v ? "selected" : ""}>${E(nomV(x))}</option>`).join("")}</select>`;
    H.sheet(`<h2 style="margin-top:0;font-size:20px;text-transform:none;letter-spacing:0">Comparar versions</h2>
      <div class="ls" style="gap:12px;align-items:flex-end"><div style="flex:1;min-width:200px"><label>Abans</label>${sel("a", cmpA)}</div><div style="flex:1;min-width:200px"><label>Després</label>${sel("b", cmpB)}</div><button class="b" data-cmpk="fes">Comparar</button></div>
      <div id="cmpres" style="margin-top:14px"></div>`);
  }
  hsh.addEventListener("change", e => { const t = e.target; if (!t.dataset.cmp) return; if (t.dataset.cmp === "a") cmpA = +t.value; else cmpB = +t.value });
  hsh.addEventListener("click", async e => {
    const b = e.target.closest("[data-cmpk]"); if (!b || !d) return;
    const box = document.getElementById("cmpres"); if (!box) return;
    if (cmpA === cmpB) { box.innerHTML = `<p class="em">Tria dues versions diferents.</p>`; return }
    const A = d.versions[cmpA], B = d.versions[cmpB]; if (!A || !B || !A.arxiu || !B.arxiu) return;
    b.disabled = true; box.innerHTML = `<p class="em">Llegint les dues versions…</p>`;
    try { box.innerHTML = await informe(A, B) } catch (er) { box.innerHTML = `<p class="em">No he pogut llegir ${er && er.v ? E(nomV(er.v)) : "un dels arxius"}. Comprova que sigui un PDF amb text (no escanejat) o un Final Draft.</p>` }
    b.disabled = false;
  });
  async function llegeix(x) { try { const pags = await DESG.llegeix(await arxiu(x)); return { pags, esc: DESG.desglossa(pags) } } catch (er) { throw { v: x } } }
  async function informe(A, B) {
    const [a, b] = await Promise.all([llegeix(A), llegeix(B)]);
    const pg = `${A.pag || a.pags.length} → ${B.pag || b.pags.length} pàgines`;
    const lin = (t, s) => `<div class="dfl df${t === "+" ? "a" : t === "-" ? "d" : "c"}">${t === "=" ? "" : t === "+" ? "+ " : "− "}${E(s)}</div>`;
    // trossos amb canvis i una línia de context
    const hunks = (ops, la, lb) => { const out = []; ops.forEach((o, i) => { const prop = ops.slice(Math.max(0, i - 1), i + 2).some(q => q.t !== "="); if (o.t !== "=" || prop) out.push(o.t === "+" ? lin("+", lb[o.b]) : o.t === "-" ? lin("-", la[o.a]) : lin("=", la[o.a])); else if (out.length && out.at(-1) !== "…") out.push("…") }); return out.map(x => x === "…" ? `<div class="dfl dfs">…</div>` : x).join("") };
    if (!a.esc.length || !b.esc.length) { // sense escenes (tractament, sinopsi…): per paràgrafs
      const par = r => { const o = []; let cur = ""; r.pags.forEach(p => p.ls.forEach((l, i) => { const ant = p.ls[i - 1]; if (ant && ant.y - l.y > 20 && cur) { o.push(cur); cur = "" } cur = cur ? cur + " " + l.s : l.s })); if (cur) o.push(cur); return o.map(nt).filter(Boolean) };
      const pa = par(a), pb = par(b), ops = difL(pa, pb), nA = ops.filter(o => o.t === "+").length, nD = ops.filter(o => o.t === "-").length;
      return `<div class="kpi" style="grid-template-columns:repeat(3,1fr)"><div><b>${pg.split(" ")[0]} → ${pg.split(" ")[2]}</b><small>pàgines</small></div><div><b>${nA}</b><small>paràgrafs nous o canviats</small></div><div><b>${nD}</b><small>paràgrafs trets o canviats</small></div></div>
        ${nA || nD ? `<div class="dfbox">${hunks(ops, pa, pb)}</div>` : `<p class="em">El text és igual.</p>`}`;
    }
    const ka = a.esc.map(clau), kb = b.esc.map(clau), ops = difL(ka, kb), res = [];
    // escenes amb la mateixa capçalera: es comparen; les que sobren a banda i banda s'aparellen si el text s'assembla
    let i = 0;
    while (i < ops.length) {
      if (ops[i].t === "=") { res.push({ ea: a.esc[ops[i].a], eb: b.esc[ops[i].b] }); i++; continue }
      const del = [], add = []; while (i < ops.length && ops[i].t !== "=") { (ops[i].t === "-" ? del : add).push(ops[i]); i++ }
      const usat = new Set();
      del.forEach(o => { const ea = a.esc[o.a]; let mil = null, s0 = .5; add.forEach(q => { if (usat.has(q.b)) return; const s = sembla(linies(ea), linies(b.esc[q.b])); if (s >= s0) { s0 = s; mil = q } }); if (mil) { usat.add(mil.b); res.push({ ea, eb: b.esc[mil.b], cap: 1 }) } else res.push({ ea }) });
      add.filter(q => !usat.has(q.b)).forEach(q => res.push({ eb: b.esc[q.b] }));
    }
    let nNou = 0, nFora = 0, nCanvi = 0, nIgual = 0, tA = 0, tD = 0;
    const cos = res.map(r => {
      const cp = e => E(`${e.num ? e.num + ". " : ""}${e.intext ? e.intext + ". " : ""}${e.set || ""}${e.moment ? " – " + e.moment : ""}`.trim());
      if (!r.ea) { nNou++; tA += linies(r.eb).length; return `<details class="dfe"><summary><i class="dot" style="background:#30b27a"></i><b>${cp(r.eb)}</b><small>Escena nova</small></summary><div class="dfbox">${linies(r.eb).map(s => lin("+", s)).join("")}</div></details>` }
      if (!r.eb) { nFora++; tD += linies(r.ea).length; return `<details class="dfe"><summary><i class="dot" style="background:#ff3b30"></i><b>${cp(r.ea)}</b><small>Ja no hi és</small></summary><div class="dfbox">${linies(r.ea).map(s => lin("-", s)).join("")}</div></details>` }
      const la = linies(r.ea), lb = linies(r.eb), o = difL(la, lb), na = o.filter(x => x.t === "+").length, nd = o.filter(x => x.t === "-").length;
      if (!na && !nd && !r.cap) { nIgual++; return "" }
      nCanvi++; tA += na; tD += nd;
      return `<details class="dfe"><summary><i class="dot" style="background:#ff9f0a"></i><b>${cp(r.eb)}</b><small>${[r.cap && `abans: ${cp(r.ea)}`, na && `+${na}`, nd && `−${nd}`].filter(Boolean).join(" · ")} ${na || nd ? (na + nd === 1 ? "línia" : "línies") : ""}</small></summary>${na || nd ? `<div class="dfbox">${hunks(o, la, lb)}</div>` : `<p class="em" style="margin:6px 0">Només ha canviat la capçalera.</p>`}</details>`;
    }).join("");
    return `<div class="kpi" style="grid-template-columns:repeat(4,1fr)"><div><b>${nNou}</b><small>noves</small></div><div><b>${nFora}</b><small>tretes</small></div><div><b>${nCanvi}</b><small>canviades</small></div><div><b>${nIgual}</b><small>iguals</small></div></div>
      <p class="em" style="margin:10px 0">${pg} · ${a.esc.length} → ${b.esc.length} escenes · ${tA} ${tA === 1 ? "línia nova o reescrita" : "línies noves o reescrites"}, ${tD} ${tD === 1 ? "treta o reescrita" : "tretes o reescrites"}. Clica una escena per veure-hi els canvis.</p>
      ${cos || `<p class="em">Les escenes i el text són iguals.</p>`}`;
  }

  // ---------- Tractament (llargs i curts): darrera versió en PDF i el text, que es pot escriure aquí ----------
  const trs = () => d.versions.map((x, i) => [x, i]).filter(([x]) => x.tipus === "Tractament").sort((a, b) => (b[0].data || "").localeCompare(a[0].data || "") || b[1] - a[1]).map(x => x[0]);
  function tractament() {
    const l = trs(), u = l.find(x => x.arxiu);
    return `<div class="card"><h3>Tractament</h3>
      ${u ? `<div class="r" style="padding:4px 0"><i class="dot" style="background:var(--ink)"></i><a class="g" href="/api/archivo/${E(u.arxiu.id)}" target="_blank" style="color:inherit;text-decoration:none"><b>PDF ${E(u.versio || "")}</b><small>${E([u.data && H.fecha(u.data), u.pag && u.pag + " pàg.", u.arxiu.nombre].filter(Boolean).join(" · "))}</small></a></div>` : ""}
      <label style="margin-top:${u ? 10 : 0}px">Text del tractament</label><textarea data-dn="tractament" rows="${(d.tractament || "").length > 400 ? 14 : 6}" placeholder="Escriu-lo aquí o puja'n el PDF. Cada PDF queda com una versió nova a la llista de sota.">${E(d.tractament || "")}</textarea>
      <div class="ls" style="margin-top:10px"><label class="b2" style="cursor:pointer">${u ? "Pujar una versió nova (PDF o Word)" : "Pujar el tractament (PDF o Word)"}<input type="file" accept=".pdf,application/pdf,.doc,.docx,.pages" data-k="trup" hidden></label>${l.length > 1 ? `<small class="em">${l.length} versions</small>` : ""}</div></div>`;
  }
  const alca = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px" };
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k, i = +b.dataset.i;
    if (k === "obre") return obre(b.dataset.id);
    if (!d) return;
    if (k === "torna") return lista();
    if (k === "proj") return H.abrir("proyecto", p.id);
    if (k === "nova") { d[b.dataset.l].push(b.dataset.l === "versions" ? { tipus: "Guió", data: H.today(), versio: "", canvis: "" } : { data: H.today(), qui: "", versio: "", notes: "", accio: "" }); save(); pinta() }
    if (k === "reg") return regFitxa(i);
    if (k === "compara") return compara();
    if (k === "treu" && await H.confirma("Treure aquesta fila?")) { const v = d[b.dataset.l][i]; if (v && v.arxiu) H.api("DELETE", "archivo/" + v.arxiu.id).catch(() => {}); if (v && v.reg && v.reg.cert) H.api("DELETE", "archivo/" + v.reg.cert.id).catch(() => {}); d[b.dataset.l].splice(i, 1); save(); pinta() }
    if (k === "qarx" && await H.confirma("Treure l'arxiu d'aquesta versió?")) { H.api("DELETE", "archivo/" + d.versions[i].arxiu.id).catch(() => {}); delete d.versions[i].arxiu; delete d.versions[i].pag; save(); pinta() }
    if (k === "ncv") {
      const v = document.getElementById("dv-pl").value;
      if (v.startsWith("conv:")) { const c = (await H.col("convocatoria")).find(x => x.id === v.slice(5)); d.convs.push({ nom: c.titulo || "", limit: c.limite || "", docs: PLANT["Laboratori o residència (genèric)"].map(n => ({ nom: n, fet: false })) }) }
      else d.convs.push({ nom: v === "Llista en blanc" ? "" : v, limit: "", docs: PLANT[v].map(n => ({ nom: n, fet: false })) });
      save(); pinta();
    }
    if (k === "qcv" && await H.confirma("Treure aquesta convocatòria i la seva llista?")) { d.convs.splice(i, 1); save(); pinta() }
    if (k === "ndoc") { d.convs[+b.dataset.c].docs.push({ nom: "", fet: false }); save(); await pinta(); const l = el.querySelectorAll(`[data-dc="${b.dataset.c}"]`); l.length && l[l.length - 1].focus() }
    if (k === "qdoc") { d.convs[+b.dataset.c].docs.splice(i, 1); save(); pinta() }
    if (k === "fet") { d.convs[+b.dataset.c].docs[i].fet = b.checked; save(); pinta() }
  });
  el.addEventListener("input", e => {
    const t = e.target; if (!d) return;
    if (t.dataset.l && t.dataset.f) { d[t.dataset.l][+t.dataset.i][t.dataset.f] = t.value; if (t.tagName === "TEXTAREA") alca(t); save() }
    if (t.dataset.cv) { d.convs[+t.dataset.cv][t.dataset.f] = t.value; save() }
    if (t.dataset.dc) { d.convs[+t.dataset.dc].docs[+t.dataset.i].nom = t.value; save() }
    if (t.dataset.dn) { d[t.dataset.dn] = t.value; save() }
  });
  el.addEventListener("change", async e => {
    const t = e.target; if (!d) return;
    if (t.tagName === "SELECT" && t.dataset.l) { d[t.dataset.l][+t.dataset.i][t.dataset.f] = t.value; save() }
    if ((t.dataset.k === "arx" || t.dataset.k === "trup") && t.files[0]) {
      const f = t.files[0]; t.value = ""; if (f.size > 95 * 1024 * 1024) return H.toast("Passa de 95 MB");
      H.toast("Pujant " + f.name + "…");
      // tractament nou: una versió de tipus Tractament (número del nom de l'arxiu o el següent)
      if (t.dataset.k === "trup") { const n = (f.name.match(/(?:^|[^a-z])v(?:ersi[oó]n?)?\s*\.?\s*(\d+)/i) || [])[1]; d.versions.push({ tipus: "Tractament", data: H.today(), versio: "v" + (n || trs().length + 1), canvis: "" }) }
      const v = t.dataset.k === "trup" ? d.versions[d.versions.length - 1] : d.versions[+t.dataset.i];
      try { v.arxiu = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f) } catch (er) { if (t.dataset.k === "trup") d.versions.pop(); return H.toast("No s'ha pogut pujar") }
      // si és un PDF, compta les pàgines i, si és el guió, les apunta al progrés d'escriptura (Avui)
      if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
        try { const pdfjs = await import("/vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs"; v.pag = (await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise).numPages } catch (er) { }
        if (v.pag && (v.tipus || "Guió") === "Guió") {
          const es = (await H.col("ajust")).find(x => x.id === "ajust:escriptura") || { id: "ajust:escriptura", log: [] }, dia = v.data || H.today();
          es.log = (es.log || []).filter(x => !(x.proj === p.id && x.d === dia)).concat({ proj: p.id, d: dia, p: v.pag, versio: v.versio || "" }); H.put(es, 1);
        }
      }
      save(); pinta(); H.toast(v.pag ? `Pujat · ${v.pag} pàgines` : "Pujat");
      const darrera = d.versions.map((x, i) => [x, i]).filter(([x]) => (x.tipus || "Guió") === "Guió" && x.arxiu).sort((a, b) => (b[0].data || "").localeCompare(a[0].data || "") || b[1] - a[1]).map(x => x[0])[0];
      if ((v.tipus || "Guió") === "Guió" && darrera === v && window.DESG) DESG.desdePDF(f, p.id, (p.titulo || "Guió") + (v.versio ? " " + v.versio : "")).then(r => H.toast(r.d.escenes.length + " escenes desglossades")).catch(er => H.toast(er && /capçaleres/.test(er.message) ? "No he trobat les capçaleres d'escena (INT./EXT.) per desglossar-lo" : "No s'ha pogut desglossar el guió"))
    }
  });
  window.addEventListener("hub-sec", e => { if (e.detail !== "desenvolupament") return; if (p && H.pj() && p.id === H.pj()) return obre(p.id); lista() });
  window.DEV = { obre };
  if (!el.hidden) lista();
})();
