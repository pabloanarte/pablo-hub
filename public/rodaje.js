// Herramientas comunes para Guiones técnicos, Planes de rodaje y cronogramas (window.R).
window.R = (() => {
  const E = H.E;
  // ---------- escalas de plano y sus colores ----------
  const ESC = [["GPG", "#1d3557"], ["PG", "#1e88e5"], ["PS", "#00acc1"], ["PA", "#2e7d32"], ["PM", "#43a047"], ["PMC", "#9e9d24"], ["PP", "#fb8c00"], ["PPP", "#e64a19"], ["PD", "#ad1457"]];
  const SINON = { LS: "PG", WS: "PG", ELS: "GPG", EWS: "GPG", FS: "PS", PE: "PS", MLS: "PA", MS: "PM", MCU: "PMC", CU: "PP", ECU: "PPP", DETAIL: "PD", DETALLE: "PD", INSERT: "PD", INS: "PD", "PLA DETALL": "PD", "PLA SENCER": "PS", "PLANO ENTERO": "PS", "PLANO DETALLE": "PD", "PRIMER PLANO": "PP", "PLANO MEDIO": "PM", "PLANO GENERAL": "PG" };
  const escNorm = v => { const s = String(v || "").toUpperCase().trim(); if (!s) return ""; const f = s.split(/[\s/,+]|TO/)[0]; return SINON[s] || SINON[f] || (ESC.find(x => x[0] === f) || [])[0] || f };
  const escColor = v => { const x = ESC.find(x => x[0] === escNorm(v)); return x ? x[1] : ESC.every(e => e[1]) ? "#c7c7cc" : "" }; // "" = paleta sense color a les escales
  const ORDEN_ESC = ["GPG", "PG", "PS", "PA", "PM", "PMC", "PP", "PPP", "PD"];
  // Colores de bandas y filas (como en tus planes de rodaje)
  const BANDA = { set: "#f8c8cc", proceso: "#fff3b0", comida: "#a9c7f5", wrap: "#4a86e8", call: "#34c759", ready: "#7fe3f0", escena: "#3b4a5a" };
  const FILA = ["", "#ffe5e5", "#fff4cc", "#e3f6e3", "#e1efff", "#efe5ff", "#eeeeee"];

  // ---------- tiempo ----------
  const aMin = t => { const m = String(t || "").match(/(\d{1,2})[:.h](\d{2})/); return m ? +m[1] * 60 + +m[2] : null };
  const aHora = m => m == null ? "" : `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;
  const uid = () => Math.random().toString(36).slice(2, 9);

  // ---------- subir imagen (storyboard / referencia) ----------
  async function subirImagen(file) {
    if (file.size > 95 * 1024 * 1024) { H.toast("La imatge passa de 95 MB"); return null }
    H.toast("Pujant la imatge…");
    try { const a = await H.api("POST", "archivo?nombre=" + encodeURIComponent(file.name), file); H.toast("Imatge afegida"); return a.id } catch (e) { H.toast("No s'ha pogut pujar la imatge"); return null }
  }
  const imgUrl = id => "/api/archivo/" + id;

  // ---------- pegar desde Google Sheets / Excel ----------
  // Reconoce las cabeceras habituales (castellano, catalán, inglés) y las convierte a campos del guion técnico.
  const CAB = {
    esc: ["esc", "esc.", "escena", "scene", "sc", "seq"], num: ["pla", "pl.", "plano", "shot", "shot #", "pl", "nº", "n", "#", "id", "n.º"], sujeto: ["sujeto", "subjecte", "subject", "personajes", "personatges"],
    escala: ["valor de pl", "valor de plano", "escala", "shot size", "tamaño", "valor", "e", "e.", "esc. pl."], posicion: ["camera position", "posición", "posicio", "posició", "ang. horiz.", "ang. horitz.", "ang. horitzontal", "ang. horizontal", "angulo horizontal", "ángulo horizontal", "angulación horizontal", "angulació horitzontal", "horizontal angle"],
    angulo: ["angle", "angulación", "angulacio", "angulació", "ang. vert.", "ang. vertical", "angulo", "ángulo", "angulación vertical", "angulació vertical", "vertical angle", "aº", "a°", "a.", "ang.", "ang"], mov: ["movement", "movimiento", "moviment", "mov. de càmera", "mov. càmera", "mov. de camara", "mov. cámara", "mov"],
    soporte: ["equipment", "soporte", "suport", "equipo"], lente: ["lens", "lente", "òptica", "optica", "objetivo"], sonido: ["sound", "sonido", "so"], img: ["imatge", "imagen", "image", "ref.", "storyboard", "photostory", "photo story", "foto", "fotos", "referencia", "referència", "referencias", "imatges", "imágenes", "frame", "frames"],
    desc: ["description", "descripción", "descripcio", "descripció", "acció", "acción", "action", "accio"], dialogo: ["diálogo", "dialogo", "dialeg", "diàleg", "dialogue"],
    notas: ["notes", "notas", "anotaciones", "anotacions", "fx/notes", "observaciones", "luz/efectos", "luz / efectos", "llum/efectes", "luz", "llum", "iluminación", "il·luminació", "efectos"], dur: ["duración", "durada", "duration", "dur", "min. rodatge", "min. rodaje", "durada (min)", "dur. (min)", "shooting min."], fps: ["fps"], intext: ["int./ext.", "int/ext", "int.ext", "int-ext"], set: ["set", "localización", "localitzacio", "location"]
  };
  // Relaciona cada columna de la capçalera amb un camp (primer coincidències exactes, després per prefix)
  function mapa(cab) {
    const m = {}, usada = new Set();
    cab.forEach((c, i) => { for (const [k, ls] of Object.entries(CAB)) if (!(k in m) && ls.includes(c)) { m[k] = i; usada.add(i); break } });
    cab.forEach((c, i) => { if (usada.has(i)) return; for (const [k, ls] of Object.entries(CAB)) if (!(k in m) && ls.some(x => x.length > 3 && c.startsWith(x + " "))) { m[k] = i; usada.add(i); break } });
    // si "acció" i "descripció" van en columnes diferents, la segona va a acció
    const ia = cab.findIndex(c => /^acci/.test(c)); if (ia >= 0 && m.desc !== ia) m.accion = ia;
    return m;
  }
  const compta = cab => Object.keys(mapa(cab)).length;
  function pegar(texto) {
    const filas = texto.replace(/\r/g, "").split("\n").map(l => l.split("\t"));
    if (filas.length < 2) return [];
    const m = mapa(filas[0].map(c => c.trim().toLowerCase()));
    return filas.slice(1).filter(f => f.some(c => c.trim())).map(f => { const o = { id: uid() }; for (const [k, i] of Object.entries(m)) if (k !== "img") o[k] = (f[i] || "").trim(); return o });
  }

  // ---------- exportar a PDF (imprimir) ----------
  function pdf(html, apaisado = true, nom) {
    const tit = document.title; if (nom) document.title = nom;
    let z = document.getElementById("printzone"); if (!z) { z = document.createElement("div"); z.id = "printzone"; document.body.appendChild(z) }
    z.innerHTML = `<style>@page{size:A4 ${apaisado ? "landscape" : "portrait"};margin:8mm}</style>` + html;
    document.body.classList.add("printing");
    const fin = () => { document.title = tit; document.body.classList.remove("printing"); z.innerHTML = ""; window.removeEventListener("afterprint", fin) };
    window.addEventListener("afterprint", fin);
    const imgs = [...z.querySelectorAll("img")];
    Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r }))).then(() => setTimeout(() => window.print(), 100));
  }

  // ---------- exportar a Excel (con colores e imágenes) ----------
  let xl;
  const cargaExcel = () => xl || (xl = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "/vendor/exceljs.min.js"; s.onload = () => ok(window.ExcelJS); s.onerror = ko; document.head.appendChild(s) }));
  const argb = c => "FF" + String(c || "#ffffff").replace("#", "").toUpperCase();
  // hoja: {nombre, titulo, sub:[líneas], cols:[{l, w}], filas:[{banda:"texto", color} | {celdas:[...], color, colores:{i:color}, img:id, imgCol}]}
  async function excel(nombreArchivo, hojas) {
    H.toast("Preparant l'Excel…");
    const X = await cargaExcel(), wb = new X.Workbook();
    for (const h of hojas) {
      const ws = wb.addWorksheet((h.nombre || "Full").slice(0, 30), { pageSetup: { orientation: h.vertical ? "portrait" : "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      const n = h.cols.length; ws.columns = h.cols.map(c => ({ width: c.w || 14 }));
      const borde = { top: { style: "thin", color: { argb: "FFD0D0D0" } }, left: { style: "thin", color: { argb: "FFD0D0D0" } }, bottom: { style: "thin", color: { argb: "FFD0D0D0" } }, right: { style: "thin", color: { argb: "FFD0D0D0" } } };
      const banda = (txt, color, opts = {}) => { const r = ws.addRow([txt]); ws.mergeCells(r.number, 1, r.number, n); const c = r.getCell(1); c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.font = { bold: true, size: opts.size || 10, color: { argb: opts.blanco ? "FFFFFFFF" : "FF000000" } }; if (color) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(color) } }; r.height = opts.alto || 18; return r };
      if (h.titulo) banda(h.titulo, "#000000", { blanco: 1, size: 14, alto: 26 });
      (h.sub || []).forEach(s => banda(s.t || s, s.color || null, { blanco: s.blanco }));
      const capcal = () => { const cab = ws.addRow(h.cols.map(c => c.l)); cab.eachCell(c => { c.font = { bold: true, size: 9 }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(h.colorCab || "#cfe2f3") } }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.border = borde }); cab.height = 22 };
      if (!h.sinCab) capcal();
      for (const f of h.filas) {
        if (f.cab) { capcal(); continue }
        if (f.banda != null) { banda(f.banda, f.color, { blanco: f.blanco }); if (f.fmt) f.fmt(ws.lastRow, ws); continue }
        const r = ws.addRow(f.celdas);
        r.eachCell({ includeEmpty: true }, (c, i) => {
          c.alignment = { vertical: "middle", horizontal: (h.cols[i - 1] || {}).izq ? "left" : "center", wrapText: true }; c.font = { size: 9 }; c.border = borde;
          const col = (f.colores || {})[i - 1] || f.color; if (col) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(col) } };
        });
        r.height = f.alt || (f.img ? 64 : Math.max(20, 13 * Math.ceil(Math.max(...f.celdas.map((v, i) => String(v || "").length / Math.max(6, ((h.cols[i] || {}).w || 14) * 1.1)), 1))));
        if (f.img) try {
          const rs = await fetch(imgUrl(f.img)), t = rs.headers.get("content-type") || "", b = await rs.arrayBuffer();
          const ext = /png/.test(t) ? "png" : /gif/.test(t) ? "gif" : "jpeg", id = wb.addImage({ buffer: b, extension: ext });
          ws.addImage(id, { tl: { col: f.imgCol + 0.05, row: r.number - 1 + 0.05 }, ext: { width: 110, height: 80 } });
        } catch (e) { }
        if (f.fmt) f.fmt(r, ws);
      }
    }
    const buf = await wb.xlsx.writeBuffer(), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = nombreArchivo.replace(/[\\/:*?"<>|]/g, "") + ".xlsx"; a.click();
    H.toast("Excel descarregat");
  }

  // ---------- celdas editables ----------
  // Textareas que crecen solas
  const auto = el => { el.style.height = "auto"; el.style.height = el.scrollHeight + "px" };
  document.addEventListener("input", e => { if (e.target.matches("textarea.cel")) auto(e.target) });
  const ajusta = root => root.querySelectorAll("textarea.cel").forEach(auto);


  // ---------- idioma de les exportacions (PDF i Excel): ca / es / en ----------
  const L = {
    ca: { c_num: "Pl.", c_sujeto: "Subjecte", c_escala: "Escala", c_angulo: "Angulació vertical", c_posicion: "Angulació horitzontal", c_mov: "Moviment", c_soporte: "Suport", c_lente: "Òptica", c_sonido: "So", c_fps: "FPS", c_desc: "Descripció", c_accion: "Acció / diàleg", c_notas: "Notes", c_set: "Set", c_dur: "Min. rodatge", c_img: "Imatge",
      p_esc: "Esc.", p_mov: "Mov. càmera", p_personajes: "Personatges", p_vestuario: "Vestuari", p_notas: "FX / notes", p_dur: "Durada (min)", p_seg: "Durada (seg)", p_rod: "Rodatge (min)", p_img: "Ref.", p_angulo: "Angulació vertical", horario: "Horari", hora: "Hora",
      gt: "GUIÓ TÈCNIC", pdr: "PLA DE RODATGE", pdrg: "Pla de rodatge general", jornada: "JORNADA", set: "SET", proceso: "PROCÉS", comida: "DINAR", wrap: "WRAP", ready: "READY TO SHOOT", a: "a", esc: "ESC", pags: "pàg.", ad: "AD",
      t_tarea: "Tasca", t_dep: "Departament", t_ini: "Inici", t_fin: "Fi", t_dias: "Dies", t_estado: "Estat", t_resp: "Responsable", t_proy: "Projecte", sin_dep: "Sense departament", pre: "Calendari de preproducció", post: "Calendari de postproducció" },
    es: { c_num: "Pl.", c_sujeto: "Sujeto", c_escala: "Escala", c_angulo: "Angulación vertical", c_posicion: "Angulación horizontal", c_mov: "Movimiento", c_soporte: "Soporte", c_lente: "Lente", c_sonido: "Sonido", c_fps: "FPS", c_desc: "Descripción", c_accion: "Acción / diálogo", c_notas: "Notas", c_set: "Set", c_dur: "Min. rodaje", c_img: "Imagen",
      p_esc: "Esc.", p_mov: "Mov. cámara", p_personajes: "Personajes", p_vestuario: "Vestuario", p_notas: "FX / notas", p_dur: "Duración (min)", p_seg: "Duración (seg)", p_rod: "Rodaje (min)", p_img: "Ref.", p_angulo: "Angulación vertical", horario: "Horario", hora: "Hora",
      gt: "GUION TÉCNICO", pdr: "PLAN DE RODAJE", pdrg: "Plan de rodaje general", jornada: "JORNADA", set: "SET", proceso: "PROCESO", comida: "COMIDA", wrap: "WRAP", ready: "READY TO SHOOT", a: "a", esc: "ESC", pags: "págs.", ad: "AD",
      t_tarea: "Tarea", t_dep: "Departamento", t_ini: "Inicio", t_fin: "Fin", t_dias: "Días", t_estado: "Estado", t_resp: "Responsable", t_proy: "Proyecto", sin_dep: "Sin departamento", pre: "Calendario de preproducción", post: "Calendario de postproducción" },
    en: { c_num: "Shot", c_sujeto: "Subject", c_escala: "Shot size", c_angulo: "Vertical angle", c_posicion: "Horizontal angle", c_mov: "Movement", c_soporte: "Equipment", c_lente: "Lens", c_sonido: "Sound", c_fps: "FPS", c_desc: "Description", c_accion: "Action / dialogue", c_notas: "Notes", c_set: "Set", c_dur: "Shooting min.", c_img: "Image",
      p_esc: "Sc.", p_mov: "Camera move", p_personajes: "Characters", p_vestuario: "Wardrobe", p_notas: "FX / notes", p_dur: "Duration (min)", p_seg: "Length (sec)", p_rod: "Shooting (min)", p_img: "Ref.", p_angulo: "Vertical angle", horario: "Block", hora: "Time",
      gt: "SHOT LIST", pdr: "SHOOTING SCHEDULE", pdrg: "General shooting schedule", jornada: "DAY", set: "SET", proceso: "PROCESS", comida: "LUNCH", wrap: "WRAP", ready: "READY TO SHOOT", a: "to", esc: "SC", pags: "pp.", ad: "AD",
      t_tarea: "Task", t_dep: "Department", t_ini: "Start", t_fin: "End", t_dias: "Days", t_estado: "Status", t_resp: "Owner", t_proy: "Project", sin_dep: "No department", pre: "Pre-production schedule", post: "Post-production schedule" }
  };
  // valors (departaments, estats, moment del dia) en castellà i anglès
  const V = {
    es: { "Guió i drets": "Guion y derechos", "Repartiment": "Reparto", "Equip tècnic": "Equipo técnico", "Art i vestuari": "Arte y vestuario", "Material i lloguers": "Material y alquileres", "Transport i dietes": "Transporte y dietas", "Postproducció": "Postproducción", "Música i so": "Música y sonido", "Assegurances i permisos": "Seguros y permisos", "Festivals i distribució": "Festivales y distribución", "Altres": "Otros", "Aportació pròpia": "Aportación propia", "Subvenció": "Subvención", "Patrocini": "Patrocinio", "Coproducció": "Coproducción", "Productora": "Productora", "Previst": "Previsto", "Sol·licitat": "Solicitado", "Concedit": "Concedido", "Cobrat": "Cobrado", "Canvi de set / muntatge": "Cambio de set / montaje", "(continuació)": "(continuación)", "Sense set": "Sin set", "Guió": "Guion", "Producció": "Producción", "Càsting": "Casting", "Localitzacions": "Localizaciones", "Art": "Arte", "Vestuari i maquillatge": "Vestuario y maquillaje", "Fotografia": "Fotografía", "So": "Sonido", "Muntatge": "Montaje", "Grafisme": "Grafismo", "Lliuraments": "Entregas", "Distribució": "Distribución", "Pendent": "Pendiente", "En curs": "En curso", "Fet": "Hecho", "DIA": "DÍA", "NIT": "NOCHE", "MATINADA": "AMANECER", "CAPVESPRE": "ATARDECER" },
    en: { "Guió i drets": "Script & rights", "Repartiment": "Cast", "Equip tècnic": "Crew", "Art i vestuari": "Art & wardrobe", "Localitzacions": "Locations", "Material i lloguers": "Equipment & rentals", "Transport i dietes": "Transport & catering", "Postproducció": "Post-production", "Música i so": "Music & sound", "Assegurances i permisos": "Insurance & permits", "Festivals i distribució": "Festivals & distribution", "Altres": "Other", "Aportació pròpia": "Own contribution", "Subvenció": "Grant", "Patrocini": "Sponsorship", "Crowdfunding": "Crowdfunding", "Coproducció": "Co-production", "Productora": "Production company", "Previst": "Planned", "Sol·licitat": "Applied", "Concedit": "Granted", "Cobrat": "Received", "Canvi de set / muntatge": "Set change / setup", "(continuació)": "(continued)", "Sense set": "No set", "Guió": "Script", "Producció": "Production", "Càsting": "Casting", "Art": "Art", "Vestuari i maquillatge": "Wardrobe & make-up", "Fotografia": "Camera", "So": "Sound", "Muntatge": "Editing", "Música": "Music", "Color": "Colour", "Grafisme": "Graphics", "Lliuraments": "Deliverables", "Distribució": "Distribution", "Pendent": "To do", "En curs": "In progress", "Fet": "Done", "DIA": "DAY", "DÍA": "DAY", "NIT": "NIGHT", "NOCHE": "NIGHT" }
  };
  const ESC_EN = { GPG: "EWS", PG: "WS", PS: "FS", PA: "MLS", PM: "MS", PMC: "MCU", PP: "CU", PPP: "ECU", PD: "INSERT" };
  const lang = () => { try { return localStorage.getItem("hub-lang-exp") || "ca" } catch (e) { return "ca" } };
  const t = (k, def) => (L[lang()] || L.ca)[k] || L.ca[k] || def || k;
  const tv = v => (V[lang()] || {})[v] || v;
  const loc = () => ({ ca: "ca-ES", es: "es-ES", en: "en-GB" })[lang()];
  const escX = v => lang() === "en" && v ? String(v).replace(/\b(GPG|PG|PS|PA|PMC|PM|PPP|PP|PD)\b/g, m => ESC_EN[m] || m) : v || "";
  const selLang = () => `<select class="lang" title="Idioma dels PDF i Excel">${[["ca", "Exportar en català"], ["es", "Exportar en castellà"], ["en", "Exportar en anglès"]].map(([v, l]) => `<option value="${v}" ${v === lang() ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  document.addEventListener("change", e => { if (e.target.matches("select.lang")) { try { localStorage.setItem("hub-lang-exp", e.target.value) } catch (x) { } document.querySelectorAll("select.lang").forEach(s => s.value = e.target.value) } });


  // ---------- paleta de colors (botó «Colors» del GT i del pla de rodatge; ajust:colors, 17 des. 2026) ----------
  // Muta ESC, BANDA i FILA al seu lloc: tot el que els fa servir (pantalla, PDF, Excel) agafa la paleta triada.
  const ESC0 = Object.fromEntries(ESC.map(x => [x[0], x[1]])), BANDA0 = { ...BANDA };
  const PAL = {
    hub: { nom: "Hub", esc: ESC0, banda: BANDA0 },
    sheets: { nom: "Com a Google Sheets", esc: Object.fromEntries(ESC.map(x => [x[0], ""])), banda: { set: "#f4cccc", proceso: "#fce5cd", comida: "#c9daf8", wrap: "#4a86e8", call: "#00ff00", ready: "#00ffff", escena: "#434343" } },
    suau: { nom: "Suau", esc: { GPG: "#4a5d73", PG: "#6b8fb3", PS: "#6fa7a8", PA: "#6f9a7a", PM: "#8fae86", PMC: "#b0a66a", PP: "#d4a373", PPP: "#c98a6b", PD: "#b07a8f" }, banda: { set: "#f3dedb", proceso: "#f6efd9", comida: "#dfe8f4", wrap: "#7c93b8", call: "#cfe7cf", ready: "#d4ecee", escena: "#5b6470" } },
    mono: { nom: "Blanc i negre", esc: { GPG: "#1c1c1e", PG: "#2c2c2e", PS: "#3a3a3c", PA: "#48484a", PM: "#545456", PMC: "#636366", PP: "#6e6e73", PPP: "#7c7c80", PD: "#8e8e93" }, banda: { set: "#e5e5ea", proceso: "#f2f2f7", comida: "#d1d1d6", wrap: "#1c1c1e", call: "#d1d1d6", ready: "#e5e5ea", escena: "#1c1c1e" } }
  };
  const BNOM = { set: "Set", proceso: "Procés / trasllat", comida: "Dinar", wrap: "Wrap", call: "Citació", ready: "Ready to shoot", escena: "Escena (guió tècnic)" };
  let colors = (() => { try { return JSON.parse(localStorage.getItem("hub-colors")) || {} } catch (e) { return {} } })();
  function aplicaPal() {
    const p = PAL[colors.preset] || PAL.hub, e = { ...p.esc, ...(colors.esc || {}) }, b = { ...p.banda, ...(colors.banda || {}) };
    ESC.forEach(x => { if (x[0] in e) x[1] = e[x[0]] });
    Object.keys(BANDA).forEach(k => { if (k in b) BANDA[k] = b[k] });
  }
  aplicaPal();
  const desaPal = () => { aplicaPal(); try { localStorage.setItem("hub-colors", JSON.stringify(colors)) } catch (e) { } H.put({ id: "ajust:colors", ...colors }); window.dispatchEvent(new Event("hub-colors")) };
  // en carregar, mana el D1 (sincronitza aparells)
  setTimeout(() => H.col("ajust").then(l => { const a = l.find(x => x.id === "ajust:colors"); if (!a) return; const { id, ...o } = a; if (JSON.stringify(o) === JSON.stringify(colors)) return; colors = o; aplicaPal(); try { localStorage.setItem("hub-colors", JSON.stringify(colors)) } catch (e) { } window.dispatchEvent(new Event("hub-colors")) }).catch(() => { }), 1500);
  // text que es llegeix bé sobre un color
  const clar = c => { const m = String(c || "").match(/^#?([0-9a-f]{6})$/i); if (!m) return true; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 140 };
  const txtSobre = c => clar(c) ? "#000000" : "#ffffff";
  // enllaços dins d'un text lliure (citacions): «[Parc de la Ciutadella](https://…)» → text net + l'enllaç
  const MDL = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/;
  const enllac = l => { const m = String(l || "").match(MDL); if (!m) return { t: String(l || ""), link: "", lt: "" }; return { t: String(l).replace(MDL, "$1").replace(new RegExp(MDL.source, "g"), "$1"), link: m[2], lt: m[1], pre: String(l).slice(0, m.index).replace(new RegExp(MDL.source, "g"), "$1") } };
  // Adreça fins al municipi: treu el país, el codi postal, la comunitat, la província i la comarca
  // («Carrer X, Can Cullàs, Montcada i Reixac, Vallès Occidental, Barcelona, Catalunya, 08110, España» → «Carrer X, Can Cullàs, Montcada i Reixac»)
  const nrm = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "'").trim();
  const PAIS = /^(espana|espanya|spain|france|francia|franca|portugal|andorra|italia|italy)$/;
  const CCAA = /^(catalunya|cataluna|catalonia|comunitat valenciana|comunidad valenciana|valencian community|comunidad de madrid|community of madrid|andalucia|andalusia|aragon|asturias|principado de asturias|illes balears|islas baleares|balearic islands|canarias|canary islands|cantabria|castilla y leon|castilla-la mancha|extremadura|galicia|la rioja|region de murcia|comunidad foral de navarra|navarra|nafarroa|pais vasco|euskadi|basque country|ceuta|melilla)$/;
  const PROV = /^(provincia de |provincia d'|province of )?(a coruna|la coruna|alava|araba|albacete|alicante|alacant|almeria|asturias|avila|badajoz|barcelona|bizkaia|vizcaya|burgos|caceres|cadiz|cantabria|castellon|castello|ciudad real|cordoba|cuenca|gipuzkoa|guipuzcoa|girona|gerona|granada|guadalajara|huelva|huesca|illes balears|islas baleares|jaen|leon|lleida|lerida|lugo|madrid|malaga|murcia|navarra|ourense|orense|palencia|las palmas|pontevedra|la rioja|salamanca|santa cruz de tenerife|segovia|sevilla|soria|tarragona|teruel|toledo|valencia|valladolid|zamora|zaragoza)$/;
  const COMARCA = /^(alt camp|alt emporda|alt penedes|alt urgell|alta ribagorca|anoia|aran|val d'aran|bages|baix camp|baix ebre|baix emporda|baix llobregat|baix penedes|barcelones|bergueda|cerdanya|conca de barbera|garraf|garrigues|les garrigues|garrotxa|la garrotxa|girones|llucanes|maresme|el maresme|moianes|montsia|noguera|la noguera|osona|pallars jussa|pallars sobira|pla d'urgell|pla de l'estany|priorat|el priorat|ribera d'ebre|ripolles|segarra|la segarra|segria|selva|la selva|solsones|tarragones|terra alta|urgell|valles occidental|valles oriental|.*(comarca|area metropolitana|area metropolitana|mancomunitat).*)$/;
  function adrCurta(a) {
    const ps = String(a || "").split(",").map(x => x.trim()).filter(Boolean); if (ps.length < 2) return ps.join(", ");
    let prov = false;
    while (ps.length > 1) {
      const u = nrm(ps.at(-1));
      if (PAIS.test(u) || /^\d{4,5}$/.test(u) || CCAA.test(u)) { ps.pop(); continue }
      if (!prov && ps.length > 2 && PROV.test(u) && COMARCA.test(nrm(ps.at(-2)))) { ps.pop(); prov = true; continue } // província només si darrere hi ha la comarca (si no, és la ciutat)
      if (ps.length > 2 && COMARCA.test(u)) { ps.pop(); continue }
      break;
    }
    return ps.join(", ");
  }
  const enllacHTML = l => E(String(l || "")).replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => `<a href="${u.replace(/"/g, "&quot;")}" target="_blank" rel="noopener" class="rlink">${t}</a>`);
  // estil de la pastilla d'escala (pantalla); sense color = pastilla grisa amb text fosc
  const escStyle = v => { if (!v) return ""; const c = escColor(v); return c ? `--e:${c};--et:${txtSobre(c)}` : "--e:#ececf0;--et:#1c1c1e" };
  const MOST = ["#1d3557", "#1e88e5", "#00acc1", "#2e7d32", "#43a047", "#9e9d24", "#fb8c00", "#e64a19", "#ad1457", "#6a1b9a", "#4a86e8", "#434343", "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#d0e0e3", "#c9daf8", "#cfe2f3", "#d9d2e9", "#ead1dc", "#00ff00", "#00ffff", "#e5e5ea"];
  function colorsPanell(fet) {
    const p = PAL[colors.preset] || PAL.hub, sw = (k, c, buit) => `<button class="rcsw${c ? "" : " buit"}" data-rc="obre" data-q="${k}" style="${c ? "background:" + c : ""}" title="${buit ? "Sense color" : c}"></button>`;
    H.sheet(`<h2 style="margin-top:4px">Colors del guió tècnic i del pla</h2><p class="em" style="margin-top:0">S'aplica a la pantalla, als PDF i als Excel. Es desa sol.</p>
      <div class="rcpre">${Object.entries(PAL).map(([k, x]) => `<button class="rcp${(colors.preset || "hub") === k ? " on" : ""}" data-rc="pre" data-p="${k}"><span>${["GPG", "PG", "PM", "PP", "PD"].map(e => `<i style="background:${x.esc[e] || "#fff"}"></i>`).join("")}</span><span>${["set", "proceso", "comida", "wrap"].map(b => `<i style="background:${x.banda[b]}"></i>`).join("")}</span><b>${x.nom}</b></button>`).join("")}</div>
      <h3 class="rch">Escales</h3><div class="rcg">${ESC.map(([e, c]) => `<div class="rcf">${sw("esc:" + e, c, 1)}<span>${e}</span></div>`).join("")}</div>
      <h3 class="rch">Franges</h3><div class="rcg">${Object.keys(BNOM).map(b => `<div class="rcf">${sw("banda:" + b, BANDA[b])}<span>${BNOM[b]}</span></div>`).join("")}</div>
      ${colors.esc && Object.keys(colors.esc).length || colors.banda && Object.keys(colors.banda).length ? `<button class="b2" data-rc="reset" style="margin-top:14px">Tornar als colors de «${p.nom}»</button>` : ""}<div id="rcpal"></div>`, fet);
  }
  // el full (#hsh) no deixa passar els clics al document: s'escolta allà
  const rcEl = document.getElementById("hsh") || document;
  rcEl.addEventListener("click", e => {
    const b = e.target.closest("[data-rc]"); if (!b) return; const k = b.dataset.rc;
    if (k === "pre") { colors = { preset: b.dataset.p }; desaPal(); return colorsPanell() }
    if (k === "reset") { colors = { preset: colors.preset }; desaPal(); return colorsPanell() }
    if (k === "obre") {
      const q = b.dataset.q, [g] = q.split(":"), w = document.getElementById("rcpal"); if (!w) return;
      if (w.dataset.q === q) { w.dataset.q = ""; w.innerHTML = ""; return }
      w.dataset.q = q; const act = b.style.background ? b.title : "";
      w.innerHTML = `<div class="rcpw"><b>${g === "esc" ? "Escala " + q.split(":")[1] : BNOM[q.split(":")[1]]}</b><div class="rcm">${MOST.map(c => `<button class="rcsw" data-rc="pon" data-c="${c}" style="background:${c}" title="${c}"></button>`).join("")}${g === "esc" ? `<button class="rcsw buit" data-rc="pon" data-c="" title="Sense color"></button>` : ""}</div><input class="rchex" value="${E(act)}" placeholder="#1e88e5" maxlength="7"></div>`;
      w.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    if (k === "pon") posa(b.dataset.c);
  });
  rcEl.addEventListener("input", e => { if (e.target.matches(".rchex") && /^#[0-9a-f]{6}$/i.test(e.target.value.trim())) posa(e.target.value.trim(), 1) });
  function posa(c, viu) {
    const w = document.getElementById("rcpal"), q = w && w.dataset.q; if (!q) return; const [g, k] = q.split(":");
    colors[g] = { ...(colors[g] || {}), [k]: c }; desaPal();
    const s = document.querySelector(`[data-rc="obre"][data-q="${q}"]`); if (s) { s.style.background = c; s.title = c; s.classList.toggle("buit", !c) }
    if (!viu) { w.dataset.q = ""; w.innerHTML = "" }
  }

  // ---------- número de pla: primer l'escena i després el pla («4.3» = escena 4, pla 3) ----------
  const plNorm = (esc, num) => { esc = String(esc ?? "").trim(); num = String(num ?? "").trim(); const m = num.match(/^(\d+[a-z]?)[.\-_](\d+[a-z]?)$/i); if (m && (!esc || m[1].toLowerCase() === esc.toLowerCase())) return [esc || m[1], m[2]]; return [esc, num] };

  // ---------- personatges (els que s'han escrit al GT i als plans de rodatge del projecte, en tots dos sentits) ----------
  const persDe = t => String(t || "").split(/\s*(?:,|;|\+|\/|&|\n|\s+i\s+|\s+y\s+|\s+and\s+)\s*/i).map(x => x.trim().replace(/[.:]$/, "")).filter(x => x && x.length <= 28 && x.split(/\s+/).length <= 3 && /^\p{Lu}/u.test(x) && !/\d/.test(x));
  async function persTots(proj, extra) {
    const [g, p] = await Promise.all([H.col("gt").catch(() => []), H.col("pdr").catch(() => [])]), vist = new Map();
    const afg = t => persDe(t).forEach(n => { const k = n.toLowerCase(); if (!vist.has(k)) vist.set(k, n) });
    g.filter(x => !proj || x.proyecto === proj).forEach(x => (x.personatges || []).concat(x.escenas.flatMap(e => e.planos.map(q => q.sujeto))).forEach(afg));
    p.filter(x => !proj || x.proyecto === proj).forEach(x => (x.personatges || []).concat(x.dias.flatMap(d => d.filas.map(f => f.personajes))).forEach(afg));
    (extra || []).forEach(afg);
    return [...vist.values()].sort((a, b) => a.localeCompare(b, "ca"));
  }
  // Xips sota la cel·la: tocar un personatge el posa o el treu; «+ Nou» l'afegeix a la llista de tots dos
  let pk = null;
  function persPick(ta, proj, fet) {
    if (pk && pk.ta === ta) return; persTanca();
    const w = document.createElement("div"); w.className = "perspk"; pk = { ta, w }; document.body.appendChild(w);
    const pinta = async () => {
      const ls = await persTots(proj), act = persDe(ta.value).map(x => x.toLowerCase()); if (!pk || pk.w !== w) return;
      w.innerHTML = (ls.length ? ls.map(n => `<button type="button" class="t${act.includes(n.toLowerCase()) ? " on" : ""}" data-pn="${E(n)}">${E(n)}</button>`).join("") : `<span class="em" style="margin:0">Encara no hi ha personatges</span>`) + `<button type="button" class="t pknou" data-pn="+">+ Nou</button>`;
      const r = ta.getBoundingClientRect(); w.style.left = Math.max(8, Math.min(r.left, innerWidth - w.offsetWidth - 8)) + "px"; w.style.top = (r.bottom + 4 + w.offsetHeight > innerHeight ? r.top - w.offsetHeight - 4 : r.bottom + 4) + "px";
    };
    w.addEventListener("pointerdown", e => e.preventDefault());
    w.addEventListener("click", async e => {
      const b = e.target.closest("[data-pn]"); if (!b) return; let n = b.dataset.pn;
      if (n === "+") { persTanca(); n = await H.pregunta("Nom del personatge", ""); if (!n || !n.trim()) return; n = n.trim() }
      // es treu només si és un tros sencer entre comes; si no hi és, s'afegeix al final (la resta del text no es toca)
      const seg = ta.value.split(/\s*,\s*/).filter(x => x.trim()), i = seg.findIndex(x => x.trim().toLowerCase() === n.toLowerCase());
      if (i >= 0) seg.splice(i, 1); else if (persDe(ta.value).some(x => x.toLowerCase() === n.toLowerCase())) return H.toast("«" + n + "» ja hi és dins del text"); else seg.push(n);
      ta.value = seg.join(", "); fet(ta.value); if (pk) pinta(); else { ta.focus() }
    });
    pinta(); pk.pinta = pinta;
  }
  const persTanca = () => { if (pk) { pk.w.remove(); pk = null } };
  document.addEventListener("pointerdown", e => { if (pk && !pk.w.contains(e.target) && e.target !== pk.ta) persTanca() }, true);
  window.addEventListener("scroll", () => { if (pk && pk.pinta) pk.pinta() }, true);

  // ---------- pantalla completa (GT i pla de rodatge) ----------
  const fullOn = () => document.body.classList.contains("rfull");
  function full(on) {
    on = on ?? !fullOn(); document.body.classList.toggle("rfull", on);
    try { if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { }); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { }) } catch (e) { }
    document.querySelectorAll("[data-k='full']").forEach(b => b.innerHTML = on ? "↙ Sortir" : "⤢ Pantalla completa");
    requestAnimationFrame(() => document.querySelectorAll(".bar").forEach(b => b.scrollLeft = 0));
  }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && fullOn()) full(false) });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && fullOn() && !document.querySelector("#hsh:not([hidden]), .hdlg, .hsel, .hmenu") && !pk) full(false) }, true);
  window.addEventListener("hub-sec", e => { if (fullOn() && !["guiones", "planes"].includes(e.detail)) full(false) });
  const fullBtn = () => `<button class="b2" data-k="full" title="Treballar a pantalla completa (Esc per sortir)">${fullOn() ? "↙ Sortir" : "⤢ Pantalla completa"}</button>`;

  // ---------- nom de l'arxiu i títol per defecte = el del projecte ----------
  async function projTitol(id) { if (!id) return ""; try { const p = (await H.col("proyecto")).find(x => x.id === id); return p ? p.titulo || "" : "" } catch (e) { return "" } }
  const netNom = s => String(s || "").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
  async function nomArxiu(tipus, doc) { const t = await projTitol(doc.proyecto) || doc.titulo || ""; return netNom(tipus + (t ? " - " + t : "")) }

  // ---------- PDF de taula de veritat (jsPDF + autoTable): sense capçaleres del navegador, marges iguals, nom d'arxiu ----------
  let jp;
  const carregaJs = s => new Promise((ok, ko) => { const x = document.createElement("script"); x.src = s; x.onload = ok; x.onerror = ko; document.head.appendChild(x) });
  const carregaPdf = () => jp || (jp = carregaJs("/vendor/jspdf.umd.min.js").then(() => carregaJs("/vendor/jspdf.plugin.autotable.min.js")).then(() => window.jspdf.jsPDF, e => { jp = null; throw e }));
  // Helvetica de PDF només té els caràcters occidentals (WinAnsi): la resta es canvia o es treu
  const WIN = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
  const pt = s => String(s ?? "").replace(/[✓✔]/g, "x").replace(/[→⟶]/g, "->").replace(/[←]/g, "<-").replace(/[↗]/g, "").replace(/\u00a0/g, " ").replace(/[\u2010\u2011]/g, "-").replace(/[^\n\x20-\xff]/g, c => WIN.includes(c) ? c : "").replace(/[ \t]+\n/g, "\n");
  const imgCache = new Map();
  function imgDades(id) {
    if (!imgCache.has(id)) imgCache.set(id, (async () => {
      try {
        const bl = await (await fetch(imgUrl(id))).blob(), bm = await createImageBitmap(bl), k = Math.min(1, 900 / bm.width), c = document.createElement("canvas");
        c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height);
        return { src: c.toDataURL("image/jpeg", .84), r: c.height / c.width };
      } catch (e) { return null }
    })());
    return imgCache.get(id);
  }
  const rgb = c => { let m = String(c || "").match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i); if (!m) return null; const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1], n = parseInt(h, 16); return [n >> 16, n >> 8 & 255, n & 255] };
  // o = {nom, apaisat, pagines:[{cap:[{t, bg, c, b, i, mida, al, link}], cols:[{l, w, al}], files:[{band:{t,bg,c,b,link}} | {cel:[text | {t, rs, bg, c, b}], bg, img, ok}], imgCol, okCol}]}
  async function pdfTaula(o) {
    H.toast("Preparant el PDF…");
    let JS; try { JS = await carregaPdf() } catch (e) { return H.toast("No s'ha pogut carregar el generador de PDF") }
    const ids = [...new Set(o.pagines.flatMap(p => p.files.map(f => f.img).filter(Boolean)))], im = {};
    await Promise.all(ids.map(async id => { im[id] = await imgDades(id) }));
    const nouDoc = () => new JS({ orientation: o.apaisat ? "landscape" : "portrait", unit: "mm", format: "a4", compress: true });
    let doc = nouDoc();
    const W = doc.internal.pageSize.getWidth(), M = { top: 10, bottom: 12, left: 8, right: 8 }, AW = W - M.left - M.right;
    let marc = {}; // límits de la taula a cada pàgina, per dibuixar-hi el marc
    const nota = (pg, y0, y1) => { const m = marc[pg] || (marc[pg] = [y0, y1]); m[0] = Math.min(m[0], y0); m[1] = Math.max(m[1], y1) };
    const linia = (x1, y1, x2, y2, g, puntejat) => { doc.setLineWidth(g); doc.setDrawColor(0); if (puntejat) doc.setLineDashPattern([0.5, 0.6], 0); doc.line(x1, y1, x2, y2); if (puntejat) doc.setLineDashPattern([], 0) };
    const pg = () => doc.internal.getCurrentPageInfo().pageNumber;
    // Una jornada: capçalera i taula. Els trams de la columna «Horari» (rs) no fan servir rowSpan: el text es dibuixa centrat
    // sobre el tram a cada pàgina, així les files poden passar de pàgina. `talls`: files que comencen pàgina nova (per no deixar una franja sola a baix).
    function jornada(p, talls, prova, pagFila) {
      const tot = p.cols.reduce((a, c) => a + c.w, 0), cw = p.cols.map(c => c.w / tot * AW), n = p.cols.length;
      doc.autoTable({
        startY: M.top, margin: M, theme: "plain", tableWidth: AW, showHead: "never",
        body: p.cap.map(r => [{ content: pt(r.t), styles: { fillColor: rgb(r.bg) || [255, 255, 255], textColor: rgb(r.c) || [0, 0, 0], fontStyle: r.b && r.i ? "bolditalic" : r.b ? "bold" : r.i ? "italic" : "normal", fontSize: r.mida || 7.5, halign: r.al || "center", cellPadding: r.pad ?? { top: 1.3, bottom: 1.3, left: 2, right: 2 } } }]),
        didDrawCell: d => { const r = p.cap[d.row.index]; nota(pg(), d.cell.y, d.cell.y + d.cell.height); linia(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height, .2); if (r && r.link && !prova) { doc.link(d.cell.x, d.cell.y, d.cell.width, d.cell.height, { url: r.link }); if (r.lt) { const st = d.cell.styles, fs = st.fontSize, mm = fs * 25.4 / 72; doc.setFontSize(fs); doc.setFont("helvetica", st.fontStyle); const w = doc.getTextWidth(pt(r.t)), al = st.halign, pl = d.cell.padding("left"), pr = d.cell.padding("right"), xi = al === "left" ? d.cell.x + pl : al === "right" ? d.cell.x + d.cell.width - pr - w : d.cell.x + pl + (d.cell.width - pl - pr - w) / 2, x0 = xi + doc.getTextWidth(pt(r.pre || "")), wl = doc.getTextWidth(pt(r.lt)), y = d.cell.y + d.cell.height / 2 + mm * .5; doc.setDrawColor(0, 64, 160); doc.setLineWidth(.18); doc.line(x0, y, x0 + wl, y) } } }
      });
      const blk = [], rows = [];
      p.files.forEach((f, i) => {
        if (f.band) { rows.push([{ content: pt(f.band.t), colSpan: n, styles: { fillColor: rgb(f.band.bg) || [255, 255, 255], textColor: rgb(f.band.c) || [0, 0, 0], fontStyle: f.band.b ? "bold" : "normal", halign: "center", fontSize: 7.2 } }]); return }
        let cel = f.cel.map(c => typeof c === "object" && c ? c : { t: c });
        if (cel.length === n && cel[0].rs) { blk[i] = { id: i, t: pt(cel[0].t) }; let k = 1; for (let j = i + 1; j < p.files.length && k < cel[0].rs; j++) if (!p.files[j].band) { blk[j] = blk[i]; k++ } else break }
        if (cel.length === n - 1) cel = [{ t: "" }].concat(cel);
        rows.push(cel.map((x, ci) => ({ content: pt(x.t == null ? "" : x.t), styles: { ...(ci === 0 ? { fillColor: [255, 255, 255] } : x.bg !== undefined ? { fillColor: rgb(x.bg) || (f.bg ? rgb(f.bg) : [255, 255, 255]) } : f.bg ? { fillColor: rgb(f.bg) } : {}), ...(x.c ? { textColor: rgb(x.c) } : {}), ...(x.b ? { fontStyle: "bold" } : {}), ...(x.al ? { halign: x.al } : {}) } })));
        // alçada mínima de les files amb imatge (la imatge ocupa l'amplada de la columna, com a molt 34 mm)
        if (f.img && p.imgCol != null && im[f.img]) rows.at(-1)[p.imgCol].styles.minCellHeight = Math.min(34, (cw[p.imgCol] - 1.2) * im[f.img].r) + 1.2;
      });
      const ext = new Map(); // tram → {pàgina: [y0, y1, x, w]}
      const segs = []; let ini = 0; [...talls].sort((a, b) => a - b).forEach(t => { if (t > ini) { segs.push([ini, t]); ini = t } }); segs.push([ini, rows.length]);
      segs.forEach(([a, b], si) => {
        if (si) doc.addPage();
        doc.autoTable({
          startY: si ? M.top : doc.lastAutoTable.finalY, margin: M, tableWidth: AW, theme: "plain", rowPageBreak: "avoid", showHead: o.capUna ? (si ? "never" : "firstPage") : "everyPage",
          styles: { font: "helvetica", fontSize: 6.8, cellPadding: { top: 1.2, bottom: 1.2, left: 1, right: 1 }, halign: "center", valign: "middle", textColor: [0, 0, 0], lineWidth: 0, overflow: "linebreak", minCellHeight: 5 },
          headStyles: { fillColor: rgb(p.capCol || "#a4c2f4"), fontStyle: "normal", fontSize: 5.8, cellPadding: { top: 1.4, bottom: 1.4, left: .6, right: .6 }, halign: "center", valign: "middle" },
          columnStyles: Object.fromEntries(p.cols.map((c, i) => [i, { cellWidth: cw[i], ...(c.al ? { halign: c.al } : {}), ...(c.b ? { fontStyle: "bold" } : {}) }])),
          head: [p.cols.map(c => pt(c.l).toUpperCase())], body: rows.slice(a, b),
          willDrawCell: d => { if (d.section === "body" && d.column.index === 0 && blk[a + d.row.index]) d.cell.text = [] },
          didDrawCell: d => {
            const { x, y, width: w, height: h } = d.cell, ci = d.column.index, ri = a + d.row.index, ul = ci + (d.cell.colSpan || 1) - 1 >= n - 1, f = d.section === "body" && p.files[ri], bk = f && ci === 0 && blk[ri];
            nota(pg(), y, y + h); if (f && ci === 0 && pagFila) pagFila[ri] = pg();
            if (!bk || blk[ri - 1] !== bk) linia(x, y, x + w, y, .2);
            if (!bk || blk[ri + 1] !== bk) linia(x, y + h, x + w, y + h, .2);
            if (bk) { const e = ext.get(bk) || ext.set(bk, {}).get(bk), q = e[pg()]; e[pg()] = q ? [Math.min(q[0], y), Math.max(q[1], y + h), x, w] : [y, y + h, x, w] }
            if (!ul) linia(x + w, y, x + w, y + h, .2, !(f && f.band) && d.section === "body");
            if (prova) return;
            if (f && !f.band && f.img && ci === p.imgCol && im[f.img]) { const iw = Math.min(w - 1.2, (h - 1.2) / im[f.img].r), ih = iw * im[f.img].r; doc.addImage(im[f.img].src, "JPEG", x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, "FAST") }
            if (f && !f.band && f.ok && ci === p.okCol) { doc.setLineWidth(.45); doc.setDrawColor(0); doc.lines([[1, 1], [2, -2.4]], x + w / 2 - 1.5, y + h / 2 + .1) }
            if (f && f.band && f.band.link) doc.link(x, y, w, h, { url: f.band.link });
          }
        });
      });
      // text dels trams de la columna «Horari», centrat a cada pàgina on surt
      const ara = pg();
      ext.forEach((e, bk) => Object.entries(e).forEach(([pag, [y0, y1, x, w]]) => {
        doc.setPage(+pag); doc.setFont("helvetica", "bold"); doc.setFontSize(6.8); doc.setTextColor(0);
        const ls = doc.splitTextToSize(bk.t, w - 2), lh = 6.8 * .3528 * 1.15; doc.text(ls, x + w / 2, (y0 + y1) / 2 - (ls.length - 1) * lh / 2 + 6.8 * .3528 * .35, { align: "center" });
      }));
      doc.setPage(ara);
      return rows.length;
    }
    // On fa falta un salt de pàgina perquè cap franja (set, dinar…) quedi sola al final d'una pàgina: es prova en un document de prova
    const talls = o.pagines.map(() => new Set());
    o.pagines.forEach((p, pi) => {
      for (let it = 0; it < 8; it++) {
        doc = nouDoc(); marc = {}; const pf = [], nf = jornada(p, talls[pi], 1, pf);
        let nou = -1;
        for (let i = 0; i < nf - 1 && nou < 0; i++) if (p.files[i].band && pf[i] && pf[i + 1] && pf[i + 1] > pf[i]) { let k = i; while (k > 0 && p.files[k - 1].band && pf[k - 1] === pf[i]) k--; if (!talls[pi].has(k) && k > 0) nou = k }
        if (nou < 0) break; talls[pi].add(nou);
      }
    });
    doc = nouDoc(); marc = {};
    o.pagines.forEach((p, pi) => { if (pi) doc.addPage(); jornada(p, talls[pi], 0) });
    // marc gruixut a cada pàgina i número de pàgina discret
    const np = doc.internal.getNumberOfPages();
    for (let i = 1; i <= np; i++) { doc.setPage(i); const m = marc[i]; if (m) { doc.setLineWidth(.6); doc.setDrawColor(0); doc.rect(M.left, m[0], AW, m[1] - m[0]) } }
    doc.setProperties({ title: o.nom, author: "Pablo Anarte" });
    const nom = netNom(o.nom) + ".pdf";
    try { doc.save(nom); H.toast("PDF descarregat") } catch (e) { H.toast("No s'ha pogut desar el PDF") }
  }
  // hores de feina d'una jornada: «11+1» (feina + dinar) com al pla general
  const hfmt = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h}h${String(r).padStart(2, "0")}` : String(h) };
  const horesFeina = (ini, fi, dinar) => { if (ini == null || fi == null) return ""; let t = fi - ini; if (t < 0) t += 1440; return dinar ? `${hfmt(t - dinar)}+${hfmt(dinar)}` : hfmt(t) };

  return { mapa, compta, t, tv, loc, escX, selLang, lang, E, ESC, escNorm, escColor, ORDEN_ESC, BANDA, FILA, aMin, aHora, uid, subirImagen, imgUrl, pegar, pdf, excel, ajusta, colorsPanell, escStyle, txtSobre, enllac, enllacHTML, adrCurta, plNorm, persDe, persTots, persPick, persTanca, full, fullBtn, nomArxiu, projTitol, pdfTaula, horesFeina, pdfLib: async () => ({ JS: await carregaPdf(), pt, rgb, netNom, imgDades }) };
})();
