// Importar guions tècnics i plans de rodatge des de PDF, Excel (.xlsx), CSV/TSV o un enllaç de Google Sheets (window.IMP).
// Tot acaba en una taula de files (array d'arrays de text) que després es converteix a la plantilla del hub.
window.IMP = (() => {
  // ---------- lectors ----------
  function csv(t) {
    const sep = (t.split("\n")[0].match(/\t/g) || []).length > (t.split("\n")[0].match(/;/g) || []).length ? "\t" : (t.split("\n")[0].match(/;/g) || []).length > (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    const out = []; let row = [], f = "", q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++ } else if (c === '"') q = false; else f += c; continue }
      if (c === '"') q = true; else if (c === sep) { row.push(f); f = "" } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); out.push(row); row = []; f = "" } else f += c;
    }
    if (f || row.length) { row.push(f); out.push(row) }
    return out;
  }
  let pdfjs;
  async function pdf(buf) {
    pdfjs = pdfjs || await import("/vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buf }).promise, linies = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n), tc = await pg.getTextContent(), its = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, s: i.str.trim() }));
      its.sort((a, b) => b.y - a.y || a.x - b.x);
      for (const it of its) { const l = linies.length && linies[linies.length - 1]; if (l && l.pag === n && Math.abs(l.y - it.y) < 3.5) l.its.push(it); else linies.push({ pag: n, y: it.y, its: [it] }) }
    }
    linies.doc = doc; return linies; // es converteixen a files quan es coneix la capçalera
  }
  // Converteix línies de PDF en files. Les cel·les poden ocupar diverses línies (centrades verticalment):
  // cada fila s'ancora a la columna clau (pla o hora) i el text del voltant s'assigna a l'àncora més propera.
  const BANDA_RX = /^(referencia\b|refer[eè]ncia\b|\[hueco|\d{1,3}\s*·\s*[A-ZÀ-Ú]|set\b|set:|wrap|recollida|dinar|comida|lunch|esmorzar|desayuno|sopar|cena|crew call|talent call|call\b|citaci|ready to shoot|scen\s*e|escena|esc\.?\s*\d|sc\.?\s*\d|\d{1,2}[:.]\d{2}(\s*[-–]\s*\d{1,2}[:.]\d{2})?\s*·?\s+[A-ZÀ-Ú]|trasllat\b|traslado\b|preparaci|canvi de set|cambio de set|muntatge\b|montaje\b)/i;
  function pdfAFiles(linies, esCap, clau) {
    const hi = linies.findIndex(l => esCap(l.its.map(i => i.s)) >= 3);
    if (hi < 0) return linies.map(l => ({ banda: l.its.map(i => i.s).join(" ") }));
    // capçalera partida en dues línies ("MOV. DE" / "CÀMERA"): s'ajunta amb la línia de just a sobre
    const ajunta = ant => { const cap = linies[hi].its.map(i => ({ ...i })); if (ant) for (const it of ant.its) { const c = cap.find(c => Math.abs(c.x + c.w / 2 - (it.x + it.w / 2)) < 22); if (c) c.s = it.s + " " + c.s; else cap.push({ ...it }) } return cap.sort((a, b) => a.x - b.x) };
    let ant = hi > 0 && linies[hi - 1].pag === linies[hi].pag && linies[hi - 1].y - linies[hi].y < 16 ? linies[hi - 1] : null;
    if (ant && esCap(ajunta(ant).map(c => c.s)) <= esCap(linies[hi].its.map(i => i.s))) ant = null; // només si la capçalera s'entén millor
    const cap = ajunta(ant); let cen = cap.map(c => c.x + c.w / 2); const capT = cap.map(c => c.s);
    // títol del document que es repeteix a cada pàgina: no és contingut
    const titols = new Set(linies.slice(0, ant ? hi - 1 : hi).flatMap(l => l.its.map(i => i.s)).filter(x => x.length > 3).concat(["POSITION", "POSICIÓ", "POSICIÓN"]));
    const FORA = /^(set\s*:|\d{1,2}\s*h\s*wrap|wrap\b|comida\b|dinar\b|lunch\b)/i;
    const colC = it => { const x = it.x + it.w / 2; let k = 0, d = 1e9; cen.forEach((c, i) => { const e = Math.abs(c - x); if (e < d) { d = e; k = i } }); return k };
    // taules alineades a l'esquerra (capçalera i cel·les comencen al mateix x, com les de Word): la columna és la de l'esquerra més propera
    let esq = cap.map(c => c.x); const mostra = linies.slice(hi + 1, hi + 40).flatMap(l => l.its);
    const aEsq = mostra.length > 8 && mostra.filter(i => esq.some(x => Math.abs(i.x - x) < 3)).length / mostra.length > .6;
    const col = it => { if (!aEsq) return colC(it); let k = 0; esq.forEach((x, i) => { if (it.x >= x - 4) k = i }); return k };
    const kcs = [].concat(clau(capT.map(c => c.toLowerCase()))).filter(k => k >= 0), kc = kcs[0];
    const out = linies.slice(0, ant ? hi - 1 : hi).map(l => ({ banda: l.its.map(i => i.s).join(" ") }));
    out.push(capT);
    const bandes = [], items = [];
    for (const l0 of linies.slice(hi + 1)) {
      // capçalera repetida: si cada taula té amplades pròpies (una per secció), les columnes es recol·loquen
      if (esCap(l0.its.map(i => i.s)) >= 3) { const n = l0.its.slice().sort((a, b) => a.x - b.x); if (n.length === cap.length) { esq = n.map(c => c.x); cen = n.map(c => c.x + c.w / 2) } continue }
      const l = { ...l0, its: l0.its.filter(i => !titols.has(i.s)) }; if (!l.its.length) continue;
      l.its = l.its.filter(i => { if (FORA.test(i.s)) { bandes.push({ pag: l.pag, y: l.y + .1, t: i.s }); return false } return true }); // "SET: …", "WRAP" dins d'una línia amb altres textos
      if (!l.its.length) continue;
      const t = l.its.map(i => i.s).join(" ");
      if (l.its.length <= 2 && BANDA_RX.test(t) && !(kc >= 0 && l.its.some(i => col(i) === kc && /\d/.test(i.s) && !/[:.]\d{2}\s+[A-Z]/.test(t)))) { bandes.push({ pag: l.pag, y: l.y, t }); continue }
      l.its.forEach(i => items.push({ ...i, pag: l.pag, c: col(i) }));
    }
    // àncores: elements a la columna clau
    const anc = [];
    const cand = items.filter(i => (kcs.includes(i.c) && i.s.trim() && i.s.trim() !== "-" || (i.c === kc && i.s.trim())) && /[A-Za-z0-9À-ú]/.test(i.s));
    // un text sense xifres just a sobre d'un altre de la mateixa columna (p. ex. "SCEN" / "E: 01") no obre fila pròpia
    cand.filter(i => /\d/.test(i.s) || !cand.some(o => o !== i && o.pag === i.pag && o.c === i.c && i.y - o.y > 0 && i.y - o.y < 16)).forEach(i => { if (!anc.some(a => a.pag === i.pag && Math.abs(a.y - i.y) < 5)) anc.push({ pag: i.pag, y: i.y, cel: cap.map(() => []) }) });
    // distància màxima a l'àncora: segons l'espai habitual entre files (taules atapeïdes → més curta)
    const gaps = anc.map(a => anc.filter(b => b.pag === a.pag && b.y < a.y).reduce((m, b) => Math.min(m, a.y - b.y), 1e9)).filter(g => g < 1e9).sort((a, b) => a - b);
    const maxD = gaps.length ? Math.max(12, Math.min(60, gaps[gaps.length >> 1] * .75)) : 60;
    const entre = (pag, y1, y2) => bandes.some(b => b.pag === pag && b.y < Math.max(y1, y2) && b.y > Math.min(y1, y2));
    // pàgines sense cap fila (notes al final del document): són text, no plans
    const ambFiles = new Set(anc.map(a => a.pag));
    for (const it of items.filter(i => !ambFiles.has(i.pag))) bandes.push({ pag: it.pag, y: it.y, t: it.s });
    for (const it of items.filter(i => ambFiles.has(i.pag))) {
      let best = null, d = 1e9;
      for (const a of anc) { if (a.pag !== it.pag || entre(it.pag, it.y, a.y)) continue; const e = Math.abs(a.y - it.y); if (e < d) { d = e; best = a } }
      if (!best || d > maxD) { best = { pag: it.pag, y: it.y, cel: cap.map(() => []), orfe: 1 }; anc.push(best) }
      best.cel[it.c].push(it);
    }
    // fragments orfes petits (una cel·la de diverses línies que s'allunya de la seva fila): tornen a la fila més propera
    for (const o of anc.filter(a => a.orfe && a.cel.filter(c => c.length).length < 3)) {
      let best = null, d = 1e9; for (const a of anc) { if (a.orfe || a.pag !== o.pag || entre(o.pag, o.y, a.y)) continue; const e = Math.abs(a.y - o.y); if (e < d) { d = e; best = a } }
      if (best && d <= 60) { o.cel.forEach((c, i) => best.cel[i].push(...c)); o.buit = 1 }
    }
    // imatges de referència: l'espai sense text just a sobre d'una fila (p. ex. sota «REFERENCIA · Plano A2»)
    // si hi ha una columna d'imatges (Photostory, Imatge…), la imatge és a la mateixa fila, dins d'aquesta columna
    const ic = R.mapa(capT.map(c => c.toLowerCase())).img, gMed = gaps.length ? gaps[gaps.length >> 1] : 60;
    const refCol = a => {
      const mat = anc.filter(b => !b.orfe && !b.buit && b.pag === a.pag && kcs.some(k => /^\s*([A-Z]?\d+(?:[.,]\d+)?[A-Z]?|\d{1,2}[:.]\d{2}\s*([-–]\s*\d{1,2}[:.]\d{2})?)\s*$/i.test(b.cel[k] ? b.cel[k].map(i => i.s).join(" ") : ""))) /* només files de pla (també «2.1» o una hora), no «SCENE: 01» */, dalt = mat.filter(b => b.y > a.y).reduce((m, b) => Math.min(m, b.y), 1e9), baix = mat.filter(b => b.y < a.y).reduce((m, b) => Math.max(m, b.y), -1e9);
      const sobre = linies.filter(l => l.pag === a.pag && l.y > a.y + 18).reduce((m, l) => Math.min(m, l.y), 1e9); // text de sobre (barra d'escena, fila anterior)
      const y1 = Math.min(dalt < 1e9 ? (dalt + a.y) / 2 : 1e9, sobre < 1e9 ? sobre - 4 : a.y + gMed * .65), y0 = baix > -1e9 ? (baix + a.y) / 2 : a.y - gMed * .65;
      return { doc: linies.doc, pag: a.pag, y0, y1, x0: ic > 0 ? (cen[ic - 1] + cen[ic]) / 2 : 0, x1: ic < cen.length - 1 ? (cen[ic] + cen[ic + 1]) / 2 : null, fila: 1 };
    };
    const ref = a => { if (a.orfe || !linies.doc) return null; if (ic != null) return refCol(a); const dalt = linies.filter(l => l.pag === a.pag && l.y > a.y + 6).reduce((m, l) => Math.min(m, l.y), 1e9), y0 = a.y + 11, y1 = dalt < 1e9 ? dalt - 3 : null; return y1 == null || y1 - y0 > 45 ? { doc: linies.doc, pag: a.pag, y0, y1 } : null };
    const tot = anc.filter(a => !a.buit).map(a => { const fila = a.cel.map(c => c.sort((p, q) => q.y - p.y || p.x - q.x).map(i => i.s).join(" ")); fila._ref = ref(a); return { pag: a.pag, y: a.y, fila } }).concat(bandes.map(b => ({ pag: b.pag, y: b.y, banda: b.t })));
    tot.sort((a, b) => a.pag - b.pag || b.y - a.y);
    tot.forEach(x => out.push(x.banda != null ? { banda: x.banda } : x.fila));
    return out;
  }
  async function xlsx(buf) {
    const X = await (window.ExcelJS ? Promise.resolve(window.ExcelJS) : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "/vendor/exceljs.min.js"; s.onload = () => ok(window.ExcelJS); s.onerror = ko; document.head.appendChild(s) }));
    const wb = new X.Workbook(); await wb.xlsx.load(buf); const fulls = [];
    wb.eachSheet(ws => {
      const rows = [], imgs = [];
      ws.eachRow({ includeEmpty: false }, r => { const a = []; r.eachCell({ includeEmpty: true }, (c, i) => { const v = c.value, f = v && typeof v === "object" && v.formula; const u = f && (f.match(/IMAGE\(\s*"([^"]+)"/i) || [])[1]; if (u) imgs.push({ fila: r.number, col: i - 1, url: u }); a[i - 1] = u ? "" : String(c.text ?? "").trim() }); const fa = Array.from(a, x => x || ""); fa._n = r.number; rows.push(fa) });
      // imatges enganxades al full (a sobre d'una cel·la)
      try { ws.getImages().forEach(im => { const m = wb.getImage(+im.imageId), tl = im.range && im.range.tl; if (m && m.buffer && tl) imgs.push({ fila: Math.floor(tl.nativeRow ?? tl.row) + 1, col: Math.floor(tl.nativeCol ?? tl.col), buf: m.buffer, ext: m.extension || "png" }) }) } catch (e) { }
      fulls.push({ nom: ws.name, rows, imgs });
    });
    return fulls;
  }
  // Retorna una llista de "fulls": [{nom, rows}] o, per a PDF, [{nom, linies}]
  async function llegir(font) {
    if (typeof font === "string") { // enllaç de Google Sheets
      const r = await fetch("/api/importar?url=" + encodeURIComponent(font)), t = await r.text();
      if (!r.ok) throw new Error(t && t.length < 300 && !/^\s*</.test(t) ? t : "No s'ha pogut llegir el full. Comprova l'enllaç i que estigui compartit com a «Qualsevol amb l'enllaç».");
      const rows = csv(t);
      // el llibre en Excel porta també les imatges: es fa servir el full que coincideix amb el de l'enllaç
      try {
        const rx = await fetch("/api/importar?format=xlsx&url=" + encodeURIComponent(font));
        if (rx.ok) {
          const fs = await xlsx(await rx.arrayBuffer()), clau = rows.slice(0, 12).flat().map(x => String(x).trim()).filter(x => x.length > 2);
          const punts = f => { const tx = new Set(f.rows.slice(0, 40).flat()); return clau.filter(x => tx.has(x)).length };
          const millor = fs.slice().sort((a, b) => punts(b) - punts(a))[0];
          if (millor && punts(millor) >= Math.min(3, clau.length)) return [{ ...millor, nom: "Google Sheets" }];
        }
      } catch (e) { }
      return [{ nom: "Google Sheets", rows }];
    }
    const nom = font.name.toLowerCase(), buf = await font.arrayBuffer();
    if (nom.endsWith(".pdf")) return [{ nom: font.name, linies: await pdf(buf) }];
    if (nom.endsWith(".xlsx") || nom.endsWith(".xlsm")) return xlsx(buf);
    let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf) } catch (e) { t = new TextDecoder("windows-1252").decode(buf) } // CSV d'Excel a Windows
    return [{ nom: font.name, rows: csv(t.replace(/^\uFEFF/, "")) }];
  }
  const files = (full, esCap, clau) => full.linies ? pdfAFiles(full.linies, esCap, clau || (() => 0)) : full.rows;
  const net = s => String(s || "").trim();

  // escala: "*MCU" → PMC; "PG -TO- PMC" → "PG → PMC"
  const esc = v => { v = String(v || "").replace(/^[^A-Za-zÀ-ú]+/, "").replace(/\bclose-?\s?up\b/i, "PP").trim();
    if (/\s\/\s/.test(v)) return v.split(/\s*\/\s*/).map(p => R.escNorm(p) || p).join(" / "); /* alternatives: "PG / PC" */ const ps = v.split(/\s*-?\s*\bto\b\s*-?\s*|\s*→\s*/i).filter(Boolean); return ps.length > 1 ? ps.map(p => R.escNorm(p) || p).join(" → ") : R.escNorm(v) || v };
  // ---------- guió tècnic ----------
  const cGT = cs => { const l = cs.map(c => net(c).toLowerCase()); return R.compta(l) };
  function aGT(fulls) {
    const escenes = []; let cur = null;
    const nn = n => String(n).trim().replace(/^0+(?=\d)/, "").toUpperCase();
    const nova = (num0, extra = {}) => { const num = nn(num0); cur = escenes.find(e => e.num === num); if (!cur) { cur = { id: R.uid(), num, intext: "", lugar: "", momento: "", planos: [], ...extra }; escenes.push(cur) } };
    for (const full of fulls) {
      const rs = files(full, cGT, cab => { const m = R.mapa(cab); return m.num != null ? m.num : 0 }); const hi = rs.findIndex(r => Array.isArray(r) && cGT(r) >= 3); if (hi < 0) continue;
      const mapa = R.mapa(rs[hi].map(c => net(c).toLowerCase()));
      // la primera escena pot anar just abans de la capçalera («1 · AZOTEA 1 (15:00–17:00)»)
      const pre = rs.slice(0, hi).map(r => Array.isArray(r) ? r.map(net).filter(Boolean).join(" ") : net(r.banda)).reverse().find(t => /^\d{1,3}[a-z]?\s*·\s*[A-ZÀ-Ú]/.test(t));
      for (const r of (pre ? [{ banda: pre }] : []).concat(rs.slice(hi + 1))) {
        const vals = Array.isArray(r) ? r.map(net) : [net(r.banda)], plens = vals.filter(Boolean);
        if (!plens.length) continue;
        // banda d'escena: "ESC 3 · INT. CASA - DIA" o "SC 3 ..." en una sola cel·la
        const be = plens.filter(x => !/^(notes|notas|notes)\s*:?$|^✓$/i.test(x)).join(" ").replace(/^S\s*C\s*E\s*N\s*E/i, "SCENE").match(/^(?:esc(?:ena)?|sc(?:ene)?|seq)\s*\.?\s*:?\s*(\d+[a-z]?)\b\s*[·.\-:|]?\s*(.*)$/i);
        const bn = !be && plens.length <= 2 && plens.join(" ").match(/^(\d{1,3}[a-z]?)\s*·\s*([A-ZÀ-Ú].*)$/);
        if (bn) { const hora = (bn[2].match(/\(([^)]*\d[^)]*)\)\s*$/) || [])[1] || "", resta = bn[2].replace(/\s*\([^)]*\)\s*$/, "").trim(), ie = resta.match(/^(INT\.?\/EXT|INT|EXT)\.?\s*/i), lm = resta.replace(/^(INT\.?\/EXT|INT|EXT)\.?\s*/i, "").split(/\s+[-–·]\s+/); nova(bn[1], { intext: ie ? ie[1].toUpperCase().replace(".", "") : "", lugar: (lm[0] || "").trim(), momento: (lm[1] || hora || "").trim() }); continue }
        if (/^(referencia|refer[eè]ncia)\b|^\[hueco/i.test(plens.join(" "))) continue; // files de referència d'imatges
        if (be) { let resta = be[2]; const pg = resta.match(/(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*P[ÀÁA]GS?\.?\s*(.*)$/i); if (pg) resta = resta.slice(0, pg.index).trim(); resta = resta.replace(/\s*\b(POSITION|POSICIÓ|POSICIÓN)\b\s*/gi, " ").trim(); const ie = resta.match(/^(INT\.?\/EXT|INT|EXT)\.?\s*/i), lm = resta.replace(/^(INT\.?\/EXT|INT|EXT)\.?\s*/i, "").split(/\s+[-–·]\s+/); nova(be[1], { intext: ie ? ie[1].toUpperCase().replace(".", "") : "", lugar: (lm[0] || "").trim(), momento: (lm[1] || "").trim(), paginas: pg ? pg[1] : "", sinopsis: pg ? pg[2].trim() : "" }); continue }
        if (!Array.isArray(r)) continue;
        const o = { id: R.uid() }; for (const [k, i] of Object.entries(mapa)) if (k !== "img") o[k] = net(r[i]).replace(/^\[\s*(no\s*especif\s*icado|no\s*especif\s*icat|sin\s*especificar|n\/a)\s*\]$/i, "");
        if (!o.num && !o.desc && !o.sujeto && !o.dialogo) continue; // files buides de plantilla
        if (o.num && !Object.entries(o).some(([k, v]) => !["id", "num", "esc"].includes(k) && v && v !== "-")) continue; // només el número: fila buida
        if (o.esc && !/\d/.test(o.esc)) { o.notas = [o.esc, o.notas].filter(Boolean).join(" "); delete o.esc }
        if (!o.esc && o.num) { const [e2, n2] = R.plNorm("", o.num); if (e2) { o.esc = e2; o.num = n2 } } // «4.3» sense columna d'escena = escena 4, pla 3
        else if (o.esc && o.num) o.num = R.plNorm(nn(o.esc), o.num)[1];
        const n = o.esc ? nn(o.esc) : (cur ? cur.num : "1"); delete o.esc;
        if (!cur || cur.num !== n) nova(n, { intext: (o.intext || "").toUpperCase().replace(/\./g, ""), lugar: o.set || "" });
        delete o.intext; if (o.escala) o.escala = esc(o.escala); if (o.dur) o.dur = String(parseInt(o.dur) || ""); if (!o.set) o.set = cur.lugar || "";
        if (r._ref) o._ref = r._ref; if (r._n) { o._n = r._n; o._full = full }
        cur.planos.push(o);
      }
    }
    // imatges dels fulls d'Excel/Sheets: cada una va al pla de la seva fila o, si és en una fila de referència, al pla de just a sota
    for (const full of fulls) for (const im of (full.imgs || [])) {
      const ps = escenes.flatMap(e => e.planos).filter(p => p._full === full && p._n >= im.fila).sort((a, b) => a._n - b._n), p = ps[0];
      if (p && !p._img) p._img = im;
    }
    return escenes;
  }
  // baixa, retalla i puja les imatges de referència; cada pla queda amb img = id de l'arxiu
  let pagCache = new Map();
  async function pagina(doc, n) {
    const k = n; if (pagCache.has(k) && pagCache.get(k).doc === doc) return pagCache.get(k);
    const pg = await doc.getPage(n), sc = Math.min(3, 4200 / pg.getViewport({ scale: 1 }).width), vp = pg.getViewport({ scale: sc }), cv = document.createElement("canvas"); cv.width = vp.width; cv.height = vp.height;
    await pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise; const o = { doc, cv, sc, h: vp.height / sc }; pagCache.set(k, o); return o;
  }
  // retall sense marges blancs ni línies de taula; null si no hi ha cap imatge (només text o buit)
  function retalla(cv, x0, y0, w, h) {
    const d = cv.getContext("2d").getImageData(x0, y0, w, h).data, k = (() => { // fons: blanc o el color de la cel·la (el més repetit a les vores del retall)
      const n = {}; let best = 0, bk = 0; const vot = (x, y) => { const i = (y * w + x) * 4, q = (d[i] >> 3) + "," + (d[i + 1] >> 3) + "," + (d[i + 2] >> 3); n[q] = (n[q] || 0) + 1; if (n[q] > best) { best = n[q]; bk = i } };
      for (let x = 0; x < w; x += 4) { vot(x, 1); vot(x, h - 2) } for (let y = 0; y < h; y += 4) { vot(1, y); vot(w - 2, y) } return bk })();
    const fons = i => (d[i] > 222 && d[i + 1] > 222 && d[i + 2] > 222) || (Math.abs(d[i] - d[k]) < 10 && Math.abs(d[i + 1] - d[k + 1]) < 10 && Math.abs(d[i + 2] - d[k + 2]) < 10);
    const colN = new Array(w).fill(0), filN = new Array(h).fill(0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!fons((y * w + x) * 4)) { colN[x]++; filN[y]++ }
    const trams = (arr, tot) => { const r = []; let a = -1; arr.forEach((v, i) => { const ple = v > tot * .25; if (ple && a < 0) a = i; if ((!ple || i === arr.length - 1) && a >= 0) { const b = ple ? i : i - 1; if (b - a > 12) r.push([a, b]); a = -1 } }); return r };
    const tc = trams(colN, h), tf = trams(filN, w); if (!tc.length || !tf.length) return null;
    // en vertical, el tram més alt (així no s'hi colen barres d'escena ni trossos de la imatge veïna); en horitzontal, totes les imatges de la tira
    const alt = tf.reduce((m, t) => t[1] - t[0] > m[1] - m[0] ? t : m, tf[0]);
    const bx = tc[0][0], ex = tc[tc.length - 1][1], by = alt[0], ey = alt[1];
    let ple = 0; for (let y = by; y <= ey; y += 2) for (let x = bx; x <= ex; x += 2) if (!fons((y * w + x) * 4)) ple++;
    if (ple / (((ey - by) / 2 + 1) * ((ex - bx) / 2 + 1)) < .45) return null; // text solt, no una foto
    const out = document.createElement("canvas"), es = Math.min(1, 1600 / (ex - bx + 1)); out.width = Math.round((ex - bx + 1) * es); out.height = Math.round((ey - by + 1) * es);
    out.getContext("2d").drawImage(cv, x0 + bx, y0 + by, ex - bx + 1, ey - by + 1, 0, 0, out.width, out.height); return out;
  }
  async function imatges(escenes, st) {
    const ps = escenes.flatMap(e => e.planos).filter(p => p._ref || p._img || p._crop); let fet = 0;
    for (const p of ps) {
      st && st(`Important les imatges de referència… ${++fet} de ${ps.length}`);
      try {
        let blob = null, nom = "ref_" + (p.num || "pla");
        if (p._img && p._img.buf) blob = new Blob([p._img.buf], { type: "image/" + (p._img.ext === "jpg" ? "jpeg" : p._img.ext) }), nom += "." + p._img.ext;
        else if (p._img && p._img.url) { const r = await fetch("/api/importar?img=" + encodeURIComponent(p._img.url)); if (r.ok) { blob = await r.blob(); nom += "." + ((blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg")) } }
        else if (p._crop) { const c = p._crop, g = await pagina(c.doc, c.pag), sx = c.x0 * g.sc, sy = c.y0 * g.sc, sw = (c.x1 - c.x0) * g.sc, sh = (c.y1 - c.y0) * g.sc, k = Math.min(1, 1600 / sw), o = document.createElement("canvas"); o.width = Math.round(sw * k); o.height = Math.round(sh * k); o.getContext("2d").drawImage(g.cv, sx, sy, sw, sh, 0, 0, o.width, o.height); blob = await new Promise(ok => o.toBlob(ok, "image/jpeg", .85)); nom += ".jpg" }
        else if (p._ref) {
          const g = await pagina(p._ref.doc, p._ref.pag), y0 = p._ref.y1 == null ? 20 * g.sc : Math.max(0, Math.round((g.h - p._ref.y1) * g.sc)), y1 = Math.round((g.h - p._ref.y0) * g.sc);
          const x0 = Math.max(0, Math.round((p._ref.x0 || 0) * g.sc)), x1 = p._ref.x1 == null ? g.cv.width : Math.min(g.cv.width, Math.round(p._ref.x1 * g.sc));
          const c = y1 - y0 > 30 && x1 - x0 > 30 ? retalla(g.cv, x0, y0, x1 - x0, y1 - y0) : null; if (c) { blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", .85)); nom += ".jpg" }
        }
        if (blob) { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(nom), blob); if (a && a.id) p.img = a.id }
      } catch (e) { }
    }
    escenes.forEach(e => e.planos.forEach(p => { delete p._ref; delete p._img; delete p._n; delete p._full; delete p._crop })); pagCache = new Map();
    return ps.filter(p => p.img).length;
  }

  // ---------- storyboards (16 des. 2026) ----------
  // GT fets com a presentació (Canva, Keynote, PowerPoint): cada diapositiva té «ESCENA_N_LLOC», fotos i un peu sota cada foto
  // (descripció, «CAM MÀ/TRÍPODE», número «4.1», «HORA RODATGE: …», «p- 0» = planta). No hi ha taula: es llegeix per posició.
  // Les fotos es troben pintant la pàgina i buscant rectangles que no són del color del fons; dues fotos enganxades amb un sol peu = un pla.
  const ESC_RX = /^ESCENA[\s_]*(\d+)\s*[_\s.:-]*(.*)$/i, NUMP = /^(\d{1,2})\s*[.,]\s*(\d{1,2})$/, HORA_RX = /^HORA\s+(DE\s+)?RODA(TGE|JE)\b/i;
  const ESCALES = /^(GPG|PG|PGL|PE|PA|PMG|PML|PMC|PM|PPP|PP|PD|PC|PL|CU|MCU|MS|WS|LS|ECU)\b\.?/;
  async function esStory(linies) { // sense capçalera de taula però amb títols «ESCENA…» a les diapositives
    if (!linies || !linies.doc) return false;
    const tits = new Set(linies.filter(l => ESC_RX.test(l.its.map(i => i.s).join(" ").trim()) || l.its.some(i => ESC_RX.test(i.s))).map(l => l.pag));
    return tits.size >= Math.min(2, linies.doc.numPages) && !linies.some(l => cGT(l.its.map(i => i.s)) >= 3);
  }
  async function story(doc, st) {
    const m = pdfjs, escenes = []; let cur = null, ordre = 0;
    const nova = (num, extra) => { cur = escenes.find(e => e.num === num); if (!cur) { cur = { id: R.uid(), num, intext: "", lugar: "", momento: "", planos: [], ...extra }; escenes.push(cur) } };
    for (let n = 1; n <= doc.numPages; n++) {
      st && st(`Llegint el storyboard… diapositiva ${n} de ${doc.numPages}`);
      const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 }), sc = Math.min(1.4, 1600 / v1.width), vp = pg.getViewport({ scale: sc });
      const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const cx = cv.getContext("2d", { willReadFrequently: true }); await pg.render({ canvasContext: cx, viewport: vp }).promise;
      // textos en coordenades de la pàgina pintada (dalt-esquerra)
      const tc = await pg.getTextContent(), its = tc.items.filter(i => i.str.trim()).map(i => { const t = m.Util.transform(vp.transform, i.transform), fs = Math.hypot(t[2], t[3]) || 10 * sc, w = (i.width || 0) * sc; return { s: i.str.normalize("NFC").replace(/\s+/g, " ").trim(), x0: t[4], x1: t[4] + Math.max(w, fs * .5), y0: t[5] - fs, y1: t[5] + fs * .2, fs } });
      // fons = color més repetit a les vores
      const W = cv.width, Hh = cv.height, px = cx.getImageData(0, 0, W, Hh).data, vots = {}; let fons = [0, 0, 0], best = 0;
      const vota = (x, y) => { const i = (y * W + x) * 4, k = (px[i] >> 4) + "," + (px[i + 1] >> 4) + "," + (px[i + 2] >> 4); vots[k] = (vots[k] || 0) + 1; if (vots[k] > best) { best = vots[k]; fons = [px[i], px[i + 1], px[i + 2]] } };
      for (let x = 0; x < W; x += 3) { vota(x, 2); vota(x, Hh - 3) } for (let y = 0; y < Hh; y += 3) { vota(2, y); vota(W - 3, y) }
      // màscara per cel·les de 4 px sense el text
      const C = 4, cw = Math.ceil(W / C), ch = Math.ceil(Hh / C), cel = new Uint8Array(cw * ch), txt = new Uint8Array(cw * ch);
      for (const t of its) for (let y = Math.max(0, Math.floor(t.y0 / C) - 1); y <= Math.min(ch - 1, Math.ceil(t.y1 / C)); y++) for (let x = Math.max(0, Math.floor(t.x0 / C) - 1); x <= Math.min(cw - 1, Math.ceil(t.x1 / C)); x++) txt[y * cw + x] = 1;
      for (let cy = 0; cy < ch; cy++) for (let cxx = 0; cxx < cw; cxx++) {
        if (txt[cy * cw + cxx]) continue; let k = 0, tot = 0;
        for (let y = cy * C; y < Math.min(Hh, cy * C + C); y++) for (let x = cxx * C; x < Math.min(W, cxx * C + C); x++) { const i = (y * W + x) * 4; tot++; if (Math.abs(px[i] - fons[0]) + Math.abs(px[i + 1] - fons[1]) + Math.abs(px[i + 2] - fons[2]) > 24) k++ }
        if (k / tot > .3) cel[cy * cw + cxx] = 1;
      }
      // components connexos → rectangles plens (fotos)
      const vist = new Uint8Array(cw * ch); let rects = [];
      for (let i = 0; i < cel.length; i++) {
        if (!cel[i] || vist[i]) continue; const q = [i]; vist[i] = 1; let a = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        while (q.length) { const j = q.pop(), x = j % cw, y = (j / cw) | 0; a++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy, k = yy * cw + xx; if (xx >= 0 && yy >= 0 && xx < cw && yy < ch && cel[k] && !vist[k]) { vist[k] = 1; q.push(k) } } }
        const w = (x1 - x0 + 1) * C, h = (y1 - y0 + 1) * C;
        if (w >= 45 * sc && h >= 35 * sc && a / ((x1 - x0 + 1) * (y1 - y0 + 1)) > .5) rects.push({ x0: x0 * C, y0: y0 * C, x1: Math.min(W, (x1 + 1) * C), y1: Math.min(Hh, (y1 + 1) * C), t: [] });
      }
      // fotos fosques: s'eixamplen mentre la vora encara té píxels que no són exactament el fons
      const dif = (x, y) => { const i = (y * W + x) * 4; return Math.abs(px[i] - fons[0]) + Math.abs(px[i + 1] - fons[1]) + Math.abs(px[i + 2] - fons[2]) > 7 };
      const viva = (x0, y0, x1, y1) => { let k = 0, n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { n++; if (dif(x, y)) k++ } return n && k / n > .12 };
      for (const r of rects) for (let g = 0; g < 400; g++) { let c = 0;
        if (r.x0 > 1 && viva(r.x0 - 2, r.y0, r.x0 - 1, r.y1 - 1)) { r.x0 -= 2; c = 1 } if (r.x1 < W - 2 && viva(r.x1, r.y0, r.x1 + 1, r.y1 - 1)) { r.x1 += 2; c = 1 }
        if (r.y0 > 1 && viva(r.x0, r.y0 - 2, r.x1 - 1, r.y0 - 1) && !its.some(t => t.y1 > r.y0 - 3 && t.y0 < r.y0 && Math.min(t.x1, r.x1) > Math.max(t.x0, r.x0))) { r.y0 -= 2; c = 1 }
        if (r.y1 < Hh - 2 && viva(r.x0, r.y1, r.x1 - 1, r.y1 + 1) && !its.some(t => t.y0 < r.y1 + 3 && t.y1 > r.y1 && Math.min(t.x1, r.x1) > Math.max(t.x0, r.x0))) { r.y1 += 2; c = 1 }
        if (!c) break }
      rects = rects.filter((r, i) => !rects.some((o, j) => j < i && Math.min(r.x1, o.x1) - Math.max(r.x0, o.x0) > (r.x1 - r.x0) * .8 && Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0) > (r.y1 - r.y0) * .8)); // repetits en eixamplar
      if (rects.length >= 3) { const ar = rects.map(r => (r.x1 - r.x0) * (r.y1 - r.y0)).sort((a, b) => a - b), med = ar[ar.length >> 1]; rects = rects.filter(r => (r.x1 - r.x0) * (r.y1 - r.y0) > med * .22) } // miniatures soltes al marge
      if (rects.length > 40) rects = []; // un fons dibuixat, no fotos
      // títol de l'escena
      const tit = its.find(t => ESC_RX.test(t.s)), resta = its.filter(t => t !== tit);
      if (tit) {
        const mm = tit.s.match(ESC_RX), parts = mm[2].replace(/\*\s*\d+\s*$/, "").split(/[_]+/).map(x => x.trim()).filter(Boolean), num = String(+mm[1]);
        nova(num, { lugar: parts.join(" "), _story: 1 });
        const dalt = rects.length ? Math.min(...rects.map(r => r.y0)) : Hh;
        // al costat i sota el títol (per sobre de les fotos): hora i fps de tota l'escena
        for (const t of resta.filter(t => t.y1 <= dalt + 2 && t.y0 < tit.y1 + 60 * sc)) {
          if (HORA_RX.test(t.s)) cur._hora = cur._hora || t.s; else if (/fps/i.test(t.s)) cur._fps = (t.s.match(/(\d{2,3})\s*fps/i) || [])[1] || ""; else if (t.s.length > 2) cur._nota = [cur._nota, t.s].filter(Boolean).join(" · ");
          t.fet = 1;
        }
      }
      if (!cur || !rects.length) continue;
      // cada text va a la foto de sobre més propera (o a la de just sota si hi és més a prop); les hores, a totes les que té a sobre
      const solapa = (t, r) => Math.min(t.x1, r.x1) - Math.max(t.x0, r.x0);
      for (const t of resta.filter(t => !t.fet)) {
        const sobre = rects.filter(r => r.y1 <= t.y0 + 8 && solapa(t, r) > -12 * sc).map(r => ({ r, d: t.y0 - r.y1 })), sota = rects.filter(r => r.y0 >= t.y1 - 4 && solapa(t, r) > 0).map(r => ({ r, d: r.y0 - t.y1 }));
        if (HORA_RX.test(t.s)) { const ds = sobre.filter(o => o.d < 90 * sc && solapa(t, o.r) > 0), tocant = rects.filter(r => solapa(t, r) > 0 && r.y0 < t.y1 + 4 && r.y1 > t.y0 - 30 * sc); if (tocant.length === 1 && !ds.some(o => o.r === tocant[0] && o.d < 0)) { tocant[0].hora = t.s; continue } if (ds.length) { const mn = Math.min(...ds.map(o => o.d)); ds.filter(o => o.d < mn + 40 * sc).forEach(o => o.r.hora = t.s); continue } }
        const a = sobre.sort((p, q) => p.d - q.d || solapa(t, q.r) - solapa(t, p.r))[0], b = sota.sort((p, q) => p.d - q.d)[0];
        let r = b && b.d < 20 * sc && (!a || a.d > 70 * sc) ? b.r : a ? a.r : b ? b.r : null;
        if (!r) { const cx0 = (t.x0 + t.x1) / 2; r = rects.slice().sort((p, q) => Math.abs((p.x0 + p.x1) / 2 - cx0) - Math.abs((q.x0 + q.x1) / 2 - cx0))[0] }
        if (HORA_RX.test(t.s)) r.hora = r.hora || t.s; else r.t.push(t);
      }
      // fotos enganxades (gairebé tocant-se, a la mateixa alçada): si una no té peu, va amb la del costat
      for (let canvi = true; canvi;) {
        canvi = false;
        for (const r of rects) for (const o of rects) {
          if (r === o || r.mort || o.mort) continue; const gap = o.x0 - r.x1, vs = Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0), hmin = Math.min(r.y1 - r.y0, o.y1 - o.y0);
          const creua = [...r.t, ...o.t].some(t => solapa(t, r) > 4 && solapa(t, o) > 4); // un peu centrat sota les dues
          if (gap > -4 && vs > hmin * .6 && (gap < 8 * sc || (gap < 32 * sc && (creua || (!r.t.length) !== (!o.t.length))))) { r.x0 = Math.min(r.x0, o.x0); r.x1 = Math.max(r.x1, o.x1); r.y0 = Math.min(r.y0, o.y0); r.y1 = Math.max(r.y1, o.y1); r.t.push(...o.t); r.hora = r.hora || o.hora; o.mort = 1; canvi = true }
        }
      }
      rects = rects.filter(r => !r.mort);
      // ordre de lectura: per files i d'esquerra a dreta
      rects.sort((a, b) => a.y0 - b.y0); const files = [];
      for (const r of rects) { const f = files.find(f => Math.abs(f.y - r.y0) < (r.y1 - r.y0) * .45); if (f) f.rs.push(r); else files.push({ y: r.y0, rs: [r] }) }
      const ord = files.flatMap(f => f.rs.sort((a, b) => a.x0 - b.x0));
      for (const r of ord) {
        const ts = r.t.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
        const o = { id: R.uid(), num: "", escala: "", posicion: "", soporte: "", lente: "", desc: "", notas: "", set: "", _ord: ordre++ };
        const nota = [], desc = [];
        for (const t of ts) {
          let s = t.s; const nm = s.match(/^(\d{1,2}\s*[.,]\s*\d{1,2})(?:\s+(.*))?$/);
          if (nm) { if (!o.num) o.num = nm[1].replace(/\s/g, "").replace(",", "."); if (!nm[2]) continue; s = nm[2] }
          if (/^p\s*-\s*\d+$/i.test(s)) { o.set = "PLANTA " + s.replace(/\D/g, ""); continue }
          if (/^(fora|exterior)\b/i.test(s)) { o.set = s.toUpperCase(); continue }
          const cam = s.match(/^\(?\s*(?:CAM(?:ERA)?\s+)?(M[AÀ](?:\s+LLIURE)?|TR[IÍ]PODE|SLIDER|STEADY(?:CAM)?|GIMBAL|DRON|DRONE|GRUA|TRAVELLING|DOLLY)(?=$|[\s(,.;])(.*)$/i);
          if (cam && (/^\(?\s*CAM/i.test(s) || s.length < 40)) { const v = (cam[1] + cam[2]).replace(/\s+/g, " ").trim(); o.soporte = [o.soporte, v.charAt(0) + v.slice(1).toLowerCase()].filter(Boolean).join(" / "); continue }
          if (/^\(.*\)$/.test(s) || /^en aquest\b/i.test(s) || /^\/\//.test(s)) { nota.push(s.replace(/^\(\s*|\s*\)$/g, "")); continue }
          desc.push(s);
        }
        o.desc = desc.join(" ").replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").trim();
        const e = o.desc.match(ESCALES); if (e) { o.escala = R.escNorm(e[1]) || e[1]; o.desc = o.desc.slice(e[0].length).trim() }
        const mm = o.desc.match(/\b(\d{2,3})\s?mm\b/i); o.lente = mm ? mm[1] + "mm" : /\bTELE\b/i.test(o.desc) ? "Tele" : "";
        const pos = o.desc.match(/\b(lateral|frontal|de darrere|des de darrere|darrere|¾|3\/4|zenital|picat|contrapicat|subjectiva|360)\b/i); if (pos) o.posicion = pos[1].replace(/^(des de |de )/i, "").toLowerCase();
        const hora = r.hora || cur._hora; if (hora) nota.unshift("Hora: " + hora.replace(HORA_RX, "").replace(/^[\s:]+/, "").replace(/[!¿?]+/g, "").trim() + (/[¿?]/.test(hora) ? " (?)" : ""));
        if (cur._fps) o.fps = cur._fps;
        if (/no cal\b/i.test(o.desc)) nota.push("Opcional");
        o.notas = nota.join(" · ");
        o._crop = { doc, pag: n, x0: r.x0 / sc, y0: r.y0 / sc, x1: r.x1 / sc, y1: r.y1 / sc }; // en punts de la pàgina; es retalla a 3× en pujar-la
        cur.planos.push(o);
      }
    }
    // números: el de l'escena davant (al PDF de Gustet l'escena 2 duia 4.1…); els que falten, en ordre
    for (const e of escenes) {
      const tots = e.planos.every(p => p.num);
      e.planos.forEach(p => { if (p.num && p.num.split(".")[0] !== e.num) { p.notas = [p.notas, "Al PDF: " + p.num].filter(Boolean).join(" · "); p.num = e.num + "." + p.num.split(".")[1] } });
      if (tots) e.planos.sort((a, b) => +a.num.split(".")[1] - +b.num.split(".")[1]);
      let k = 0; e.planos.forEach(p => { if (p.num) k = Math.max(k, +p.num.split(".")[1] || 0) });
      e.planos.forEach(p => { if (!p.num) p.num = e.num + "." + (++k); if (!p.set) p.set = e.lugar; delete p._ord });
      if (e._hora) e.sinopsis = [e.sinopsis, e._hora.replace(/\s+/g, " ")].filter(Boolean).join(" · ");
      if (e._nota) e.sinopsis = [e.sinopsis, e._nota].filter(Boolean).join(" · ");
      delete e._hora; delete e._fps; delete e._nota; delete e._story;
    }
    // al GT el número és només el del pla («4.3» → escena 4, pla 3)
    escenes.forEach(e => e.planos.forEach(p => { p.num = R.plNorm(e.num, p.num)[1] }));
    return escenes.filter(e => e.planos.length);
  }

  // ---------- pla de rodatge ----------
  const CAB_PDR = { hora: ["hora", "time", "rodado", "rodat", "hora rodatge", "hora de rodaje"], num: ["pla", "pl.", "plano", "shot", "pl", "nº", "#"], esc: ["esc", "esc.", "escena", "sc", "scene"], escala: ["escala", "valor", "valor de pl", "shot size"], angulo: ["angulació", "angulación", "ang. vertical", "angle", "angulacio"], posicion: ["ang. horitzontal", "ang. horizontal", "posició", "posición"], desc: ["descripció", "descripción", "description", "acció", "acción"], mov: ["mov. de càmera", "mov. càmera", "mov. cámara", "mov. de cámara", "moviment", "movimiento", "movement", "mov"], personajes: ["personatges", "personajes", "characters", "subjecte", "sujeto"], vestuario: ["vestuari", "vestuario", "wardrobe"], notas: ["fx/notes", "fx / notes", "fx / notas", "notes", "notas", "observacions"], dur: ["durada", "duración", "dur", "dur.", "durada (min)", "duration"] };
  const cPDR = cs => { let n = 0; const l = cs.map(c => net(c).toLowerCase()); for (const ls of Object.values(CAB_PDR)) if (l.some(c => ls.includes(c))) n++; return n };
  const rang = s => { const m = String(s || "").match(/(\d{1,2})[:.h](\d{2})(?:\s*[-–a]\s*(\d{1,2})[:.h](\d{2}))?/); return m ? [+m[1] * 60 + +m[2], m[3] ? +m[3] * 60 + +m[4] : null] : null };
  function aDia(full) {
    const rs = files(full, cPDR, cab => [cab.findIndex(c => CAB_PDR.hora.includes(c)), cab.findIndex(c => ["pla", "pl.", "plano", "shot"].includes(c))]), hi = rs.findIndex(r => Array.isArray(r) && cPDR(r) >= 3), d = { id: R.uid(), fecha: "", calls: "", ready: "", filas: [] };
    const capL = hi >= 0 ? rs[hi].map(c => net(c).toLowerCase()) : [], mapa = {};
    capL.forEach((c, i) => { for (const [k, ls] of Object.entries(CAB_PDR)) if (!(k in mapa) && ls.includes(c)) { mapa[k] = i; break } });
    const calls = [];
    // abans de la capçalera: títol, data, citacions i ready to shoot
    rs.slice(0, Math.max(0, hi)).forEach(r => { const t = (Array.isArray(r) ? r.join(" ") : r.banda).trim(); if (/^set\s*:/i.test(t)) d.filas.push({ id: R.uid(), tipo: "set", texto: t.replace(/^set\s*:\s*/i, "") }); else if (/ready to shoot/i.test(t)) { const h = rang(t); if (h) d.ready = R.aHora(h[0]).padStart(5, "0") } else if (/call|citaci/i.test(t) || (rang(t) && !/^\s*(pla de|plan de|ad:|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/i.test(t))) calls.push(t); const f = t.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (f && !d.fecha) d.fecha = `${f[3].length === 2 ? "20" + f[3] : f[3]}-${f[2].padStart(2, "0")}-${f[1].padStart(2, "0")}` });
    let t0 = null;
    for (const r of rs.slice(hi + 1)) {
      const vals = Array.isArray(r) ? r.map(net) : [net(r.banda)], plens = vals.filter(Boolean), txt = plens.join(" ");
      if (!plens.length) continue;
      if (Array.isArray(r) && !d.filas.some(f => f.tipo === "plano") && !rang(txt) && (mapa.desc == null || !vals[mapa.desc]) && (mapa.num == null || !vals[mapa.num])) continue;
      const esBanda = !Array.isArray(r) || (plens.length <= 2 && !(mapa.num != null && vals[mapa.num] && /^\d/.test(vals[mapa.num])));
      if (esBanda) {
        const h = rang(txt), sense = txt.replace(/(\d{1,2})[:.h](\d{2})(\s*[-–a]\s*(\d{1,2})[:.h](\d{2}))?/, "").replace(/^[\s·:-]+|[\s·:-]+$/g, "");
        if (/ready to shoot/i.test(txt)) { if (h) d.ready = R.aHora(h[0]).padStart(5, "0"); continue }
        if (/call|citaci/i.test(txt)) { calls.push(txt); continue }
        if (/^set\b|^set:/i.test(sense)) { d.filas.push({ id: R.uid(), tipo: "set", texto: sense.replace(/^set\s*:?\s*/i, "") }); continue }
        if (/wrap/i.test(sense)) { d.filas.push({ id: R.uid(), tipo: "wrap", texto: "WRAP" }); continue }
        if (/dinar|comida|lunch|esmorzar|desayuno|breakfast|sopar|cena/i.test(sense)) { d.filas.push({ id: R.uid(), tipo: "comida", texto: sense.toUpperCase(), dur: h && h[1] ? h[1] - h[0] : 60, fija: h ? R.aHora(h[0]) : "" }); continue }
        const ult = [...d.filas].reverse().find(f => f.tipo === "plano");
        if (Array.isArray(r) && !h && ult && sense !== sense.toUpperCase()) { ult.notas = [ult.notas, sense].filter(Boolean).join(" · "); continue } // nota solta d'una cel·la, no és un procés
        if (sense) d.filas.push({ id: R.uid(), tipo: "proceso", texto: sense, dur: h && h[1] ? h[1] - h[0] : 30 });
        continue;
      }
      const g = k => { const v = mapa[k] != null ? vals[mapa[k]] || "" : ""; return v === "-" ? "" : v }, h = rang(g("hora"));
      if (h && t0 == null) t0 = h[0];
      const sg = /^\s*\d+\s*(s|seg|''|")\b/i.test(g("dur")) || /\d:\d{2}\s*-\s*\d:\d{2}/.test(g("dur")); // "5s 1:28 - 1:33": segons de cançó
      const dur = (!sg && parseInt(g("dur"))) || (h && h[1] ? h[1] - h[0] : null);
      if (!g("num") && !g("escala") && g("desc") && g("desc") === g("desc").toUpperCase()) { d.filas.push({ id: R.uid(), tipo: "proceso", texto: g("desc"), dur, _ini: h && h[0] }); continue }
      d.filas.push({ id: R.uid(), _ini: h && h[0], ...(r._ref ? { _ref: r._ref } : {}), tipo: "plano", num: g("num"), esc: g("esc"), escala: esc(g("escala")), angulo: g("angulo"), posicion: g("posicion"), desc: g("desc"), mov: g("mov"), personajes: g("personajes"), vestuario: g("vestuario"), notas: [g("notas"), sg ? "Durada: " + g("dur") : ""].filter(Boolean).join(" · "), dur });
    }
    // durades que falten: fins a l'inici de la fila següent
    d.filas.forEach((f, i) => { if (f.dur == null && ["plano", "proceso"].includes(f.tipo)) { const n = d.filas.slice(i + 1).find(x => x._ini != null || (x.tipo === "comida" && x.fija)), ni = n && (n._ini != null ? n._ini : R.aMin(n.fija)); f.dur = f._ini != null && n ? Math.max(5, ni - f._ini) : f.tipo === "proceso" ? 30 : 20 } }); // fins a la fila següent o el dinar
    // forat després del dinar fins al primer pla de la tarda (canvi de set, etc.)
    d.filas.slice().forEach(f => { if (f.tipo !== "comida" || !f.fija) return; const i = d.filas.indexOf(f), n = d.filas.slice(i + 1).find(x => x._ini != null), forat = n ? n._ini - (R.aMin(f.fija) + (f.dur || 0)) - d.filas.slice(i + 1, d.filas.indexOf(n)).reduce((t, x) => t + (["proceso", "comida"].includes(x.tipo) ? +x.dur || 0 : 0), 0) : 0; if (forat > 0 && forat < 180) d.filas.splice(i + 1, 0, { id: R.uid(), tipo: "proceso", texto: "PREPARACIÓ", dur: forat }) });
    // si el primer element comença abans del "ready to shoot" (p. ex. muntatges), el pla comença a aquella hora
    if (t0 != null && (!d.ready || R.aMin(d.ready) > t0)) d.readyReal = d.ready;
    d.filas.forEach(f => delete f._ini);
    if (t0 != null && (!d.ready || t0 < R.aMin(d.ready))) d.ready = R.aHora(t0).padStart(5, "0");
    else if (t0 != null && t0 > R.aMin(d.ready)) { const i = d.filas.findIndex(f => f.tipo !== "set"); d.filas.splice(Math.max(0, i), 0, { id: R.uid(), tipo: "proceso", texto: "PREPARACIÓ", dur: t0 - R.aMin(d.ready) }) } // del ready to shoot al primer pla
    d.calls = calls.join("\n");
    if (!d.filas.some(f => f.tipo === "wrap")) d.filas.push({ id: R.uid(), tipo: "wrap", texto: "WRAP" });
    return d;
  }

  // un PDF amb diverses jornades (com l'exporta el hub: «JORNADA 1/2», o una data diferent a dalt de cada pàgina) → un full per jornada
  function jornades(full) {
    if (!full.linies) return [full];
    const ls = full.linies, pags = [...new Set(ls.map(l => l.pag))], clau = {};
    for (const p of pags) { const t = ls.filter(l => l.pag === p).slice(0, 6).map(l => l.its.map(i => i.s).join(" ")).join(" "), j = t.match(/\b(?:JORNADA|DAY|D[IÍ]A)\s*(\d+)\s*\//i), f = t.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); clau[p] = j ? "j" + j[1] : f ? f[0] : null }
    const grups = []; let k = null;
    for (const p of pags) { if (clau[p] && clau[p] !== k) { k = clau[p]; grups.push([]) } if (!grups.length) grups.push([]); grups[grups.length - 1].push(p) }
    if (grups.length < 2) return [full];
    return grups.map((g, i) => { const l = ls.filter(x => g.includes(x.pag)); l.doc = ls.doc; return { nom: full.nom + " · " + (i + 1), linies: l } });
  }

  // ---------- diàleg comú ----------
  // tipus: "gt" o "pdr". fet(resultat) rep les escenes (gt) o les jornades (pdr).
  // fet(resultat, font): font = {id, nombre} de l'arxiu (pujat a Arxius del projecte o triat d'allà) o {url} del full de Google
  function dialeg(tipus, fet, o = {}) {
    H.sheet(`<h2 style="margin-top:0;font-size:20px;color:#000;text-transform:none;letter-spacing:0">${o.titol || "Importar " + (tipus === "gt" ? "un guió tècnic" : "un pla de rodatge")}</h2>${o.avis ? `<p class="em" style="margin-top:0">${o.avis}</p>` : ""}
      <p class="em" style="margin-top:0">Puja un PDF, un Excel (.xlsx) o un CSV${tipus === "pdr" ? " (pots pujar-ne un per jornada, en ordre)" : ""}, o enganxa l'enllaç d'un full de Google Sheets compartit com a «Qualsevol amb l'enllaç». El converteixo a la plantilla del hub i després el pots retocar.</p>
      <label class="b" style="display:inline-flex;cursor:pointer;color:#fff">Triar arxius<input type="file" id="imp-f" accept=".pdf,.xlsx,.csv,.tsv,.txt" ${tipus === "pdr" ? "multiple" : ""} hidden></label>
      <label>O enllaç de Google Sheets</label><div class="row"><input id="imp-u" placeholder="https://docs.google.com/spreadsheets/d/…"><button class="b2" id="imp-ub">Importar</button></div>
      <div id="imp-arx"></div>
      <p class="em" id="imp-st"></p>`);
    // arxius que ja són al projecte (pestanya Arxius i versions del guió): no cal tornar-los a pujar
    (async () => {
      const pj = H.pj && H.pj(); if (!pj || pj === "-") return;
      const [ps, devs] = await Promise.all([H.col("proyecto"), H.col("dev")]), p = ps.find(x => x.id === pj); if (!p) return;
      const dv = devs.find(x => x.id === "dev:" + pj.split(":")[1]) || {}, vist = new Set();
      const ls = (p.archivos || []).concat((dv.versions || []).filter(x => x.arxiu).map(x => x.arxiu)).filter(a => a && a.id && /\.(pdf|xlsx|xlsm|csv|tsv|txt)$/i.test(a.nombre || "") && !vist.has(a.id) && vist.add(a.id)).reverse();
      const box = document.getElementById("imp-arx"); if (!box || !ls.length) return;
      box.innerHTML = `<label>O un arxiu que ja és al projecte</label>${ls.slice(0, 30).map(a => `<div class="r" data-impa="${H.E(a.id)}" data-nom="${H.E(a.nombre || "")}" style="cursor:pointer"><i class="dot" style="background:${/\.pdf$/i.test(a.nombre) ? "#ff3b30" : "#34c759"}"></i><div class="g"><b>${H.E(a.nombre || "Arxiu")}</b><small>${H.E([a.de, a.data && H.fecha(a.data)].filter(Boolean).join(" · "))}</small></div></div>`).join("")}`;
      box.onclick = async e => { const r = e.target.closest("[data-impa]"); if (!r) return; st("Obrint " + r.dataset.nom + "…"); try { const res = await fetch("/api/archivo/" + r.dataset.impa); if (!res.ok) throw new Error("arxiu"); const f = new File([await res.blob()], r.dataset.nom || "arxiu.pdf"); fer([f], { id: r.dataset.impa, nombre: r.dataset.nom }) } catch (er) { st("No s'ha pogut obrir l'arxiu") } };
    })();
    const st = t => { const e = document.getElementById("imp-st"); if (e) e.textContent = t };
    // l'arxiu de la font: si és nou i hi ha un projecte obert, es puja (queda a Arxius del projecte)
    const font = async (fonts, ja) => { if (ja) return ja; const f = fonts[0]; if (typeof f === "string") return { url: f }; const pj = H.pj && H.pj(); if (!f || !pj || pj === "-") return null; try { st("Desant l'arxiu a Arxius del projecte…"); const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(f.name), f); return { id: a.id, nombre: f.name } } catch (e) { return null } };
    const fer = async (fonts, ja) => {
      try {
        st("Llegint…"); const fulls = []; for (const f of fonts) fulls.push(...await llegir(f));
        if (tipus === "gt") { let e = aGT(fulls); if (!e.some(x => x.planos.length)) for (const f of fulls) if (f.linies && f.linies.doc) { const s2 = await story(f.linies.doc, st); if (s2.length) { e = s2; break } } if (!e.length || !e.some(x => x.planos.length)) return st("No he trobat cap taula de plans. Comprova que l'arxiu té una fila de capçalera (Pla, Escala, Descripció…)."); await imatges(e, st); const fo = await font(fonts, ja); H.cerrar(); fet(e, fo) }
        else { const ds = fulls.flatMap(jornades).map(aDia).filter(d => d.filas.some(f => f.tipo === "plano")).sort((a, b) => (a.fecha || "9").localeCompare(b.fecha || "9")); if (!ds.length) return st("No he trobat cap taula de plans. Comprova que l'arxiu té una fila de capçalera (Hora, Pla, Escala, Descripció…)."); await imatges(ds.map(d => ({ planos: d.filas.filter(f => f._ref) })), st); const fo = await font(fonts, ja); H.cerrar(); fet(ds, fo) }
      } catch (e) { st("No s'ha pogut llegir: " + (e.message || e)) }
    };
    document.getElementById("imp-f").onchange = e => e.target.files.length && fer([...e.target.files]);
    document.getElementById("imp-ub").onclick = () => { const u = document.getElementById("imp-u").value.trim(); if (u) fer([u]) };
  }
  return { llegir, imatges, aGT, aDia, dialeg, csv, files, cGT, cPDR, story, esStory, jornades };
})();
