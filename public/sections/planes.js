// Planes de rodaje: se generan desde un guion técnico (agrupados por set, eje y escala, con horas, cambios de set, comida y wrap)
// y luego se ajustan a mano: arrastrar filas, cambiar duraciones, mover entre jornadas, marcar planos rodados.
(() => {
  const { E, escColor, escNorm, ORDEN_ESC, BANDA, FILA, aMin, aHora, uid } = R, el = document.getElementById("s-planes");
  const COLS = [
    { k: "esc", l: "Esc.", w: 48 }, { k: "num", l: "Pl.", w: 44 }, { k: "escala", l: "Escala", w: 64, t: "escala" }, { k: "angulo", l: "Ang. vertical", w: 112 }, { k: "posicion", l: "Ang. horitzontal", w: 124 },
    { k: "desc", l: "Descripció", w: 240 }, { k: "mov", l: "Mov. càmera", w: 90 }, { k: "personajes", l: "Personatges", w: 116 }, { k: "vestuario", l: "Vestuari", w: 90 },
    { k: "notas", l: "FX / notes", w: 170 }, { k: "dur", l: "Durada (min)", w: 72, t: "dur" }, { k: "img", l: "Ref.", w: 120, t: "img" }
  ];
  // «Durada»: en minuts (temps de rodatge, mou l'horari) o, si es tria (seg), la durada del pla en segons (`f.seg`) i el temps de rodatge en una columna estreta
  const cols = () => doc && doc.durU === "seg" ? COLS.flatMap(c => c.k === "dur" ? [{ k: "seg", l: "Durada (seg)", w: 64, t: "seg" }, { k: "dur", l: "Rodatge (min)", w: 64, t: "dur" }] : [c]) : COLS;
  const BANDAS = { set: "SET", proceso: "PROCÉS", comida: "DINAR", wrap: "WRAP" };
  const DEF_ESC = "GPG 45, PG 40, PS 35, PA 30, PM 30, PMC 25, PP 20, PPP 15, PD 15";
  let doc = null, dia = 0, GTS = [];
  // localització d'una banda de SET (la triada o la dels plans del GT que té a sota)
  const lset = (f, d) => LOC.setLoc(f, d || doc.dias.find(j => j.filas.includes(f)) || D(), doc, GTS);
  const save = () => H.put(doc);
  const normDias = dias => dias.forEach(d => d.filas.forEach(f => { if (f.tipo === "plano") [f.esc, f.num] = R.plNorm(f.esc, f.num) }));
  const D = () => doc.dias[dia];

  // ---------- horas ----------
  // Cada fila empieza cuando acaba la anterior (o a su hora fija si la tiene). Las bandas de SET no consumen tiempo.
  function horas(d) {
    let t = aMin(d.ready) ?? 540; const out = [];
    for (const f of d.filas) {
      if (f.fija && aMin(f.fija) != null) t = aMin(f.fija);
      const usa = ["plano", "proceso", "comida"].includes(f.tipo), ini = t, fin = usa ? t + (+f.dur || 0) : t;
      out.push({ ini, fin }); t = fin;
    }
    return out;
  }
  // Bloques horarios (columna HORARIO): de banda a banda
  function bloques(d, hs) {
    const b = {}; let ini = null, idx = null;
    d.filas.forEach((f, i) => {
      if (f.tipo !== "plano") { idx = null; return }
      if (idx == null) { idx = i; b[i] = { n: 0, ini: hs[i].ini, fin: hs[i].fin } }
      b[idx].n++; b[idx].fin = hs[i].fin;
    });
    return b;
  }

  // ---------- generador desde guion técnico ----------
  async function generar(gtId) {
    const gs = (await H.col("gt")).filter(g => g.id === gtId || H.dePj(g));
    H.sheet(`<h2 style="margin-top:0;font-size:20px;color:#000;text-transform:none;letter-spacing:0">Crear pla de rodatge</h2>
      <p class="em" style="margin-top:0">Ordeno els plans per set, després per eix de càmera (angulació/posició) i de pla obert a tancat, reparteixo les jornades i hi afegeixo canvis de set, dinar i wrap. Després pots ajustar-ho tot a mà.</p>
      <label>Guió tècnic</label><select id="g-gt">${gs.map(g => `<option value="${g.id}" ${g.id === gtId ? "selected" : ""}>${E(g.titulo || "Sense títol")}</option>`).join("")}</select>
      <div class="g2"><div><label>Data 1a jornada</label><input type="date" id="g-fecha" value="${H.today()}"></div><div><label>Crew call</label><input type="time" id="g-call" value="08:00"></div>
      <div><label>Ready to shoot</label><input type="time" id="g-ready" value="09:00"></div><div><label>Hores de rodatge per jornada</label><input type="number" id="g-horas" value="${(doc && +doc.horas) || 10}" step="0.5"></div>
      <div><label>Dinar a les</label><input type="time" id="g-comida" value="14:00"></div><div><label>Durada del dinar (min)</label><input type="number" id="g-comdur" value="60"></div>
      <div><label>Canvi de set / muntatge (min)</label><input type="number" id="g-cambio" value="30"></div><div><label>Ordre</label><select id="g-orden"><option value="smart">Set → eix → obert a tancat</option><option value="guion">Ordre del guió</option></select></div></div>
      <label>Minuts per pla si el guió no ho indica</label><input id="g-min" value="${DEF_ESC}">
      <label class="ck" style="margin-top:12px"><input type="checkbox" id="g-hechos"> Incloure plans ja marcats com a fets</label>
      <button class="b" data-k="gen" style="margin-top:16px">Crear pla</button>`);
  }
  function construir(gt, o) {
    const mins = {}; o.min.split(",").forEach(x => { const m = x.trim().match(/^(\S+)\s+(\d+)/); if (m) mins[escNorm(m[1])] = +m[2] });
    let idx = 0; const shots = [];
    gt.escenas.forEach(e => e.planos.forEach(p => { if (p.ok && !o.hechos) return; shots.push({ p, e, i: idx++, set: (p.set || e.lugar || "Sense set").trim(), eje: String(p.posicion || p.angulo || "").toLowerCase().trim(), dur: +p.dur || mins[escNorm(p.escala)] || 20 }) }));
    const sets = []; shots.forEach(s => { let g = sets.find(x => x.n.toLowerCase() === s.set.toLowerCase()); if (!g) sets.push(g = { n: s.set, l: [] }); g.l.push(s) });
    if (o.orden === "smart") sets.forEach(g => { const ejes = [...new Set(g.l.map(s => s.eje))]; g.l.sort((a, b) => ejes.indexOf(a.eje) - ejes.indexOf(b.eje) || (ORDEN_ESC.indexOf(escNorm(a.p.escala)) + 1 || 99) - (ORDEN_ESC.indexOf(escNorm(b.p.escala)) + 1 || 99) || a.i - b.i) });
    if (o.orden === "guion") { sets.length = 0; shots.forEach(s => { const u = sets.at(-1); if (u && u.n === s.set) u.l.push(s); else sets.push({ n: s.set, l: [s] }) }) }
    const largo = o.horas * 60, ready = aMin(o.ready), comida = aMin(o.comida), dias = [];
    let d, t, comido;
    const nuevoDia = () => { d = { id: uid(), fecha: o.fecha ? H.addDays(o.fecha, dias.length) : "", calls: `${o.call} Crew call`, ready: o.ready, filas: [] }; dias.push(d); t = ready; comido = false };
    const fila = (tipo, x) => { if (tipo !== "comida" && !comido && t >= comida && t > ready) { d.filas.push({ id: uid(), tipo: "comida", texto: "DINAR", dur: o.comdur }); t += o.comdur; comido = true } d.filas.push({ id: uid(), tipo, ...x }); if (["plano", "proceso", "comida"].includes(tipo)) t += +x.dur || 0 };
    nuevoDia();
    for (const g of sets) {
      const tot = g.l.reduce((a, s) => a + s.dur, 0) + (d.filas.length ? o.cambio : 0) + (comido ? 0 : o.comdur);
      const hay = d.filas.some(f => f.tipo === "plano"), cabe1 = t - ready + o.cambio + g.l[0].dur <= largo;
      if (hay && ((t - ready + tot > largo && tot <= largo) || !cabe1)) { fila("wrap", { texto: "WRAP" }); nuevoDia() }
      fila("set", { texto: g.n });
      if (d.filas.length > 1) fila("proceso", { texto: "Canvi de set / muntatge", dur: o.cambio });
      for (const s of g.l) {
        if (t - ready + s.dur > largo && d.filas.some(f => f.tipo === "plano")) { fila("wrap", { texto: "WRAP" }); nuevoDia(); fila("set", { texto: g.n + " (continuació)" }) }
        const p = s.p; fila("plano", { ref: p.id, num: p.num || "", esc: s.e.num || "", escala: p.escala || "", angulo: p.angulo || "", posicion: p.posicion || "", desc: [p.desc, p.accion].filter(Boolean).join("\n"), mov: p.mov || "", personajes: p.sujeto || "", notas: [p.notas, p.fps && p.fps + " fps", p.lente, p.soporte].filter(Boolean).join(" · "), dur: s.dur, img: p.img || "", imgSb: p.imgSb ? 1 : 0 });
      }
    }
    fila("wrap", { texto: "WRAP" });
    return dias;
  }

  // ---------- lista ----------
  let ver = 0;
  let sol = null; // id del pla obert directament perquè és l'únic del projecte
  async function lista(totes) {
    doc = null; const v = ++ver;
    const ls = (await H.col("pdr")).filter(H.dePj);
    if (v !== ver) return;
    // dins un projecte amb un sol pla de rodatge: s'obre directament (la llista surt amb «+ Un altre»)
    if (!totes && H.pj() && H.pj() !== "-" && ls.length === 1) { sol = ls[0].id; return abrir(sol) }
    el.innerHTML = `<div class="bar"><span style="flex:1"></span><button class="b2" data-k="importar">Importar PDF, Excel o Google Sheets</button><button class="b2" data-k="vacio">+ Pla buit</button><button class="b" data-k="desdegt">+ Crear des d'un guió tècnic</button></div><div class="hl">` +
      (ls.length ? ls.slice().sort((a, b) => (b.dias[0]?.fecha || "").localeCompare(a.dias[0]?.fecha || "")).map(p => { const pl = p.dias.flatMap(d => d.filas.filter(f => f.tipo === "plano")); return `<div class="r" data-k="abre" data-id="${p.id}"><i class="dot" style="background:${BANDA.set}"></i><div class="g"><b>${E(p.titulo || "Sense títol")}</b><small>${E([p.dias.length + (p.dias.length > 1 ? " jornades" : " jornada"), p.dias[0]?.fecha && H.fecha(p.dias[0].fecha), pl.length + (pl.length === 1 ? " pla" : " plans"), pl.filter(f => f.rodado).length + (pl.filter(f => f.rodado).length === 1 ? " rodat" : " rodats")].filter(Boolean).join(" · "))}</small></div></div>` }).join("")
        : `<p class="em">Encara no hi ha plans de rodatge. Crea'l des d'un guió tècnic i s'ordena sol.</p>`) + `</div>`;
  }

  // ---------- editor ----------
  async function abrir(id) {
    ++ver; doc = (await H.col("pdr")).find(x => x.id === id); dia = 0; if (!doc) return;
    // «4.3» al número de pla = escena 4, pla 3
    let canvi = 0; doc.dias.forEach(d => d.filas.forEach(f => { if (f.tipo !== "plano") return; const [e, n] = R.plNorm(f.esc, f.num); if (e !== String(f.esc ?? "").trim() || n !== String(f.num ?? "").trim()) { f.esc = e; f.num = n; canvi = 1 } }));
    if (!doc.titulo && doc.proyecto) { const t = await R.projTitol(doc.proyecto); if (t) { doc.titulo = t; canvi = 1 } }
    if (canvi) save(); try { [GTS] = await Promise.all([H.col("gt"), LOC.carrega()]) } catch (e) { } pintar() }
  function pintar() {
    R.persTanca(); readyOld = D().ready || "";
    if (!GTS.length && doc && doc.gt) H.col("gt").then(l => { if (l.length && !GTS.length && doc) { GTS = l; pintar() } }).catch(() => { });
    const d = D(), hs = horas(d), bl = bloques(d, hs), pl = d.filas.filter(f => f.tipo === "plano"), CS = cols();
    const fin = hs.length ? hs.at(-1).fin : aMin(d.ready);
    el.innerHTML = `<div class="bar tb"><button class="b2" data-k="volver"${sol === doc.id && doc.proyecto === H.pj() ? ` title="Importar o crear un altre pla de rodatge">+ Un altre` : `>← Plans de rodatge`}</button><input data-d="titulo" value="${E(doc.titulo || "")}" placeholder="Títol" style="max-width:300px;font-weight:700"><input data-d="ad" value="${E(doc.ad || "")}" placeholder="AD i telèfon" style="max-width:240px"><label class="hj" title="Hores de rodatge per jornada: el resum es posa en vermell si una jornada en passa"><input data-d="horas" type="number" min="1" step="0.5" value="${E(doc.horas || "")}" placeholder="10" style="width:72px">h per jornada</label><span style="flex:1"></span>${R.fullBtn()}</div>
      ${doc.font ? `<p class="em" style="margin:-4px 0 8px">Importat de ${doc.font.id ? `<a href="#" data-k="fontv">«${E(doc.font.nombre || "arxiu")}»</a>` : doc.font.url ? `<a href="${E(doc.font.url)}" target="_blank" rel="noopener">Google Sheets ↗</a>` : "un arxiu"}${doc.font.data ? " · " + H.fecha(doc.font.data) : ""}</p>` : ""}
      <div class="bar tb"><button class="b" data-k="cit">Full de citació</button><button class="b2" data-k="gral">Pla general</button>${doc.gt ? `<button class="b2" data-k="regen">Regenerar des del guió</button>` : `<button class="b2" data-k="nova">${doc.font ? "Actualitzar amb una versió nova" : "Importar una versió nova"}</button>`}<span style="flex:1"></span><button class="b2" data-k="colors">Colors</button>${R.selLang()}<button class="b2" data-k="pdf">PDF</button><button class="b2" data-k="xls">Excel</button></div>
      <div class="tabs">${doc.dias.map((x, i) => { const n = x.filas.filter(f => f.tipo === "plano").length; return `<button class="t ${i === dia ? "on" : ""}" data-k="dia" data-i="${i}">Jornada ${i + 1}<small>${x.fecha ? " " + H.fecha(x.fecha) : ""}</small><small class="n">${n} ${n === 1 ? "pla" : "plans"}${x.lugar ? " · " + E(x.lugar.split(",")[0]) : ""}</small></button>` }).join("")}<button class="t" data-k="adddia">+ Jornada</button></div>
      <div class="dhead2"><div><label>Data</label><input type="date" data-j="fecha" value="${E(d.fecha || "")}"></div><div><label>Ready to shoot</label><input type="time" data-j="ready" value="${E(d.ready || "09:00")}"></div>
      <div><label>Localització / adreça</label><div class="pdlg"><input data-j="lugar" value="${E(d.lugar || "")}" placeholder="Nom, adreça o enllaç de Maps"><button class="b2 pdlb" data-k="lugtria" title="Buscar el lloc a Maps o triar-lo de Localitzacions">📍</button></div>${d.lugarUrl ? `<div class="pdlu"><a class="rlink" href="${E(d.lugarUrl)}" target="_blank" rel="noopener">${E(d.lugar || "Obrir a Maps")}</a> ↗<button class="lcx" data-k="lugx" title="Treure l'enllaç">×</button></div>` : ""}</div><div><label>Citacions (una per línia)</label>${(() => { const lk = /\]\(https?:/.test(d.calls || ""); return `<textarea data-j="calls" rows="${Math.max(1, (d.calls || "").split("\n").length)}"${lk ? " hidden" : ""} title="Per posar un enllaç: [text](https://…)">${E(d.calls || "")}</textarea>${lk ? `<div class="pdcv" data-k="pdcv" title="Toca per editar">${(d.calls || "").split("\n").map(l => `<div>${R.enllacHTML(l) || "&nbsp;"}</div>`).join("")}</div>` : ""}` })()}</div></div>
      ${(() => { const ls = [...new Set(d.filas.filter(f => f.tipo === "set").map(f => lset(f, d)).filter(Boolean))].map(LOC.get).filter(Boolean); return ls.length ? `<div class="pdlocs"><span class="em" style="margin:0">Localitzacions</span>${ls.map(l => `<button class="lcbt" data-k="lfitxa" data-id="${l.id}" title="${E(l.adreca || "")}">${LOC.chip(l.id)}</button><a class="pdlm" href="${E(LOC.gmaps(l))}" target="_blank" rel="noopener" title="Obrir a Google Maps">Maps ↗</a>`).join("")}</div>` : "" })()}
      ${resum(d, pl, fin)}${(() => { const c = capInfo(d); return `<div class="pdcap">${c.ini != null ? `<span>Horari <b>${aHora(c.ini)} a ${aHora(c.fi)}</b>${c.h ? ` (${c.h})` : ""}</span>` : ""}${c.res ? `<span>Es roda ${E(c.res)}</span>` : ""}</div>` })()}
      <div class="shw"><table class="gt pdr" style="table-layout:fixed;width:${70 + 96 + 92 + CS.reduce((x, c) => x + c.w, 0) + 80}px"><colgroup><col style="width:70px"><col style="width:96px"><col style="width:92px">${CS.map(c => `<col style="width:${c.w}px">`).join("")}<col style="width:80px"></colgroup><thead><tr><th></th><th>Horari</th><th>Hora</th>${CS.map(c => `<th>${c.t === "seg" || (c.t === "dur" && doc.durU !== "seg") ? `<button class="dunit" data-k="dunit" title="Canviar entre minuts de rodatge i segons de durada del pla">${c.l}</button>` : c.l}</th>`).join("")}<th></th></tr></thead><tbody>` +
      d.filas.map((f, i) => {
        const h = hs[i], mano = `<td class="hdc"><span class="hd" draggable="true" data-drag="${i}">⋮⋮</span>${f.tipo === "plano" ? `<input type="checkbox" data-k="rod" data-i="${i}" ${f.rodado ? "checked" : ""} title="Rodat"><i class="cdot${f.color ? " on" : ""}" data-k="color" data-i="${i}" style="background:${FILA[f.color] || "#fff"}"></i>` : ""}</td>`;
        const acc = `<td class="acc"><select data-k="mover" data-i="${i}" title="Moure a una altra jornada"><option>→</option>${doc.dias.map((x, j) => j === dia ? "" : `<option value="${j}">J${j + 1}</option>`).join("")}</select><button data-k="del" data-i="${i}" title="Esborrar">×</button></td>`;
        if (f.tipo !== "plano") {
          const c = BANDA[f.tipo] || "#eee", dur = ["proceso", "comida"].includes(f.tipo);
          return `<tr class="pr band" data-i="${i}" style="background:${c};${f.tipo === "wrap" ? "color:#fff" : ""}">${mano}<td colspan="2" class="hora">${f.tipo === "set" ? "" : aHora(h.ini) + (dur ? " – " + aHora(h.fin) : "")}</td><td colspan="${CS.length - 2}">${f.tipo === "set" ? `<div class="pdset">` : ""}<input class="cel bt" data-i="${i}" data-f="texto" value="${E(f.texto || "")}" placeholder="${BANDAS[f.tipo]}" style="${f.tipo === "set" ? "text-align:center;font-weight:700" : "font-weight:600"}">${f.tipo === "set" ? (() => { const sg = !lset(f, d) && LOC.suggereix(f.texto, doc.proyecto); return sg ? `<button class="lcbt" data-k="sloc" data-i="${i}" data-sug="${sg.id}" title="Clica per vincular-la (té el mateix nom que el set)"><span class="lcchip sug">📍 ${E(sg.nom)}?</span></button></div>` : `<button class="lcbt" data-k="sloc" data-i="${i}" title="${f.loc ? "Localització del set" : lset(f, d) ? "Ve del guió tècnic (clica per canviar-la)" : "Vincular una localització"}">${LOC.chip(lset(f, d), "📍 Localització", !f.loc)}</button></div>` })() : ""}</td><td>${dur ? `<input class="cel" data-i="${i}" data-f="dur" value="${E(f.dur || "")}" style="text-align:center">` : ""}</td><td><input class="cel" data-i="${i}" data-f="fija" value="${E(f.fija || "")}" placeholder="hora fixa" title="Hora fixa (opcional)" style="font-size:11px"></td>${acc}</tr>`;
        }
        const b = bl[i];
        return `<tr class="pr" data-i="${i}" style="${f.color ? "background:" + FILA[f.color] : ""}${f.rodado ? ";opacity:.45" : ""}">${mano}${b ? `<td class="blk" rowspan="${b.n}">${aHora(b.ini)} – ${aHora(b.fin)}</td>` : ""}<td class="hora">${aHora(h.ini)}–${aHora(h.fin)}</td>` +
          CS.map(c => c.t === "img" ? `<td class="ci" data-i="${i}">${f.img ? `<div class="thumb"><img src="${R.imgUrl(f.img)}" data-k="ver" alt=""><button data-k="qimg" data-i="${i}">×</button></div>` : `<label class="addimg">＋<input type="file" accept="image/*" data-k="img" data-i="${i}" hidden></label>`}</td>`
            : c.t === "escala" ? `<td class="esct"><input class="cel esc" list="dl-esc2" data-i="${i}" data-f="escala" value="${E(f.escala || "")}" style="${R.escStyle(f.escala)}" placeholder="—"></td>`
              : c.t === "seg" ? `<td><input class="cel" data-i="${i}" data-f="seg" value="${E(f.seg || "")}" style="text-align:center;font-weight:700" placeholder="—"></td>`
              : c.t === "dur" ? `<td><input class="cel" data-i="${i}" data-f="dur" value="${E(f.dur || "")}" style="text-align:center;font-weight:700"></td>`
                : `<td><textarea class="cel" rows="1" data-i="${i}" data-f="${c.k}">${E(f[c.k] || "")}</textarea></td>`).join("") + acc + `</tr>`;
      }).join("") +
      `</tbody></table></div><div class="bar" style="margin-top:12px;flex-wrap:wrap"><button class="b2" data-k="add" data-t="plano">+ Pla</button><button class="b2" data-k="add" data-t="set">+ Set</button><button class="b2" data-k="add" data-t="proceso">+ Procés</button><button class="b2" data-k="add" data-t="comida">+ Dinar</button><button class="b2" data-k="add" data-t="wrap">+ Wrap</button>${doc.gt ? `<button class="b2" data-k="pend">Plans del guió sense programar</button>` : ""}<span style="flex:1"></span>${doc.dias.length > 1 ? `<button class="del" style="margin:0" data-k="deldia">Esborrar jornada</button>` : ""}<button class="del" style="margin:0" data-k="delpdr">Eliminar pla</button></div>
      <div class="lg"><span>Arrossega ⋮⋮ per reordenar: les hores es recalculen soles · «hora fixa» obliga a començar a aquella hora</span></div>
      <datalist id="dl-esc2">${R.ESC.map(x => `<option value="${x[0]}">`).join("")}</datalist>`;
    R.ajusta(el);
  }
  // Capçalera de la jornada: inici (la citació més d'hora o el ready), fi (wrap), hores «feina+dinar» i què es roda (escenes amb els seus sets)
  function capInfo(d, exp) {
    const hs = horas(d), calls = (d.calls || "").split("\n").map(aMin).filter(x => x != null), ready = aMin(d.ready) ?? 540;
    const wi = d.filas.findIndex(f => f.tipo === "wrap"), fi = wi >= 0 ? hs[wi].ini : hs.length ? hs.at(-1).fin : ready, ini = Math.min(ready, ...calls);
    const dinar = d.filas.reduce((a, f) => a + (f.tipo === "comida" ? +f.dur || 0 : 0), 0);
    const net = t => String(t || "").replace(/\s*\(continuació\)/i, "").trim(), esc = new Map(); let set = "";
    d.filas.forEach(f => { if (f.tipo === "set") set = net(f.texto); if (f.tipo !== "plano") return; const k = String(f.esc || "").trim() || "—"; if (!esc.has(k)) esc.set(k, []); if (set && !esc.get(k).includes(set)) esc.get(k).push(set) });
    const E2 = exp ? R.t("esc") + "." : "ESC.", ks = [...esc.keys()], res = ks.length && !(ks.length === 1 && ks[0] === "—") ? ks.map(k => (k === "—" ? "" : E2 + " " + k + " ") + (esc.get(k).length ? "(" + esc.get(k).map(x => exp ? R.tv(x) : x).join(" / ") + ")" : "")).map(x => x.trim()).join(" · ")
      : [...new Set(d.filas.filter(f => f.tipo === "set").map(f => net(f.texto)).filter(Boolean))].join(" · ");
    return { ini: hs.length || calls.length ? ini : null, fi, h: R.horesFeina(ini, fi, dinar), res };
  }
  // Resum de la jornada: rodats, wrap previst i hores (en vermell si passa de les hores de rodatge del pla)
  function resum(d, pl, fin) {
    const ok = pl.filter(f => f.rodado).length, min = fin - (aMin(d.ready) ?? 540), lim = (+doc.horas || 0) * 60, sobra = lim && min > lim ? min - lim : 0;
    return `<div class="gtsum"><span><b>${ok}/${pl.length}</b>rodats</span><span class="gtbar"><i style="width:${pl.length ? Math.round(ok / pl.length * 100) : 0}%"></i></span><span><b>${aHora(fin)}</b>wrap previst</span><span class="${sobra ? "mal" : ""}"><b>${String(Math.round(min / 6) / 10).replace(".", ",")} h</b>de rodatge${sobra ? ` · ${sobra} min per sobre de les ${String(doc.horas).replace(".", ",")} h` : lim ? ` (màx. ${String(doc.horas).replace(".", ",")} h)` : ""}</span><span class="lg" style="margin:0 0 0 auto"><span><i style="background:${BANDA.set}"></i>Set</span><span><i style="background:${BANDA.proceso}"></i>Procés</span><span><i style="background:${BANDA.comida}"></i>Dinar</span><span><i style="background:${BANDA.wrap}"></i>Wrap</span></span></div>`;
  }
  // la taula (.shw) té scroll propi (vertical i horitzontal): en repintar es manté on era, i la pàgina també
  const refresca = () => { const y = window.scrollY, s0 = el.querySelector(".shw"), x = s0?.scrollLeft, sy = s0?.scrollTop; pintar(); window.scrollTo(0, y); const s = el.querySelector(".shw"); if (s) { if (x) s.scrollLeft = x; if (sy) s.scrollTop = sy } };

  // ---------- eventos ----------
  el.addEventListener("click", e => {
    const v = e.target.closest("[data-k=pdcv]"); if (!v || e.target.closest("a")) return;
    const ta = v.parentElement.querySelector("textarea[data-j=calls]"); if (!ta) return;
    v.hidden = true; ta.hidden = false; ta.focus();
  });
  el.addEventListener("focusout", e => {
    const ta = e.target; if (!ta.matches || !ta.matches("textarea[data-j=calls]")) return;
    const v = ta.parentElement.querySelector("[data-k=pdcv]"), lk = /\]\(https?:/.test(ta.value);
    if (!lk) { if (v) v.remove(); return }
    const html = ta.value.split("\n").map(l => `<div>${R.enllacHTML(l) || "&nbsp;"}</div>`).join("");
    if (v) { v.innerHTML = html; v.hidden = false } else ta.insertAdjacentHTML("afterend", `<div class="pdcv" data-k="pdcv" title="Toca per editar">${html}</div>`);
    ta.hidden = true;
  });
  el.addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k, i = +b.dataset.i;
    if (k === "lfitxa") return LOC.fitxa(b.dataset.id, () => doc && pintar());
    if (k === "sloc" && doc) {
      const f = D().filas[i], her = !f.loc && lset(f), v = b.dataset.sug || await LOC.tria({ actual: f.loc, proj: doc.proyecto, sug: f.texto, hered: her && LOC.nom(her), titol: "Localització d'aquest set" }); if (v === null) return;
      if (b.dataset.sug && doc.proyecto) { const l = LOC.get(v); if (l && !(l.proyectos || []).includes(doc.proyecto)) { l.proyectos = (l.proyectos || []).concat(doc.proyecto); H.put(l, 1) } }
      v ? f.loc = v : delete f.loc; if (v && !f.texto) f.texto = LOC.nom(v).toUpperCase();
      // els altres sets amb el mateix nom (totes les jornades) sense localització: d'un cop
      const n = LOC.norm(f.texto), alt = v && n ? doc.dias.flatMap(j => j.filas.filter(x => x !== f && x.tipo === "set" && !x.loc && LOC.norm(x.texto) === n)) : [];
      if (alt.length && await H.confirma(`Posar «${LOC.nom(v)}» també als altres ${alt.length} sets «${f.texto}» del pla?`, { ok: "Posar-la" })) alt.forEach(x => x.loc = v);
      save(); return refresca();
    }
    if (k === "desdegt") return generar((await H.col("gt"))[0]?.id);
    if (k === "vacio") { const d = { id: H.uid("pdr"), titulo: await R.projTitol(H.pj() === "-" ? "" : H.pj()), proyecto: H.pj() === "-" ? "" : H.pj(), dias: [{ id: uid(), fecha: H.today(), ready: "09:00", calls: "08:00 Crew call", filas: [{ id: uid(), tipo: "set", texto: "" }, { id: uid(), tipo: "plano", dur: 30 }, { id: uid(), tipo: "wrap", texto: "WRAP" }] }] }; await H.put(d, 1); doc = d; dia = 0; return pintar() }
    if (k === "abre") return abrir(b.dataset.id);
    if (k === "nova" && doc) return IMP.dialeg("pdr", async (dias, font) => {
      normDias(dias);
      // versió nova del pla: es manté el que ja s'havia fet (rodat, localització dels sets, id dels plans per al part de script) quan coincideix el número de pla o el nom del set
      const vells = doc.dias.flatMap(j => j.filas), pl = new Map(vells.filter(f => f.tipo === "plano" && f.num).map(f => [(f.esc || "") + "|" + f.num, f])), sets = new Map(vells.filter(f => f.tipo === "set" && f.loc).map(f => [LOC.norm(f.texto), f.loc]));
      let mant = 0; dias.forEach(j => j.filas.forEach(f => { if (f.tipo === "plano") { const q = pl.get((f.esc || "") + "|" + f.num); if (q) { f.id = q.id; mant++; ["rodado", "ref", "color"].forEach(k => { if (q[k] != null && f[k] == null) f[k] = q[k] }); if (!f.img && q.img) f.img = q.img } } if (f.tipo === "set" && !f.loc) { const l = sets.get(LOC.norm(f.texto)); if (l) f.loc = l } }));
      dias.forEach((j, i) => { const v = doc.dias.find(x => x.fecha && x.fecha === j.fecha) || doc.dias[i]; if (v && v.citacio && !j.citacio) j.citacio = v.citacio });
      doc.dias = dias; if (font) doc.font = { ...font, data: H.today() }; dia = 0; await H.put(doc, 1); pintar(); H.toast(`Actualitzat: ${dias.length} ${dias.length === 1 ? "jornada" : "jornades"} (${mant} plans mantenen el que hi havia)`);
    }, { titol: "Versió nova del pla de rodatge", avis: "Substitueix les jornades per les de la versió nova. Els plans amb el mateix número mantenen si estan rodats i el part de script; els sets amb el mateix nom, la localització." });
    if (k === "fontv" && doc && doc.font) { e.preventDefault(); return window.PDFV && /\.pdf$/i.test(doc.font.nombre || "") ? PDFV.obre(doc.font.id, doc.font.nombre) : window.open("/api/archivo/" + doc.font.id, "_blank") }
    if (k === "importar") return IMP.dialeg("pdr", async (dias, font) => { normDias(dias); const d = { id: H.uid("pdr"), titulo: await R.projTitol(H.pj() === "-" ? "" : H.pj()) || "Pla importat", proyecto: H.pj() === "-" ? "" : H.pj(), dias, ...(font ? { font: { ...font, data: H.today() } } : {}) }; await H.put(d, 1); doc = d; dia = 0; pintar(); H.toast(dias.length + (dias.length === 1 ? " jornada importada" : " jornades importades")) });
    if (!doc) return;
    if (k === "full") return R.full();
    if (k === "colors") return R.colorsPanell();
    if (k === "dunit") { doc.durU = doc.durU === "seg" ? "" : "seg"; save(); return refresca() }
    if (k === "volver") { R.full(false); return lista(1) }
    if (k === "dia") { dia = i; pintar() }
    if (k === "lugtria") { const d = D(), id = await LOC.tria({ titol: "Localització de la jornada", proj: doc.proyecto || "", actual: d.lugarLoc || "", sug: d.lugar || "" }); if (id == null) return; if (!id) { delete d.lugarUrl; delete d.lugarLoc } else { const l = LOC.get(id); if (l) { d.lugar = l.nom || d.lugar || ""; d.lugarUrl = l.url || LOC.gmaps(l); d.lugarLoc = id } } save(); refresca(); return }
    if (k === "lugx") { const d = D(); delete d.lugarUrl; delete d.lugarLoc; save(); refresca(); return }
    if (k === "adddia") { const u = doc.dias.at(-1); doc.dias.push({ id: uid(), fecha: u.fecha ? H.addDays(u.fecha, 1) : "", ready: u.ready, calls: u.calls, lugar: u.lugar, lugarUrl: u.lugarUrl, lugarLoc: u.lugarLoc, filas: [{ id: uid(), tipo: "set", texto: "" }, { id: uid(), tipo: "wrap", texto: "WRAP" }] }); dia = doc.dias.length - 1; save(); pintar() }
    if (k === "deldia" && await H.confirma("Esborrar tota aquesta jornada?")) { doc.dias.splice(dia, 1); dia = Math.max(0, dia - 1); save(); pintar() }
    if (k === "add") { const t = b.dataset.t, f = { id: uid(), tipo: t, texto: t === "set" ? "" : t === "proceso" ? "" : BANDAS[t], dur: t === "plano" ? 30 : t === "proceso" ? 30 : t === "comida" ? 60 : undefined }; const w = D().filas.findIndex(x => x.tipo === "wrap"); t === "wrap" || w < 0 ? D().filas.push(f) : D().filas.splice(w, 0, f); save(); refresca() }
    if (k === "del" && await H.confirma("Esborrar aquesta fila?")) { D().filas.splice(i, 1); save(); refresca() }
    if (k === "delpdr" && await H.confirma("Eliminar aquest pla de rodatge sencer? No es pot desfer.")) { await H.del(doc); doc = null; H.toast("Pla eliminat"); return lista() }
    if (k === "rod") {
      const f = D().filas[i]; f.rodado = b.checked; save(); refresca();
      if (doc.gt && f.ref) { const g = (await H.col("gt")).find(x => x.id === doc.gt), p = g && g.escenas.flatMap(e => e.planos).find(x => x.id === f.ref); if (p) { p.ok = b.checked; H.put(g, 1) } }
    }
    if (k === "color") { const f = D().filas[i]; f.color = ((f.color || 0) + 1) % FILA.length; save(); refresca() }
    if (k === "qimg") { delete D().filas[i].img; delete D().filas[i].imgSb; save(); refresca() }
    if (k === "ver") window.open(b.src, "_blank");
    if (k === "pdf") triaJornades("pdf");
    if (k === "cit") return CIT.obre(doc, dia, () => pintar());
    if (k === "gral") return PGEN.obre(doc, () => pintar());
    if (k === "xls") triaJornades("xls");
    if (k === "regen") { const g = (await H.col("gt")).find(x => x.id === doc.gt); if (!g) return H.toast("No trobo el guió tècnic"); if (await H.confirma("Es refarà tot el pla des del guió tècnic i perdràs els canvis fets a mà (també els del pla general). Continuar?")) { generar(g.id); regenerando = doc } }
    if (k === "pend") {
      const g = (await H.col("gt")).find(x => x.id === doc.gt); if (!g) return;
      const ya = new Set(doc.dias.flatMap(d => d.filas.map(f => f.ref))), l = g.escenas.flatMap(e => e.planos.map(p => ({ p, e }))).filter(x => !ya.has(x.p.id));
      H.sheet(`<h2 style="margin-top:0">Plans del guió sense programar <span>${l.length}</span></h2>` + (l.length ? l.map(({ p, e }) => `<div class="r" data-k="addpend" data-ref="${p.id}"><i class="dot" style="background:${escColor(p.escala) || "#c7c7cc"}"></i><div class="g"><b>Esc ${E(e.num)} · Pl ${E(p.num)} · ${E(p.escala || "")} ${E(p.sujeto || "")}</b><small>${E((p.desc || "").slice(0, 120))}</small></div><span class="ln">Afegir a J${dia + 1}</span></div>`).join("") : `<p class="em">Tots els plans del guió són al pla.</p>`));
    }
  });
  let regenerando = null;
  document.getElementById("hsh").addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    if (b.dataset.k === "gen") {
      const v = id => document.getElementById(id), gt = (await H.col("gt")).find(x => x.id === v("g-gt").value); if (!gt) return H.toast("Tria un guió tècnic");
      const o = { fecha: v("g-fecha").value, call: v("g-call").value, ready: v("g-ready").value, horas: +v("g-horas").value || 10, comida: v("g-comida").value, comdur: +v("g-comdur").value || 0, cambio: +v("g-cambio").value || 0, orden: v("g-orden").value, min: v("g-min").value, hechos: v("g-hechos").checked };
      const dias = construir(gt, o);
      if (regenerando) { doc = regenerando; doc.dias = dias; doc.horas = o.horas; regenerando = null } else doc = { id: H.uid("pdr"), titulo: await R.projTitol(gt.proyecto) || gt.titulo || "", proyecto: gt.proyecto || "", gt: gt.id, ad: "", horas: o.horas, dias };
      await H.put(doc, 1); dia = 0; H.cerrar(); pintar(); H.toast(`Pla creat: ${dias.length} ${dias.length > 1 ? "jornades" : "jornada"}`);
    }
    if (b.dataset.k === "xj" && XJ) { const j = +b.dataset.i; XJ.sel.has(j) ? XJ.sel.delete(j) : XJ.sel.add(j); pintaXJ() }
    if (b.dataset.k === "xjtot" && XJ) { XJ.sel = XJ.sel.size === doc.dias.length ? new Set() : new Set(doc.dias.map((x, j) => j)); pintaXJ() }
    if (b.dataset.k === "xjgo" && XJ && XJ.sel.size) { const sel = [...XJ.sel].sort((a, c) => a - c), f = XJ.f; XJ = null; H.cerrar(); f === "pdf" ? exportarPDF(sel) : exportarExcel(sel) }
    if (b.dataset.k === "addpend" && doc) {
      const g = (await H.col("gt")).find(x => x.id === doc.gt), e2 = g.escenas.find(e => e.planos.some(p => p.id === b.dataset.ref)), p = e2.planos.find(p => p.id === b.dataset.ref);
      const f = { id: uid(), tipo: "plano", ref: p.id, num: p.num || "", esc: e2.num || "", escala: p.escala || "", angulo: p.angulo || "", posicion: p.posicion || "", desc: [p.desc, p.accion].filter(Boolean).join("\n"), mov: p.mov || "", personajes: p.sujeto || "", notas: p.notas || "", dur: +p.dur || 20, img: p.img || "", imgSb: p.imgSb ? 1 : 0 };
      const w = D().filas.findIndex(x => x.tipo === "wrap"); w < 0 ? D().filas.push(f) : D().filas.splice(w, 0, f); save(); b.remove(); refresca();
    }
  });
  el.addEventListener("focusin", e => {
    const t = e.target; if (!doc) return;
    if (t.dataset.f === "personajes" && t.dataset.i != null) R.persPick(t, doc.proyecto, () => t.dispatchEvent(new Event("input", { bubbles: true })));
  });
  // Ready to shoot nou: «Canviar tot l'horari?» → les hores fixes, el dinar fix i les citacions es mouen el mateix temps
  let readyOld = null, trd;
  async function canviReady(old, nou, d) {
    const a = aMin(old), b = aMin(nou); if (a == null || b == null || a === b) return;
    const dm = b - a, mou = x => aHora(((aMin(x) + dm) % 1440 + 1440) % 1440), fixes = d.filas.filter(f => f.fija && aMin(f.fija) != null), calls = (d.calls || "").split("\n").filter(l => aMin(l) != null);
    if (!fixes.length && !calls.length) return;
    const q = `${dm < 0 ? "Avances" : "Endarrereixes"} el ready to shoot ${Math.abs(dm) >= 60 ? R.horesFeina(0, Math.abs(dm), 0).replace(/^(\d+)$/, "$1 h").replace(/h(\d+)$/, " h $1 min") : Math.abs(dm) + " min"}. Canviar tot l'horari?`;
    if (!await H.confirma(q + ` Es mouran també ${[fixes.length ? fixes.length + (fixes.length === 1 ? " hora fixa" : " hores fixes") : "", calls.length ? "les citacions" : ""].filter(Boolean).join(" i ")}.`, { ok: "Sí, moure-ho tot" })) return;
    fixes.forEach(f => f.fija = mou(f.fija));
    d.calls = (d.calls || "").split("\n").map(l => l.replace(/\b(\d{1,2})([:.h])(\d{2})\b/, (m, h, sp) => { const r = mou(m).replace(":", sp); return h.length === 2 && r.length === 4 ? "0" + r : r })).join("\n");
    save(); H.toast("Horari mogut " + (dm > 0 ? "+" : "−") + Math.abs(dm) + " min");
  }
  el.addEventListener("input", e => {
    const t = e.target; if (!doc) return;
    if (t.dataset.d) { doc[t.dataset.d] = t.dataset.d === "horas" ? +t.value || "" : t.value; save(); if (t.dataset.d === "horas") debRef(); return }
    if (t.dataset.j) { D()[t.dataset.j] = t.value; save(); if (t.dataset.j === "calls") t.rows = Math.max(1, t.value.split("\n").length); if (t.dataset.j === "ready") { clearTimeout(trd); const dj = D(), o0 = readyOld; trd = setTimeout(async () => { const n = dj.ready; readyOld = n; await canviReady(o0, n, dj); refresca() }, 900) } return }
    if (t.dataset.f && t.dataset.i != null && !t.dataset.k) {
      const f = D().filas[+t.dataset.i]; f[t.dataset.f] = t.value; save();
      if (t.dataset.f === "dur" || t.dataset.f === "fija") debRef();
      if (t.dataset.f === "escala") t.style.cssText = R.escStyle(t.value);
    }
  });
  let tr; const debRef = () => { clearTimeout(tr); tr = setTimeout(() => { const a = document.activeElement, s = a && [a.dataset.i, a.dataset.f, a.dataset.j, a.dataset.d]; refresca(); if (s) { const n = el.querySelector(s[3] ? `[data-d="${s[3]}"]` : s[2] ? `[data-j="${s[2]}"]` : `[data-i="${s[0]}"][data-f="${s[1]}"]`); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange && n.setSelectionRange(n.value.length, n.value.length) } catch (e) { } } } }, 700) };
  el.addEventListener("change", async e => {
    const t = e.target; if (!doc) return;
    if (t.dataset.j === "lugar" && /^\s*https?:\/\//i.test(t.value)) {
      const d = D(), url = t.value.trim(); d.lugarUrl = url; d.lugar = ""; t.value = "Llegint l'enllaç…";
      try { const l = await LOC.crea(url, doc.proyecto ? { proyectos: [doc.proyecto] } : {}); if (l) { d.lugar = l.nom || ""; d.lugarLoc = l.id } } catch (er) { }
      save(); refresca(); return;
    }
    if (t.dataset.k === "img" && t.files[0]) { const id = await R.subirImagen(t.files[0]); if (id) { D().filas[+t.dataset.i].img = id; delete D().filas[+t.dataset.i].imgSb; save(); refresca() } }
    if (t.dataset.k === "mover" && t.value !== "→") { const [f] = D().filas.splice(+t.dataset.i, 1), d2 = doc.dias[+t.value], w = d2.filas.findIndex(x => x.tipo === "wrap"); w < 0 ? d2.filas.push(f) : d2.filas.splice(w, 0, f); save(); refresca(); H.toast("Mogut a la jornada " + (+t.value + 1)) }
    if (t.dataset.j === "fecha") { pintar() }
  });
  let drag = null;
  el.addEventListener("dragstart", e => { const h = e.target.closest("[data-drag]"); if (!h) return; drag = +h.dataset.drag; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "x") });
  el.addEventListener("dragover", e => { const r = e.target.closest("tr.pr"); if (!r) return; e.preventDefault(); el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb")); r.classList.add("dropb") });
  el.addEventListener("drop", async e => {
    const r = e.target.closest("tr.pr"); if (!r || !doc) return; e.preventDefault(); el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb"));
    const ti = +r.dataset.i;
    if (drag == null) { if (e.dataTransfer.files.length && D().filas[ti].tipo === "plano") { const id = await R.subirImagen(e.dataTransfer.files[0]); if (id) { D().filas[ti].img = id; delete D().filas[ti].imgSb; save(); refresca() } } return }
    const [f] = D().filas.splice(drag, 1); D().filas.splice(drag < ti ? ti - 1 : ti, 0, f); drag = null; save(); refresca();
  });
  el.addEventListener("dragend", () => { drag = null; el.querySelectorAll(".dropb").forEach(x => x.classList.remove("dropb")) });

  // ---------- exportar (en l'idioma triat) ----------
  const lb = c => R.t("p_" + c.k, R.t("c_" + c.k, c.l));
  const capC = c => c.t === "seg" ? R.t("p_seg") : c.t === "dur" && doc.durU === "seg" ? R.t("p_rod") : lb(c);
  const DEFS = ["COMIDA", "DINAR", "LUNCH", "WRAP", "PROCESO", "PROCÉS", "PROCESS", ""];
  const gen = t => R.tv(String(t || "").replace(" (continuació)", "")) + (String(t || "").includes("(continuació)") ? " " + R.tv("(continuació)") : "");
  const txt = f => f.tipo === "set" ? R.t("set") + ": " + gen(f.texto) + (() => { const l = LOC.get(lset(f)); return l ? " · " + [l.nom && l.nom.toUpperCase() !== String(f.texto || "").toUpperCase() ? l.nom : "", l.adreca].filter(Boolean).join(", ") : "" })().replace(/ · $/, "") : DEFS.includes(String(f.texto || "").toUpperCase()) ? R.t(f.tipo) : gen(f.texto);
  const cab = (d, i) => [doc.titulo ? doc.titulo.toUpperCase() : R.t("pdr"), `${d.fecha ? new Date(d.fecha + "T12:00").toLocaleDateString(R.loc()) + " · " : ""}${R.t("jornada")} ${i + 1}/${doc.dias.length}${d.lugar ? " · " + d.lugar : ""}${d.lugarUrl ? " (" + d.lugarUrl + ")" : ""}`];
  const hb = (f, h) => f.tipo === "set" ? "" : aHora(h.ini) + (["proceso", "comida"].includes(f.tipo) ? " – " + aHora(h.fin) : "") + " · ";
  // Triar quines jornades s'exporten (per defecte, la que està oberta); amb una sola jornada, directe
  let XJ = null;
  function triaJornades(f) {
    if (!doc) return;
    if (doc.dias.length < 2) return f === "pdf" ? exportarPDF([0]) : exportarExcel([0]);
    XJ = { f, sel: new Set([dia]) }; pintaXJ();
  }
  function pintaXJ() {
    const n = XJ.sel.size, tot = n === doc.dias.length;
    H.sheet(`<h2 style="margin-top:4px">Exportar en ${XJ.f === "pdf" ? "PDF" : "Excel"}</h2><p class="em" style="margin-top:0">Tria quines jornades vols descarregar.</p>
      <div class="xjl" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px">${doc.dias.map((d, j) => `<button class="t${XJ.sel.has(j) ? " on" : ""}" data-k="xj" data-i="${j}">Jornada ${j + 1}${d.fecha ? " · " + E(H.fecha(d.fecha)) : ""}</button>`).join("")}</div>
      <div style="display:flex;gap:8px;align-items:center"><button class="b2" data-k="xjtot">${tot ? "Cap" : "Totes"}</button><span style="flex:1"></span><button class="b" data-k="xjgo" ${n ? "" : "disabled"}>${n ? `Descarregar ${n === 1 ? "1 jornada" : n + " jornades"}` : "Tria'n alguna"}</button></div>`, () => { XJ = null });
  }
  // nom de l'arxiu: si no són totes les jornades, «PDR - Projecte - J1» / «J1-J2»
  const nomSel = async sel => (await R.nomArxiu("PDR", doc)) + (sel.length < doc.dias.length ? " - " + sel.map(j => "J" + (j + 1)).join("-") : "");
  // PDF com el de Google Sheets (jsPDF): capçalera amb títol, data, horari «8:00 a 18:00 (9+1)» i què es roda; sets amb enllaç a la localització
  async function exportarPDF(sel = doc.dias.map((x, j) => j)) {
    const CS = cols().filter(c => c.t === "img" ? doc.dias.some(d => d.filas.some(f => f.img)) : !["vestuario", "personajes", "mov", "angulo", "posicion", "seg"].includes(c.k) || doc.dias.some(d => d.filas.some(f => f.tipo === "plano" && String(f[c.k] || "").trim())));
    const W = { esc: 6.5, num: 6.5, escala: 10.5, angulo: 12, posicion: 12, desc: 32, mov: 12, personajes: 17, vestuario: 12, notas: 26, dur: 10.5, seg: 10.5, img: 27 };
    const nom = await nomSel(sel), titol = (await R.projTitol(doc.proyecto) || doc.titulo || "").toUpperCase();
    R.pdfTaula({
      nom, capUna: 1, pagines: sel.map(di => [doc.dias[di], di]).map(([d, di]) => {
        const hs = horas(d), bl = bloques(d, hs), ci = capInfo(d, 1), calls = (d.calls || "").split("\n").filter(x => x.trim());
        const cap = [{ t: R.t("pdr"), b: 1, mida: 6.5, pad: { top: .9, bottom: .9, left: 2, right: 2 } }, { t: titol || R.t("pdr"), bg: "#000", c: "#fff", b: 1, i: 1, mida: 15, pad: { top: 2.2, bottom: 2.2, left: 2, right: 2 } },
          { t: `${d.fecha ? new Date(d.fecha + "T12:00").toLocaleDateString(R.loc(), { day: "2-digit", month: "2-digit", year: "2-digit" }) + " - " : ""}${R.t("jornada")} ${di + 1}${doc.dias.length > 1 ? "/" + doc.dias.length : ""}${d.lugar ? " · " + d.lugar : ""}`, mida: 8, ...(d.lugarUrl ? { link: d.lugarUrl, lt: d.lugar || "", pre: `${d.fecha ? new Date(d.fecha + "T12:00").toLocaleDateString(R.loc(), { day: "2-digit", month: "2-digit", year: "2-digit" }) + " - " : ""}${R.t("jornada")} ${di + 1}${doc.dias.length > 1 ? "/" + doc.dias.length : ""} · ` } : {}) }];
        if (ci.ini != null) cap.push({ t: `${aHora(ci.ini)} ${R.t("a")} ${aHora(ci.fi)}${ci.h ? " (" + ci.h + ")" : ""}`, b: 1, mida: 8 });
        if (ci.res) cap.push({ t: ci.res, mida: 7 });
        if (doc.ad) cap.push({ t: R.t("ad") + ": " + doc.ad, al: "left", mida: 6.5, pad: { top: .8, bottom: .8, left: 1.2, right: 1.2 } });
        calls.forEach((c, i) => { const e = R.enllac(c); cap.push({ t: e.t, link: e.link, lt: e.lt, pre: e.pre, bg: i ? "" : BANDA.call, c: i ? "" : R.txtSobre(BANDA.call), mida: 7.5 }) });
        cap.push({ t: R.t("ready") + ": " + (d.ready || ""), bg: BANDA.ready, c: R.txtSobre(BANDA.ready), b: 1, mida: 8 });
        const cs = [{ l: R.t("horario"), w: 15, b: 1 }, { l: R.t("hora"), w: 15 }].concat(CS.map(c => ({ l: capC(c), w: W[c.k] || 12 })), [{ l: "OK", w: 5.5 }]);
        const files = d.filas.map((f, i) => {
          if (f.tipo !== "plano") {
            const l = f.tipo === "set" && LOC.get(lset(f, d));
            return { band: { t: (hb(f, hs[i]) + txt(f)).replace(/ – /g, " - ") + (l && LOC.gmaps(l) ? "   (Maps)" : ""), bg: BANDA[f.tipo], c: R.txtSobre(BANDA[f.tipo]), b: f.tipo === "wrap" || f.tipo === "comida", link: l ? LOC.gmaps(l) : "" } };
          }
          const ec = f.escala ? escColor(f.escala) : "";
          return {
            bg: FILA[f.color] || "", img: f.img, ok: f.rodado,
            cel: (bl[i] ? [{ t: aHora(bl[i].ini) + " - " + aHora(bl[i].fin), rs: bl[i].n, b: 1 }] : []).concat([aHora(hs[i].ini) + " - " + aHora(hs[i].fin)],
              CS.map(c => c.t === "img" ? "" : c.t === "escala" ? (ec ? { t: R.escX(f.escala), bg: ec, c: R.txtSobre(ec), b: 1 } : R.escX(f.escala) || "-") : c.t === "dur" ? (f.dur ?? "") + "" : String(f[c.k] || "").trim() || "-"), [""])
          };
        });
        return { cap, cols: cs, files, imgCol: CS.some(c => c.t === "img") ? 2 + CS.findIndex(c => c.t === "img") : null, okCol: cs.length - 1 };
      })
    });
  }
  function exportarExcel(sel = doc.dias.map((x, j) => j)) {
    const CS = cols(), ie = CS.findIndex(c => c.t === "escala") + 2, ii = CS.findIndex(c => c.t === "img") + 2;
    nomSel(sel).then(nom => R.excel(nom, sel.map(di => [doc.dias[di], di]).map(([d, di]) => {
      const hs = horas(d), bl = bloques(d, hs), [t, s] = cab(d, di);
      return {
        nombre: R.t("jornada") + " " + (di + 1), titulo: t, sub: [s].concat(doc.ad ? [R.t("ad") + ": " + doc.ad] : [], (d.calls || "").split("\n").filter(x => x.trim()).map(c => { const e = R.enllac(c); return { t: e.t + (e.link ? " (" + e.link + ")" : ""), color: BANDA.call } }), [{ t: R.t("ready") + ": " + (d.ready || ""), color: BANDA.ready }]),
        cols: [{ l: R.t("horario"), w: 13 }, { l: R.t("hora"), w: 12 }].concat(CS.map(c => ({ l: capC(c), w: c.t === "img" ? 18 : Math.round(c.w / 7), izq: ["desc", "notas"].includes(c.k) })), [{ l: "✓", w: 4 }]),
        filas: d.filas.map((f, i) => f.tipo !== "plano" ? { banda: hb(f, hs[i]) + txt(f), color: BANDA[f.tipo], blanco: f.tipo === "wrap" }
          : { celdas: [bl[i] ? aHora(bl[i].ini) + " – " + aHora(bl[i].fin) : "", aHora(hs[i].ini) + " – " + aHora(hs[i].fin)].concat(CS.map(c => c.t === "img" ? "" : c.t === "escala" ? R.escX(f.escala) : f[c.k] || ""), [f.rodado ? "✓" : ""]), color: FILA[f.color] || "", colores: f.escala && escColor(f.escala) ? { [ie]: escColor(f.escala) } : {}, img: f.img, imgCol: ii })
      };
    })));
  }

  window.addEventListener("hub-colors", () => { if (doc && document.body.contains(el) && el.querySelector(".pdr")) refresca() });
  window.addEventListener("hub-sec", e => { if (e.detail === "planes" && (!doc || !H.dePj(doc))) lista() });
  window.P = { generar, abrir };
  lista();
})();
