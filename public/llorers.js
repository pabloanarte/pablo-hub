// Llorers i filmografia que es fan sols (10 des. 2026): les seleccions i premis de Festivals (convocatòries de tipus Festival
// amb estat Seleccionat/Premiat o amb premi) van soles a:
//  · els dossiers del projecte: diapositiva «laurels» posada des de Festivals o pel hub (`font:"festivals"`, `fh` = empremta dels
//    items que hi va posar el hub; si algú la retoca a mà, ja no es toca) i l'apartat «Festivals i premis» de l'assistent
//    (`dades.festivals.text`, `auto` = l'últim text posat pel hub; si s'hi ha escrit a mà, ja no es toca);
//  · el Presskit (targeta «Festivals i premis» i exportació) i la filmografia (perfil i Presskit);
//  · la pestanya Web, si s'hi marca «Afegir els festivals al text» (p.web.fest = "es" | "en").
// Filmografia: projectes teus (H.meu) de llarg, curt i videoclip, amb tipus, rol, estat i festivals. Al perfil es pot treure
// un projecte o canviar-ne la nota (ajust:perfil.filmo = {id projecte: {off, nl:{es, en, ca}}}; `nota` antiga = per a tots),
// p. ex. «largometraje no calificado». La nota substitueix el tipus i l'estat en aquell idioma.
window.LLOR = (() => {
  const SEL = d => d && d.tipo !== "Lab / residència" && ["Seleccionat", "Premiat"].includes(d.estado); // un premi escrit en un festival que torna a Presentat o Rebutjat no compta
  const ANY = d => (d.evento || d.limite || "").slice(0, 4);
  const premiat = d => !!String(d.premi || "").trim() || d.estado === "Premiat";
  const ordre = (a, b) => (premiat(b) - premiat(a)) || (a.evento || a.limite || "9").localeCompare(b.evento || b.limite || "9") || (a.titulo || "").localeCompare(b.titulo || "");
  const T = {
    sel: { ca: "Selecció oficial", es: "Selección oficial", en: "Official selection" },
    premi: { ca: "Premi", es: "Premio", en: "Award" },
    fest: { ca: "Festivals i premis", es: "Festivales y premios", en: "Festivals and awards" },
    filmo: { ca: "Filmografia", es: "Filmografía", en: "Filmography" },
    mes: { ca: n => `i ${n} més`, es: n => `y ${n} más`, en: n => `and ${n} more` },
    cat: { Llarg: { ca: "Llargmetratge", es: "Largometraje", en: "Feature film" }, Curt: { ca: "Curtmetratge", es: "Cortometraje", en: "Short film" }, Videoclip: { ca: "Videoclip", es: "Videoclip", en: "Music video" }, Publicitat: { ca: "Publicitat", es: "Publicidad", en: "Commercial" } },
    rol: { "Direcció": { ca: "direcció", es: "dirección", en: "director" }, "Guió": { ca: "guió", es: "guion", en: "writer" } },
    est: { dev: { ca: "en desenvolupament", es: "en desarrollo", en: "in development" }, prod: { ca: "en producció", es: "en producción", en: "in production" }, dist: { ca: "en distribució", es: "en distribución", en: "in distribution" } }
  };
  const tr = (o, l) => (o && (o[l] || o.ca)) || "";
  const textDe = (d, l = "ca", maj) => String(d.premi || "").trim() || String(d.seccio || "").trim() || (maj ? (d.estado === "Premiat" ? T.premi[l] : T.sel[l]) : (d.estado === "Premiat" ? T.premi[l] : T.sel[l]).toLowerCase());

  async function de(pid, cs) { cs = cs || await H.col("convocatoria"); return cs.filter(d => d.proyecto === pid && SEL(d)).sort(ordre) }
  // items de la diapositiva de llorers (igual que feia el botó de Festivals)
  const items = l => l.map(d => ({ nom: d.titulo || "", premi: premiat(d), text: [textDe(d), ANY(d)].filter(Boolean).join(" · ") }));
  // una línia per festival per a l'apartat «Festivals i premis» de l'assistent dels dossiers («nom — text»)
  const textDossier = l => l.map(d => `${d.titulo || ""} — ${[textDe(d), ANY(d)].filter(Boolean).join(" · ")}`).join("\n");
  // llista en un idioma (Presskit, web, copiar)
  const linies = (l, lg = "es") => l.map(d => `${d.titulo || ""}${ANY(d) ? " (" + ANY(d) + ")" : ""} — ${textDe(d, lg, 1)}`);
  const empremta = x => JSON.stringify(x);

  // ---------- dossiers al dia ----------
  // diapositiva de llorers que el hub pot tocar: la va posar el hub (font) i no s'ha retocat després (fh), o la de l'assistent
  // «Omplir per apartats» d'un dossier que no s'ha retocat a mà (viu i no ma: el dossier es refà sol des de dades.festivals)
  const meva = (s, d) => {
    if (!s || s.tipus !== "laurels") return false;
    if (s.font === "festivals") return s.fh === empremta(s.items || []);
    return !s.font && !!d && !!d.viu && !d.ma;
  };
  function aplicaDeck(d, l, forca) {
    if (!forca && !l.length) return false; // si ja no en queda cap (p. ex. marcat per error), no es buida res sol
    const it = items(l), tx = textDossier(l); let canvi = false;
    d.dades = d.dades || {};
    const f = d.dades.festivals = d.dades.festivals || {};
    if (forca || !f.text || f.text === f.auto) { if (f.text !== tx || f.auto !== tx) { f.text = tx; f.auto = tx; canvi = true } }
    (d.slides || []).forEach(s => {
      if (!(forca ? s.tipus === "laurels" || (s.tipus === "llista" && /festivals/i.test(s.titol || "")) : meva(s, d))) return;
      if (s.tipus === "laurels" && s.font === "festivals" && s.fh === empremta(it)) return;
      Object.assign(s, { tipus: "laurels", titol: s.titol || "festivals i premis", items: JSON.parse(JSON.stringify(it)), font: "festivals", fh: empremta(it) }); canvi = true;
    });
    return canvi;
  }
  // Botó «Posar els llorers als dossiers»: força els llorers a tots els dossiers del projecte (n'afegeix la diapositiva si no en tenen)
  async function posaDossiers(pid) {
    const l = await de(pid), ds = (await H.col("deck")).filter(d => d.proyecto === pid);
    if (!ds.length) return 0;
    for (const d of ds) {
      aplicaDeck(d, l, true);
      if (l.length && !(d.slides || []).some(s => s.tipus === "laurels")) { const it = items(l); (d.slides = d.slides || []).splice(Math.max(1, d.slides.length - 1), 0, { id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), tipus: "laurels", titol: "festivals i premis", items: it, font: "festivals", fh: empremta(it) }) }
      await H.put(d, 1);
    }
    return ds.length;
  }
  // Quan canvien els festivals: els dossiers que ja tenen llorers posats pel hub es posen al dia sols
  let ocupat = false, altra = false, ultima = "";
  async function sincronitza() {
    if (ocupat) { altra = true; return } ocupat = true;
    try {
      const [cs, ds] = await Promise.all([H.col("convocatoria"), H.col("deck")]);
      const sig = empremta(cs.filter(SEL).map(d => [d.id, d.proyecto, d.titulo, d.premi, d.seccio, d.estado, d.evento, d.limite]));
      if (sig === ultima) return; // res de festivals ha canviat des de l'última vegada
      for (const d of ds.filter(d => d.proyecto)) {
        const l = await de(d.proyecto, cs);
        const f = (d.dades || {}).festivals, toca = (f && f.text && f.text === f.auto) || (d.slides || []).some(s => meva(s, d));
        if (!toca) continue;
        if (aplicaDeck(d, l, false)) await H.put(d, 1);
      }
      ultima = sig;
    } catch (e) { } finally { ocupat = false; if (altra) { altra = false; setTimeout(sincronitza, 400) } }
  }

  // ---------- filmografia ----------
  const ESTAT = p => ["Idea", "Desenvolupament", "Finançament"].includes(p.estado) ? "dev" : ["Preproducció", "Rodatge", "Producció", "Postproducció"].includes(p.estado) ? "prod" : p.estado === "Distribució" ? "dist" : "";
  // projectes que entren a la filmografia, del més recent al més antic
  async function projectes() {
    const [ps, cs] = await Promise.all([H.col("proyecto"), H.col("convocatoria")]);
    const any = p => +p.anio || +((cs.filter(d => d.proyecto === p.id && SEL(d)).map(ANY).filter(Boolean).sort()[0]) || 0) || 0;
    return ps.filter(p => H.meu(p) && ["Llarg", "Curt", "Videoclip"].includes(p.categoria) && p.estado !== "Idea" && (p.categoria !== "Videoclip" || ["Distribució", "Acabat"].includes(p.estado)))
      .map(p => ({ p, any: any(p), sel: cs.filter(d => d.proyecto === p.id && SEL(d)).sort(ordre) }))
      .sort((a, b) => (b.any || 9999) - (a.any || 9999) || ({ Llarg: 0, Curt: 1, Videoclip: 2 }[a.p.categoria] - { Llarg: 0, Curt: 1, Videoclip: 2 }[b.p.categoria]) || (a.p.titulo || "").localeCompare(b.p.titulo || ""));
  }
  // una línia de filmografia: «Títol (2026) — Curtmetratge · direcció i guió · en distribució. Premi X (F, 2026). Selecció oficial: A, B»
  function linia(x, l, cfg) {
    const p = x.p, c0 = (cfg || {})[p.id] || {}, c = { nota: (c0.nl || {})[l] != null && String(c0.nl[l]).trim() ? c0.nl[l] : c0.nota }, rs = H.rols(p).filter(r => T.rol[r]).map(r => tr(T.rol[r], l));
    const i = { ca: " i ", es: " y ", en: " and " }[l], rol = rs.length > 1 ? rs.slice(0, -1).join(", ") + i + rs.at(-1) : rs[0] || "";
    const cap = [String(c.nota || "").trim() || tr(T.cat[p.categoria], l), rol, !String(c.nota || "").trim() && tr(T.est[ESTAT(p)], l)].filter(Boolean).join(" · ");
    const pr = x.sel.filter(premiat).map(d => `${String(d.premi || "").trim() || T.premi[l]} (${d.titulo || ""}${ANY(d) ? ", " + ANY(d) : ""})`);
    const se = x.sel.filter(d => !premiat(d)), sn = se.slice(0, 6).map(d => d.titulo || "").filter(Boolean);
    const fest = [pr.join("; "), sn.length ? `${T.sel[l]}: ${sn.join(", ")}${se.length > 6 ? " " + T.mes[l](se.length - 6) : ""}` : ""].filter(Boolean).join(". ");
    return `${p.titulo || ""}${x.any ? " (" + x.any + ")" : ""} — ${cap}${fest ? ". " + fest : ""}`;
  }
  // text de la filmografia en un idioma (sense el projecte `menys`, p. ex. el del presskit)
  async function filmografia(l = "es", menys) {
    const pf = await PERFIL.get(), cfg = pf.filmo || {};
    return (await projectes()).filter(x => x.p.id !== menys && !(cfg[x.p.id] || {}).off).map(x => linia(x, l, cfg)).join("\n");
  }

  H.onChange(sincronitza, 1); setTimeout(sincronitza, 1500);
  return { SEL, de, items, linies, textDossier, posaDossiers, sincronitza, projectes, linia, filmografia, T, tr, premiat, ANY };
})();
