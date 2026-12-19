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
    if (MQ.matches) return pintaM(); // iPhone: vista d'app (llista tipus agenda), més avall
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
  const txt = f => f.tipo === "set" ? R.t("set") + ": " + gen(f.texto) + (() => { const l = LOC.get(lset(f)); return l ? " · " + [l.nom && l.nom.toUpperCase() !== String(f.texto || "").toUpperCase() ? l.nom : "", R.adrCurta(l.adreca)].filter(Boolean).join(", ") : "" })().replace(/ · $/, "") : DEFS.includes(String(f.texto || "").toUpperCase()) ? R.t(f.tipo) : gen(f.texto);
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

  // ---------- iPhone (≤ 760 px): el pla com una app nativa ----------
  // Llista tipus agenda (hora | pla), sets com a capçaleres fixes, citacions per files, fitxa des de baix,
  // lliscar (→ rodat, ← duplicar/esborrar), mantenir premut per moure, línia de l'hora actual amb retard.
  // Les dades són les mateixes: les citacions continuen sent `d.calls` (una per línia).
  const MQ = matchMedia("(max-width:760px)");
  MQ.addEventListener("change", () => { if (doc && document.body.contains(el)) pintar() });
  let mCit = false, MS = null, G = null, tapNo = 0;
  const ACT = 150, shc = () => document.getElementById("hshc");
  const dCurt = f => f ? new Date(f + "T12:00").toLocaleDateString("ca-ES", { weekday: "short", day: "numeric" }) : "";
  const numDe = f => [f.esc, f.num].filter(x => String(x ?? "").trim()).join(".");
  const linia = l => { const m = String(l || "").match(/^\s*(\d{1,2}[:.h]\d{2})\s*[-–·:]?\s*(.*)$/); return m ? { h: m[1].replace(/[.h]/, ":"), t: m[2] } : { h: "", t: String(l || "") } };
  const horaNet = v => { const s = String(v || "").trim(); if (!s) return ""; let m = s.match(/^(\d{1,2})[:.h,](\d{1,2})$/); if (!m) { const n = s.replace(/\D/g, ""); if (!n || n.length > 4) return null; m = n.length <= 2 ? [0, n, "0"] : [0, n.slice(0, -2), n.slice(-2)] } const h = +m[1], mi = +m[2]; return h < 24 && mi < 60 ? String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") : null };
  const ICO = {
    share: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`,
    chev: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>`,
    check: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>`
  };
  const ETQ = { proceso: "Procés", comida: "Dinar", wrap: "Wrap", set: "Set" };
  function cssM() {
    if (document.getElementById("pm-css")) return;
    const s = document.createElement("style"); s.id = "pm-css";
    s.textContent = `
html:has(#s-planes:not([hidden]) .pm),body:has(#s-planes:not([hidden]) .pm){overflow-x:clip}
#s-planes:has(.pm){min-width:0;max-width:100%}
.pm{--pmh:calc(56px + env(safe-area-inset-top,0px));margin:-6px -18px 0;min-width:0;max-width:none;contain:inline-size;overflow-x:clip;padding:0 0 calc(150px + env(safe-area-inset-bottom,0px));-webkit-tap-highlight-color:transparent}
.pmnav{display:flex;align-items:center;justify-content:space-between;padding:0 10px 6px;min-height:40px}
.pmbk{border:0;background:none;color:var(--tint,#007aff);font-size:17px;padding:8px 4px;cursor:pointer}
.pmic{border:0;background:none;color:var(--tint,#007aff);width:40px;height:40px;display:grid;place-items:center;cursor:pointer;border-radius:20px}
.pmt{font-size:26px;line-height:1.1;font-weight:700;letter-spacing:-.02em;margin:0 16px 10px;overflow-wrap:anywhere}
.pmseg{display:flex;gap:2px;margin:0 14px;padding:2px;background:var(--fill,rgba(118,118,128,.12));border-radius:9px;overflow-x:auto;scrollbar-width:none}
.pmseg::-webkit-scrollbar{display:none}
.pmseg button{flex:1 0 auto;min-width:64px;border:0;background:none;color:var(--ink);font-size:13px;font-weight:500;padding:6px 10px;border-radius:7px;white-space:nowrap;cursor:pointer}
.pmseg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12),0 0 1px rgba(0,0,0,.1);font-weight:600}
[data-tema="fosc"] .pmseg button.on{background:#636366}
.pmseg button.pmadd{flex:0 0 36px;min-width:36px;color:var(--mut);font-size:17px}
.pmsum{display:flex;flex-wrap:wrap;gap:4px 12px;margin:10px 14px 0;font-size:13px;color:var(--mut)}
.pmsum b{color:var(--ink);font-weight:600}.pmsum .mal b{color:#ff3b30}
.pmcard{margin:10px 14px 0;background:var(--card);border-radius:12px;overflow:hidden}
.pmcc{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;text-align:left;padding:11px 14px;color:var(--ink);cursor:pointer;font:inherit}
.pmcc .pcg{flex:1;min-width:0}.pmcc small{display:block;font-size:12px;color:var(--mut)}
.pmcc span.pcr1{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pmcc svg{color:var(--mut);flex:none;transition:transform .25s}.pmcard.obert .pmcc svg{transform:rotate(90deg)}
.pmcr{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 0;margin-left:14px;border-top:.5px solid var(--sep,var(--bd));font-size:14px;cursor:pointer;color:var(--ink)}
.pmcr .pch{flex:none;width:46px;font-variant-numeric:tabular-nums;color:var(--mut)}
.pmcr .pct{flex:1;min-width:0;overflow-wrap:anywhere}.pmcr .pct a{color:var(--tint,#007aff)}
.pmcr svg{color:var(--mut);opacity:.6;flex:none}
.pmcr.blau{color:var(--tint,#007aff)}
.pml{margin-top:14px;background:var(--card)}
.pmset{position:sticky;top:var(--pmh);z-index:3;display:flex;align-items:center;gap:6px;padding:7px 14px 5px;background:var(--bg);font-size:12px;min-width:0;font-weight:600;color:var(--ink2,var(--mut));text-transform:uppercase;letter-spacing:.02em;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-y}
.pmset .plc{flex:1 1 0;font-weight:400;text-transform:none;letter-spacing:0;color:var(--tint,#007aff);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pmset .pnm{flex:0 1 auto;min-width:0;max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pmr{position:relative;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.pmr+.pmr .pmc::before,.pmnow+.pmr .pmc::before{content:"";position:absolute;left:54px;right:0;top:0;border-top:.5px solid var(--sep,var(--bd))}
.pmact{position:absolute;inset:0;display:flex;align-items:stretch}
.pmok{flex:1;display:flex;align-items:center;gap:6px;padding-left:20px;background:#34c759;color:#fff;font-weight:600;font-size:15px}
.pmr.fet .pmok{background:#8e8e93}
.pmr.llest .pmok{background:#248a3d}.pmr.fet.llest .pmok{background:#636366}
.pmsp{flex:1}
.pmact button{width:75px;height:auto;min-height:0;margin:0;border-radius:0;padding:0;border:0;color:#fff;font-size:14px;font-weight:500;cursor:pointer}
.pmact .pad{background:#8e8e93}.pmact .pax{background:#ff3b30}
.pmc{position:relative;display:flex;align-items:stretch;gap:8px;padding:8px 12px 8px 0;min-width:0;background:var(--card);touch-action:pan-y;transition:transform .32s cubic-bezier(.2,.9,.25,1);cursor:pointer;min-height:44px}
.pmc .phh{flex:none;width:46px;text-align:right;font-size:13px;font-variant-numeric:tabular-nums;color:var(--ink);padding-top:1px}
.pmc .phh i{display:block;font-style:normal;font-size:10px;color:var(--tint,#007aff);text-transform:uppercase;letter-spacing:.03em}
.pmc.col{background:var(--fc);color:var(--ft)}.pmr .pmc.col,.pmr .pmc.col .phh,.pmr .pmc.col .pds,.pmr .pmc.col .pt1,.pmr .pmc.col .pbd,.pmr .pmc.col .pbd b{color:var(--ft)}.pmc.col .pps,.pmc.col .phh small{color:var(--ft);opacity:.7}.pmc.col .pdu{background:rgba(0,0,0,.08);color:var(--ft)}.pmset.col{background:var(--fc);color:var(--ft)}.pmset.col .plc{color:var(--ft);opacity:.75}
.pmc .pbr{flex:none;width:3px;border-radius:2px;background:var(--fill,#ddd)}
.pmc .pbd{flex:1;min-width:0}
.pmc .pt1{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:600;min-width:0}
.pmc .pds{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;line-height:1.3;color:var(--ink);margin-top:1px;overflow-wrap:anywhere}
.pmc .pps{font-size:12px;color:var(--mut);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pmc .pdu{flex:none;align-self:flex-start;font-size:11px;font-weight:500;color:var(--mut);background:var(--fill,#eee);border-radius:9px;padding:2px 6px;font-variant-numeric:tabular-nums}
.pmc .pim{flex:none;width:44px;height:30px;border-radius:6px;object-fit:cover;align-self:flex-start;background:var(--fill)}
.pmc .pokc{display:none;width:18px;height:18px;border-radius:9px;background:#34c759;color:#fff;place-items:center;flex:none}
.pmr.fet .pmc .pokc{display:inline-grid}.pmr.fet .pmc .pbd,.pmr.fet .pmc .phh,.pmr.fet .pmc .pim{opacity:.45}
.pmes{font-size:10px;font-weight:700;padding:1px 5px;border-radius:5px;background:var(--e,#ececf0);color:var(--et,#1c1c1e)}
.pmx .pmc{align-items:center;min-height:36px;padding-top:6px;padding-bottom:6px;font-size:13px;color:var(--ink2,var(--mut))}
.pmx .pmc .pbd{display:block;overflow-wrap:anywhere}.pmx .pmc .pbd b{font-weight:500;color:var(--ink)}.pmx .pmc .phh small{display:block;font-size:10px;color:var(--mut)}
.pmx .pmc .pbr{height:auto;align-self:stretch}
.pmw .pmc{font-weight:700}.pmw .pmc .pbd b{letter-spacing:.06em}
.pmnow{position:relative;height:0;z-index:2}
.pmnow i{position:absolute;left:48px;right:0;top:-1px;height:2px;background:#ff3b30}
.pmnow i::before{content:"";position:absolute;left:-5px;top:-4px;width:10px;height:10px;border-radius:5px;background:#ff3b30}
.pmnow span{position:absolute;right:10px;top:-10px;font-size:11px;font-weight:600;color:#fff;background:#ff3b30;border-radius:9px;padding:1px 8px;font-variant-numeric:tabular-nums}
.pmnow.bo span{background:#34c759}.pmnow.bo i,.pmnow.bo i::before{background:#34c759}
.pmdrag{z-index:6;box-shadow:0 12px 30px rgba(0,0,0,.22);transition:none!important;position:relative}
.pmdrag .pmc{background:var(--card)}
.pml.pmarr .pmr:not(.pmdrag),.pml.pmarr .pmset:not(.pmdrag){transition:transform .22s cubic-bezier(.2,.9,.25,1)}
.pml.pmarr .pmset{position:relative;top:auto}
.pmbuit{padding:28px 16px;text-align:center;color:var(--mut);font-size:15px}
.pmtb{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:20;display:flex;gap:4px;padding:5px;border-radius:26px;background:var(--lgBg,var(--glass,rgba(255,255,255,.8)));backdrop-filter:blur(18px) saturate(180%);-webkit-backdrop-filter:blur(18px) saturate(180%);box-shadow:var(--lgSh,0 6px 22px rgba(0,0,0,.14)),0 6px 22px rgba(0,0,0,.12);border:.5px solid var(--sep,rgba(0,0,0,.08))}
.pmtb button{border:0;background:none;color:var(--tint,#007aff);font-size:14px;font-weight:600;padding:8px 12px;border-radius:21px;cursor:pointer;display:flex;align-items:center;gap:4px;white-space:nowrap}
.pmtb button:active{background:var(--fill)}
@media(min-width:761px){.pmtb{display:none}}
#hshc:has(.pmsh) > .top > .t{display:none}
.pmsh h2{margin:2px 0 14px;font-size:22px}
.pmsh label{display:block;font-size:13px;color:var(--mut);margin:14px 0 6px;text-transform:none;letter-spacing:0}
.pmsh input,.pmsh textarea{font-size:16px}
.pmsh textarea{resize:none}
.pmg2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pmgr{background:var(--fill2,rgba(118,118,128,.08));border-radius:12px;margin-top:16px;overflow:hidden}
.pmli{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:46px;padding:4px 14px;font-size:16px;color:var(--ink)}
.pmli+.pmli{border-top:.5px solid var(--sep,var(--bd))}
.pmli input{width:96px;text-align:right;margin:0;background:transparent;border:0;padding:6px 0;font-variant-numeric:tabular-nums}
.pmli.pbtn{cursor:pointer;color:var(--tint,#007aff)}.pmli.pbtn.pmxr{color:#ff3b30}.pmli.pbtn svg{color:var(--mut);opacity:.6}
.pmst{display:flex;align-items:center;background:var(--fill,#eee);border-radius:9px;overflow:hidden}
.pmst button{border:0;background:none;width:46px;height:32px;font-size:20px;color:var(--ink);cursor:pointer}
.pmst b{min-width:52px;text-align:center;font-size:15px;font-variant-numeric:tabular-nums;border-left:.5px solid var(--sep);border-right:.5px solid var(--sep);line-height:32px}
.pmsw{width:51px;height:31px;border-radius:16px;border:0;background:var(--fill,#e9e9eb);position:relative;cursor:pointer;transition:background .2s;flex:none}
.pmsw::after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15);transition:transform .25s cubic-bezier(.3,1.3,.5,1)}
.pmsw.on{background:#34c759}.pmsw.on::after{transform:translateX(20px)}
.pmcols{display:flex;gap:10px}
.pmcols button{width:26px;height:26px;border-radius:13px;border:.5px solid var(--sep,#ccc);cursor:pointer;padding:0}
.pmcols button.on{outline:2px solid var(--tint,#007aff);outline-offset:2px}
.pmesl{display:flex;flex-wrap:wrap;gap:6px}
.pmesl button{border:0;border-radius:8px;padding:7px 11px;font-size:14px;font-weight:600;cursor:pointer;background:var(--fill,#eee);color:var(--ink)}
.pmesl button.on{background:var(--e);color:var(--et)}
.pmdias{display:flex;flex-wrap:wrap;gap:6px}
.pmdias button{border:0;border-radius:16px;padding:7px 12px;font-size:14px;background:var(--fill,#eee);color:var(--ink);cursor:pointer}
.pmsh details{margin-top:14px}.pmsh summary{font-size:15px;color:var(--tint,#007aff);cursor:pointer;padding:6px 0}
.pmimg{position:relative;margin-top:6px}.pmimg img{width:100%;max-height:220px;object-fit:contain;border-radius:10px;background:var(--fill)}
.pmshh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 6px}
.pmshh h2{margin:0}
.pmsh .em{margin:6px 0 0}
`;
    document.head.appendChild(s);
  }
  // retard: el primer pla pendent hauria d'haver acabat (+) o encara no hauria de començar (−)
  function araM(d, hs) {
    if (!d.fecha || d.fecha !== H.today()) return null;
    const n = new Date(), ara = n.getHours() * 60 + n.getMinutes();
    let pos = d.filas.findIndex((f, i) => hs[i].ini > ara); if (pos < 0) pos = d.filas.length;
    const j = d.filas.findIndex(f => f.tipo === "plano" && !f.rodado), alg = d.filas.some(f => f.tipo === "plano" && f.rodado);
    let r = 0; if (j >= 0) { if (ara > hs[j].fin) r = ara - hs[j].fin; else if (ara < hs[j].ini && alg) r = ara - hs[j].ini }
    const fm = x => x >= 60 ? Math.floor(x / 60) + " h" + (x % 60 ? " " + x % 60 + "′" : "") : x + "′", tx = j < 0 ? "Tot rodat" : Math.abs(r) > 180 ? "" : r > 0 ? "+" + fm(r) : r < 0 ? "−" + fm(-r) : "A l'hora";
    return { pos, ara, r, tx, bo: j < 0 || r <= 0 };
  }
  function filaM(f, i, h, d) {
    const fija = f.fija && aMin(f.fija) != null ? `<i>fixa</i>` : "";
    if (f.tipo === "set") {
      const l = LOC.get(lset(f, d));
      return `<div class="pmset${BANDA.set ? " col" : ""}" data-m="fila" data-i="${i}" style="${BANDA.set ? `--fc:${BANDA.set};--ft:${R.txtSobre(BANDA.set)}` : ""}"><span class="pnm">${E(f.texto || "Set sense nom")}</span>${l ? `<span class="plc">· ${E(l.nom || "")}</span>` : ""}</div>`;
    }
    const acc = `<div class="pmact">${f.tipo === "plano" ? `<div class="pmok">${ICO.check}${f.rodado ? "Pendent" : "Rodat"}</div>` : `<span class="pmsp"></span>`}<button class="pad" data-m="dup" data-i="${i}">Duplicar</button><button class="pax" data-m="delr" data-i="${i}">Esborrar</button></div>`;
    if (f.tipo !== "plano") {
      const dur = ["proceso", "comida"].includes(f.tipo);
      return `<div class="pmr pmx${f.tipo === "wrap" ? " pmw" : ""}" data-i="${i}">${acc}<div class="pmc${BANDA[f.tipo] ? " col" : ""}" data-m="fila" data-i="${i}" style="${BANDA[f.tipo] ? `--fc:${BANDA[f.tipo]};--ft:${R.txtSobre(BANDA[f.tipo])}` : ""}"><div class="phh">${aHora(h.ini)}${dur ? `<small>${aHora(h.fin)}</small>` : ""}${fija}</div><i class="pbr" style="background:${BANDA[f.tipo] || "#ddd"}"></i><div class="pbd"><b>${E(f.texto || ETQ[f.tipo] || "")}</b></div>${dur ? `<span class="pdu">${+f.dur || 0}′</span>` : ""}</div></div>`;
    }
    const ec = f.escala ? escColor(f.escala) : "", fons = FILA[f.color] ? `--fc:${FILA[f.color]};--ft:${R.txtSobre(FILA[f.color])}` : "";
    const ds = String(f.desc || "").trim().split("\n")[0];
    return `<div class="pmr${f.rodado ? " fet" : ""}" data-i="${i}">${acc}<div class="pmc${fons ? " col" : ""}" data-m="fila" data-i="${i}" style="${fons}"><div class="phh">${aHora(h.ini)}${fija}</div><i class="pbr" style="background:${ec || "var(--fill)"}"></i><div class="pbd"><div class="pt1"><span class="pokc">${ICO.check}</span>${E(numDe(f) || "Pla")}${f.escala ? `<span class="pmes" style="${R.escStyle(f.escala)}">${E(R.escX(f.escala) || f.escala)}</span>` : ""}</div>${ds ? `<div class="pds">${E(ds)}</div>` : ""}${f.personajes ? `<div class="pps">${E(f.personajes)}</div>` : ""}</div>${f.img ? `<img class="pim" src="${R.imgUrl(f.img)}" alt="" loading="lazy">` : ""}<span class="pdu">${+f.dur || 0}′</span></div></div>`;
  }
  function citM(d) {
    const ls = (d.calls || "").split("\n").map((l, n) => ({ n, ...linia(l) })).filter(x => (x.h + x.t).trim());
    const res = ls.map(x => (x.h ? x.h.replace(/^0/, "") + " " : "") + R.enllac(x.t).t).filter(Boolean);
    const cap = `<button class="pmcc" data-m="cit"><div class="pcg"><small>Citacions</small><span class="pcr1">${res.length ? E(res.slice(0, 2).join(" · ")) + (res.length > 2 ? " · +" + (res.length - 2) : "") : "Cap citació"}</span></div>${ICO.chev}</button>`;
    if (!mCit) return `<div class="pmcard">${cap}</div>`;
    return `<div class="pmcard obert">${cap}` +
      ls.map(x => `<div class="pmcr" data-m="cl" data-n="${x.n}"><span class="pch">${E(x.h.replace(/^0/, ""))}</span><span class="pct">${R.enllacHTML(x.t) || "&nbsp;"}</span>${ICO.chev}</div>`).join("") +
      `<div class="pmcr" data-m="ready"><span class="pch">${E(d.ready || "—")}</span><span class="pct">Ready to shoot</span>${ICO.chev}</div>` +
      `<div class="pmcr" data-m="lug"><span class="pch">Lloc</span><span class="pct">${d.lugar ? (d.lugarUrl ? `<a href="${E(d.lugarUrl)}" target="_blank" rel="noopener">${E(d.lugar)}</a>` : E(d.lugar)) : `<span style="color:var(--mut)">Afegir la localització</span>`}</span>${ICO.chev}</div>` +
      `<div class="pmcr blau" data-m="cl" data-n="-1"><span class="pch">＋</span><span class="pct">Afegir una citació</span></div>` +
      `<div class="pmcr blau" data-m="cltxt"><span class="pch"></span><span class="pct">Editar-les com a text</span></div></div>`;
  }
  function pintaM() {
    cssM();
    const d = D(), hs = horas(d), pl = d.filas.filter(f => f.tipo === "plano"), ok = pl.filter(f => f.rodado).length, ci = capInfo(d), ara = araM(d, hs);
    const fin = hs.length ? hs.at(-1).fin : aMin(d.ready), min = fin - (aMin(d.ready) ?? 540), lim = (+doc.horas || 0) * 60;
    el.innerHTML = `<div class="pm">
      <div class="pmnav"><button class="pmbk" data-k="volver">${sol === doc.id && doc.proyecto === H.pj() ? "+ Un altre" : "‹ Plans"}</button><button class="pmic" data-m="mes" aria-label="Compartir i més opcions">${ICO.share}</button></div>
      ${doc.proyecto && doc.proyecto === H.pj() ? "" : `<h1 class="pmt">${E(doc.titulo || "Pla de rodatge")}</h1>`}
      <div class="pmseg">${doc.dias.map((x, i) => `<button class="${i === dia ? "on" : ""}" data-k="dia" data-i="${i}">${doc.dias.length > 1 ? "J" + (i + 1) : "Jornada"}${x.fecha ? " · " + E(dCurt(x.fecha)) : ""}</button>`).join("")}<button class="pmadd" data-k="adddia" aria-label="Afegir una jornada">+</button></div>
      <div class="pmsum">${ci.ini != null ? `<span><b>${aHora(ci.ini)}–${aHora(ci.fi)}</b>${ci.h ? " (" + E(ci.h) + ")" : ""}</span>` : ""}<span><b>${ok}/${pl.length}</b> rodats</span>${lim && min > lim ? `<span class="mal"><b>${min - lim} min</b> per sobre</span>` : ""}</div>
      ${citM(d)}
      <div class="pml">${d.filas.length ? d.filas.map((f, i) => (ara && ara.pos === i ? nowM(ara) : "") + filaM(f, i, hs[i], d)).join("") + (ara && ara.pos === d.filas.length ? nowM(ara) : "") : `<div class="pmbuit">Aquesta jornada encara no té plans.</div>`}</div>
      <div class="pmtb"><button data-m="nou" data-t="plano">＋ Pla</button><button data-m="nouX">＋ Pausa o set</button></div>
    </div>`;
  }
  const nowM = a => `<div class="pmnow${a.bo ? " bo" : ""}"><i></i><span>${aHora(a.ara)}${a.tx ? " · " + a.tx : ""}</span></div>`;
  setInterval(() => { if (doc && MQ.matches && el.querySelector(".pmnow") && !el.closest("[hidden]") && document.getElementById("hsh").hidden && !G) refresca() }, 60000);

  // rodat ↔ «ok» del guió tècnic (com a l'escriptori)
  async function setRod(f, v) {
    f.rodado = v; save();
    if (doc.gt && f.ref) { const g = (await H.col("gt")).find(x => x.id === doc.gt), p = g && g.escenas.flatMap(e => e.planos).find(x => x.id === f.ref); if (p) { p.ok = v; H.put(g, 1) } }
  }
  const nouF = t => ({ id: uid(), tipo: t, texto: t === "set" || t === "proceso" ? "" : BANDAS[t], dur: t === "plano" ? 30 : t === "proceso" ? 30 : t === "comida" ? 60 : undefined });
  function insereix(f, desp) { const fs = D().filas; if (desp) { fs.splice(fs.indexOf(desp) + 1, 0, f); return } const w = fs.findIndex(x => x.tipo === "wrap"); f.tipo === "wrap" || w < 0 ? fs.push(f) : fs.splice(w, 0, f) }
  function duplica(f) { const c = JSON.parse(JSON.stringify(f)); c.id = uid(); delete c.ref; delete c.rodado; insereix(c, f); save(); return c }
  // botó amagat dins la secció: reutilitza les accions de l'escriptori (citació, PDF, jornades…)
  function accio(k, i) { const b = document.createElement("button"); b.hidden = true; b.dataset.k = k; if (i != null) b.dataset.i = i; el.appendChild(b); b.click(); b.remove() }

  // ---------- fitxes (des de baix) ----------
  const li = (t, dins) => `<div class="pmli"><span>${t}</span>${dins}</div>`;
  const btnLi = (t, m, x, extra = "") => `<div class="pmli pbtn${x ? " pmxr" : ""}" data-m="${m}"${extra}><span>${t}</span>${x ? "" : ICO.chev}</div>`;
  function fitxaM(f) {
    MS = { f }; const i = D().filas.indexOf(f); if (i < 0) return;
    const fixa = li("Hora fixa", `<input data-mf="fija" value="${E(f.fija || "")}" placeholder="—" inputmode="numeric" enterkeyhint="done">`);
    const dur = n => li("Durada", `<span class="pmst"><button data-m="dur" data-d="-5" aria-label="Menys 5 minuts">−</button><b id="pmdv">${n}′</b><button data-m="dur" data-d="5" aria-label="Més 5 minuts">+</button></span>`);
    const peu = `<div class="pmgr">${btnLi("Duplicar", "dupf")}${doc.dias.length > 1 ? `<div class="pmli" style="flex-wrap:wrap;padding:10px 14px"><span style="width:100%;font-size:13px;color:var(--mut)">Moure a una altra jornada</span><div class="pmdias">${doc.dias.map((x, j) => j === dia ? "" : `<button data-m="mou" data-v="${j}">J${j + 1}${x.fecha ? " · " + E(dCurt(x.fecha)) : ""}</button>`).join("")}</div></div>` : ""}${btnLi(f.tipo === "plano" ? "Eliminar el pla" : "Eliminar", "delf", 1)}</div>`;
    let h;
    if (f.tipo === "plano") {
      const ext = [["angulo", "Angulació vertical"], ["posicion", "Angulació horitzontal"], ["vestuario", "Vestuari"]].concat(doc.durU === "seg" ? [["seg", "Durada del pla (seg)"]] : []);
      h = `<div class="pmshh"><h2>Pla ${E(numDe(f) || "")}</h2><button class="b" data-k="cerrar">Fet</button></div>
        <div class="pmg2"><div><label>Escena</label><input data-mf="esc" value="${E(f.esc || "")}" inputmode="decimal"></div><div><label>Pla</label><input data-mf="num" value="${E(f.num || "")}" inputmode="decimal"></div></div>
        <label>Escala</label><div class="pmesl">${R.ESC.map(([n]) => `<button data-m="esc" data-v="${n}" class="${R.escNorm(f.escala) === n ? "on" : ""}" style="${R.escStyle(n)}">${n}</button>`).join("")}</div>
        <label>Descripció</label><textarea data-mf="desc" rows="3">${E(f.desc || "")}</textarea>
        <label>Personatges</label><textarea data-mf="personajes" rows="1">${E(f.personajes || "")}</textarea>
        <div class="pmgr">${li("Rodat", `<button class="pmsw${f.rodado ? " on" : ""}" data-m="rod" aria-label="Rodat"></button>`)}${dur(+f.dur || 0)}${fixa}${li("Color", `<span class="pmcols">${FILA.map((c, j) => `<button data-m="col" data-v="${j}" class="${(f.color || 0) === j ? "on" : ""}" style="background:${c || "var(--card)"}" aria-label="Color ${j}"></button>`).join("")}</span>`)}</div>
        <label>Moviment de càmera</label><input data-mf="mov" value="${E(f.mov || "")}">
        <label>FX / notes</label><textarea data-mf="notas" rows="2">${E(f.notas || "")}</textarea>
        <details><summary>Més camps</summary>${ext.map(([k, l]) => `<label>${l}</label><input data-mf="${k}" value="${E(f[k] || "")}">`).join("")}</details>
        <label>Referència</label>${f.img ? `<div class="pmimg"><img src="${R.imgUrl(f.img)}" alt=""></div><div class="pmgr">${btnLi("Treure la imatge", "qimg", 1)}</div>` : `<label class="b2" style="display:inline-flex;margin:0">Afegir una imatge<input type="file" accept="image/*" data-mimg hidden></label>`}
        ${peu}`;
    } else if (f.tipo === "set") {
      const l = LOC.get(lset(f, D()));
      h = `<div class="pmshh"><h2>Set</h2><button class="b" data-k="cerrar">Fet</button></div>
        <label>Nom</label><input data-mf="texto" value="${E(f.texto || "")}" placeholder="SET">
        <div class="pmgr">${btnLi(l ? "📍 " + E(l.nom || "Localització") : "📍 Vincular una localització", "sloc")}${fixa}</div>${peu}`;
    } else {
      h = `<div class="pmshh"><h2>${ETQ[f.tipo] || "Franja"}</h2><button class="b" data-k="cerrar">Fet</button></div>
        <label>Text</label><input data-mf="texto" value="${E(f.texto || "")}" placeholder="${E(BANDAS[f.tipo] || "")}">
        <div class="pmgr">${["proceso", "comida"].includes(f.tipo) ? dur(+f.dur || 0) : ""}${fixa}</div>${peu}`;
    }
    H.sheet(`<div class="pmsh">${h}</div>`, () => { MS = null; if (doc && MQ.matches) refresca() });
  }
  function citLinia(n) {
    const d = D(), ls = (d.calls || "").split("\n"), x = n >= 0 ? linia(ls[n]) : { h: "", t: "" };
    MS = { cit: n };
    H.sheet(`<div class="pmsh"><div class="pmshh"><h2>${n >= 0 ? "Citació" : "Citació nova"}</h2><button class="b" data-m="clok">Fet</button></div>
      <label>Hora</label><input id="pmch" value="${E(x.h)}" placeholder="8:30" inputmode="numeric">
      <label>Qui (i on)</label><textarea id="pmct" rows="3" placeholder="Equip tècnic · Estació de França">${E(x.t)}</textarea>
      <p class="em">Per posar-hi un enllaç: [text](https://…)</p>
      ${n >= 0 ? `<div class="pmgr">${btnLi("Eliminar la citació", "cldel", 1)}</div>` : ""}</div>`, () => { MS = null });
    if (n < 0) setTimeout(() => { const c = document.getElementById("pmch"); c && c.focus() }, 350);
  }
  function desaCit() {
    const d = D(), ls = (d.calls || "").split("\n"), n = MS.cit;
    const hr = horaNet(document.getElementById("pmch").value), t = document.getElementById("pmct").value.replace(/\s*\n\s*/g, " ").trim();
    if (hr === null) return H.toast("L'hora no s'entén (p. ex. 8:30)");
    const l = (hr ? hr + " " : "") + t;
    if (n >= 0) { if (l.trim()) ls[n] = l; else ls.splice(n, 1) }
    else if (l.trim()) { const m = aMin(hr), p = hr ? ls.findIndex(x => { const a = aMin(linia(x).h); return a != null && a > m }) : -1; p < 0 ? ls.push(l) : ls.splice(p, 0, l) }
    d.calls = ls.filter(x => x.trim()).join("\n"); save(); MS = null; H.cerrar(); refresca();
  }

  // ---------- tocs a la llista ----------
  el.addEventListener("click", async e => {
    if (!doc || !MQ.matches || !el.querySelector(".pm")) return;
    const b = e.target.closest("[data-m]"); if (!b || e.target.closest("a")) return;
    const m = b.dataset.m, i = +b.dataset.i;
    if (m === "fila") {
      if (Date.now() - tapNo < 400) return;
      const ob = el.querySelector(".pmr.obert"); if (ob) return tancaR(ob);
      return fitxaM(D().filas[i]);
    }
    if (m === "cit") { mCit = !mCit; return refresca() }
    if (m === "lug") return accio("lugtria");
    if (m === "cl") return citLinia(+b.dataset.n);
    if (m === "cltxt") { MS = { txt: 1 }; return H.sheet(`<div class="pmsh"><div class="pmshh"><h2>Citacions</h2><button class="b" data-m="txtok">Fet</button></div><p class="em">Una per línia, amb l'hora al davant.</p><textarea id="pmtx" rows="8" style="margin-top:10px">${E(D().calls || "")}</textarea></div>`, () => { MS = null }) }
    if (m === "ready") { MS = { ready: 1 }; return H.sheet(`<div class="pmsh"><div class="pmshh"><h2>Ready to shoot</h2><button class="b" data-m="rdok">Fet</button></div><label>Hora</label><input id="pmrd" value="${E(D().ready || "")}" placeholder="9:00" inputmode="numeric"><p class="em">Si canvies l'hora et preguntaré si vols moure tot l'horari.</p></div>`, () => { MS = null }) }
    if (m === "nou") { const f = nouF(b.dataset.t); insereix(f); save(); refresca(); return fitxaM(f) }
    if (m === "nouX") return H.sheet(`<div class="pmsh"><div class="pmshh"><h2>Afegir</h2><button class="b2" data-k="cerrar">Cancel·lar</button></div><div class="pmgr">${btnLi("Set (canvi de localització)", "nouS", 0, ` data-t="set"`)}${btnLi("Procés o trasllat", "nouS", 0, ` data-t="proceso"`)}${btnLi("Dinar", "nouS", 0, ` data-t="comida"`)}${btnLi("Wrap", "nouS", 0, ` data-t="wrap"`)}</div></div>`);
    if (m === "mes") {
      const g = (...x) => `<div class="pmgr">${x.join("")}</div>`, a = (t, k, x) => btnLi(t, "act", x, ` data-a="${k}"`);
      return H.sheet(`<div class="pmsh"><div class="pmshh"><h2>${E(doc.titulo || "Pla de rodatge")}</h2><button class="b" data-k="cerrar">Fet</button></div>
        ${g(a("Full de citació", "cit"), a("Pla general", "gral"))}
        ${g(a("Descarregar en PDF", "pdf"), a("Descarregar en Excel", "xls"), li("Idioma", R.selLang()))}
        ${g(a("Colors", "colors"), doc.gt ? a("Plans del guió sense programar", "pend") : "", doc.gt ? a("Regenerar des del guió", "regen") : a(doc.font ? "Actualitzar amb una versió nova" : "Importar una versió nova", "nova"))}
        ${g(a("Afegir una jornada", "adddia"), doc.dias.length > 1 ? a("Esborrar aquesta jornada", "deldia", 1) : "", a("Eliminar el pla de rodatge", "delpdr", 1))}
        <p class="em">Els PDF i Excel es descarreguen; a l'iPhone s'obren i es poden compartir des d'allà.</p></div>`);
    }
    if (m === "dup") { const f = D().filas[i]; tancaR(b.closest(".pmr"), 1); duplica(f); refresca(); return H.toast("Duplicat") }
    if (m === "delr") { const f = D().filas[i]; if (!await H.confirma(f.tipo === "plano" ? `Esborrar el pla ${numDe(f)}?` : "Esborrar aquesta fila?", { ok: "Esborrar", perill: 1 })) return tancaR(b.closest(".pmr")); D().filas.splice(D().filas.indexOf(f), 1); save(); return refresca() }
  });
  // dins les fitxes
  document.getElementById("hsh").addEventListener("click", async e => {
    if (!doc || !MQ.matches) return;
    const b = e.target.closest("[data-m]"); if (!b) return; const m = b.dataset.m, f = MS && MS.f;
    if (m === "clok") return desaCit();
    if (m === "cldel") { const d = D(), ls = (d.calls || "").split("\n"); ls.splice(MS.cit, 1); d.calls = ls.filter(x => x.trim()).join("\n"); save(); MS = null; H.cerrar(); return refresca() }
    if (m === "txtok") { D().calls = document.getElementById("pmtx").value.replace(/\n{2,}/g, "\n").trim(); save(); H.cerrar(); return refresca() }
    if (m === "rdok") { const v = horaNet(document.getElementById("pmrd").value); if (!v) return H.toast("L'hora no s'entén (p. ex. 9:00)"); const d = D(), o = d.ready; d.ready = v; save(); H.cerrar(); readyOld = v; await canviReady(o, v, d); return refresca() }
    if (m === "nouS") { H.cerrar(); const nf = nouF(b.dataset.t); insereix(nf); save(); refresca(); return fitxaM(nf) }
    if (m === "act") { const k = b.dataset.a; H.cerrar(); return setTimeout(() => accio(k), 60) }
    if (!f) return;
    const i = D().filas.indexOf(f);
    if (m === "esc") { const v = b.dataset.v; f.escala = R.escNorm(f.escala) === v ? "" : v; b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b && !!f.escala)); save(); return }
    if (m === "dur") { f.dur = Math.max(0, (+f.dur || 0) + +b.dataset.d); document.getElementById("pmdv").textContent = f.dur + "′"; return save() }
    if (m === "rod") { b.classList.toggle("on"); return setRod(f, b.classList.contains("on")) }
    if (m === "col") { const j = +b.dataset.v; if (j) f.color = j; else delete f.color; b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return save() }
    if (m === "qimg") { delete f.img; delete f.imgSb; save(); return fitxaM(f) }
    if (m === "dupf") { const c = duplica(f); H.toast("Duplicat"); return fitxaM(c) }
    if (m === "delf") { if (!await H.confirma(f.tipo === "plano" ? `Esborrar el pla ${numDe(f)}?` : "Esborrar aquesta fila?", { ok: "Esborrar", perill: 1 })) return; D().filas.splice(i, 1); save(); return H.cerrar() }
    if (m === "mou") { const j = +b.dataset.v, d2 = doc.dias[j]; D().filas.splice(i, 1); const w = d2.filas.findIndex(x => x.tipo === "wrap"); w < 0 ? d2.filas.push(f) : d2.filas.splice(w, 0, f); save(); H.cerrar(); return H.toast("Mogut a la jornada " + (j + 1)) }
    if (m === "sloc") { H.cerrar(); return setTimeout(() => accio("sloc", i), 60) }
  });
  document.getElementById("hsh").addEventListener("input", e => {
    const t = e.target; if (!doc || !MS || !MS.f || !t.dataset.mf) return;
    MS.f[t.dataset.mf] = t.value; save();
    if (t.dataset.mf === "num" || t.dataset.mf === "esc") { const h2 = shc().querySelector(".pmshh h2"); if (h2 && MS.f.tipo === "plano") h2.textContent = "Pla " + numDe(MS.f) }
    if (t.tagName === "TEXTAREA") { t.style.height = "auto"; t.style.height = t.scrollHeight + "px" }
  });
  document.getElementById("hsh").addEventListener("change", async e => {
    const t = e.target; if (!doc || !MS || !MS.f) return;
    if (t.dataset.mf === "fija" && t.value.trim()) { const v = horaNet(t.value); if (v) { t.value = MS.f.fija = v; save() } }
    if (t.matches("[data-mimg]") && t.files[0]) { const f = MS.f, id = await R.subirImagen(t.files[0]); if (id) { f.img = id; delete f.imgSb; save(); fitxaM(f) } }
  });
  document.getElementById("hsh").addEventListener("focusin", e => {
    const t = e.target; if (doc && MS && MS.f && t.dataset.mf === "personajes") R.persPick(t, doc.proyecto, () => t.dispatchEvent(new Event("input", { bubbles: true })));
  });

  // ---------- gestos: lliscar i mantenir premut per moure ----------
  const obreR = r => { r.classList.add("obert"); r.querySelector(".pmc").style.transform = `translateX(${-ACT}px)` };
  function tancaR(r, ara) { if (!r) return; const c = r.querySelector(".pmc"); if (ara) c.style.transition = "none"; c.style.transform = ""; r.classList.remove("obert", "dreta", "llest"); if (ara) requestAnimationFrame(() => c.style.transition = "") }
  el.addEventListener("pointerdown", e => {
    if (!doc || !MQ.matches || e.button) return;
    const r = e.target.closest(".pml > .pmr, .pml > .pmset"); if (!r || e.target.closest(".pmact button")) return;
    const ob = el.querySelector(".pmr.obert"); if (ob && ob !== r) tancaR(ob);
    G = { r, c: r.querySelector(".pmc"), x: e.clientX, y: e.clientY, cy: e.clientY, dx: 0, mode: "", id: e.pointerId, base: r.classList.contains("obert") ? -ACT : 0, set: r.classList.contains("pmset"), plano: !!r.querySelector(".pmok") };
    G.lp = setTimeout(() => { if (G && !G.mode) iniDrag() }, 420);
  });
  el.addEventListener("pointermove", e => {
    if (!G || e.pointerId !== G.id) return;
    const dx = e.clientX - G.x, dy = e.clientY - G.y;
    if (G.mode === "drag") { G.cy = e.clientY; return movDrag() }
    if (!G.mode) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { clearTimeout(G.lp); G = null; return }
      if (Math.abs(dx) <= 10 || G.set) return;
      clearTimeout(G.lp); G.mode = "sw"; G.c.style.transition = "none";
    }
    let x = G.base + dx;
    if (x > 0 && !G.plano) x = 0;
    if (x < -ACT) x = -ACT + (x + ACT) / 3;
    if (x > 110) x = 110 + (x - 110) / 3;
    G.dx = dx; G.c.style.transform = `translateX(${x}px)`;
    G.r.classList.toggle("dreta", x > 0); G.r.classList.toggle("llest", x > 90);
  });
  const fiPunter = e => {
    if (!G || (e && e.pointerId !== G.id)) return; clearTimeout(G.lp);
    if (G.mode === "drag") return fiDrag(e && e.type === "pointercancel");
    if (G.mode === "sw") {
      const x = G.base + G.dx, r = G.r; G.c.style.transition = ""; tapNo = Date.now();
      if (x > 90 && G.plano) { tancaR(r); const f = D().filas[+r.dataset.i]; if (f) { setRod(f, !f.rodado); if (navigator.vibrate) navigator.vibrate(8); setTimeout(refresca, 260) } }
      else if (x < -ACT / 2) obreR(r); else tancaR(r);
    }
    G = null;
  };
  el.addEventListener("pointerup", fiPunter); el.addEventListener("pointercancel", fiPunter);
  el.addEventListener("touchmove", e => { if (G && G.mode) e.preventDefault() }, { passive: false });
  el.addEventListener("contextmenu", e => { if (MQ.matches && e.target.closest(".pml")) e.preventDefault() });
  function iniDrag() {
    const l = el.querySelector(".pml"), rs = [...l.querySelectorAll(":scope > .pmr, :scope > .pmset")];
    G.mode = "drag"; G.rows = rs; G.from = rs.indexOf(G.r); G.to = G.from; G.sy0 = window.scrollY;
    G.tops = rs.map(x => { const b = x.getBoundingClientRect(); return { t: b.top + window.scrollY, h: b.height } });
    G.h = G.tops[G.from].h; l.classList.add("pmarr"); G.r.classList.add("pmdrag"); G.r.style.transform = "scale(1.02)";
    if (navigator.vibrate) navigator.vibrate(12);
    const auto = () => { if (!G || G.mode !== "drag") return; const v = G.cy < 140 ? -Math.ceil((140 - G.cy) / 10) : G.cy > innerHeight - 190 ? Math.ceil((G.cy - innerHeight + 190) / 10) : 0; if (v) { window.scrollBy(0, v); movDrag() } G.raf = requestAnimationFrame(auto) };
    G.raf = requestAnimationFrame(auto);
  }
  function movDrag() {
    const dy = G.cy + window.scrollY - (G.y + G.sy0), cen = G.tops[G.from].t + G.h / 2 + dy;
    G.r.style.transform = `translateY(${dy}px) scale(1.02)`;
    let to = 0; G.tops.forEach((x, j) => { if (j !== G.from && x.t + x.h / 2 < cen) to++ }); G.to = to;
    G.rows.forEach((x, j) => { if (j === G.from) return; const s = G.from < to ? (j > G.from && j <= to ? -G.h : 0) : (j >= to && j < G.from ? G.h : 0); x.style.transform = s ? `translateY(${s}px)` : "" });
  }
  function fiDrag(cancel) {
    cancelAnimationFrame(G.raf); tapNo = Date.now();
    const { from, to } = G; G = null;
    if (!cancel && from !== to) { const fs = D().filas, [f] = fs.splice(from, 1); fs.splice(to, 0, f); save() }
    refresca();
  }

  window.addEventListener("hub-colors", () => { if (doc && document.body.contains(el) && el.querySelector(".pdr")) refresca() });
  window.addEventListener("hub-sec", e => { if (e.detail === "planes" && (!doc || !H.dePj(doc))) lista() });
  window.P = { generar, abrir };
  lista();
})();
