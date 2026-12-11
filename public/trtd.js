// Treatments de videoclip i de publicitat: dades compartides entre el hub (trt.js i la vista prèvia) i l'API (pàgina pública /t/<token>).
// L'API l'importa (functions/api/[[path]].js) i el hub el carrega com a script: tot va a TRTD (window o globalThis).
//
// Doc `trt:<id del projecte sense «proyecto:»>` = {proyecto, tok, actiu, pw, lang (es/ca/en), titol, logo (arxiu), portada (mèdia),
//  fitxa [{id, k, v}], intro, audio (arxiu: només si el projecte no té la cançó del Resum, p. ex. publicitat), props [{id, nom, frase,
//  media [mèdia], canco (1 = el desenvolupament segueix el desglossament de la cançó), blocs [{id, src (id de la marca o del fragment de
//  la cançó; "_ini" = l'inici), titol, text, refs [mèdia], a, b (segons; només els blocs lliures)}]}], final {titol, text, url}, estil, mod}.
// Mèdia = {id, k: img|video|yt|vimeo, img (arxiu: imatge o fotograma), video (arxiu), url, thumb (miniatura externa), peu, ini, fi (segons)}.
// Els temps dels blocs de la cançó no es desen: surten sempre de les marques i els fragments de p.canco (canco.js), així el que es mou
// a la cançó canvia sol al treatment. Les marques noves hi entren soles; les que s'esborren en surten (si el bloc tenia text, es queda sense temps).
(function (G) {
  const num = v => v === "" || v == null || !isFinite(+v) ? null : +v;
  const mm = s => { s = Math.max(0, Math.round(+s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
  // «1:10», «1.10», «1'10» = 70 s; «70» = 70 s
  const llegeixT = v => { v = String(v ?? "").trim(); if (!v) return null; const m = v.match(/^(\d+)[:.,'](\d{2})$/); if (m) return +m[1] * 60 + +m[2]; v = v.replace(",", "."); return /^\d+(\.\d+)?$/.test(v) ? +v : NaN };

  // ---------- tipografies ----------
  // g: nom a Google Fonts (es carrega de fonts.googleapis.com); pes: gruixos que té. Les del sistema no es carreguen.
  const FONTS = [
    { n: "Helvetica", css: 'Helvetica,"Helvetica Neue",Arial,sans-serif', pes: [400, 700], cat: "Sistema" },
    { n: "Times", css: '"Times New Roman",Times,serif', pes: [400, 700], cat: "Sistema" },
    { n: "Courier", css: '"Courier New",Courier,monospace', pes: [400, 700], cat: "Sistema" },
    { n: "Inter", g: 1, pes: [400, 700, 900], cat: "Pal sec" },
    { n: "Archivo", g: 1, pes: [400, 700, 900], cat: "Pal sec" },
    { n: "Archivo Black", g: 1, pes: [400], cat: "Pal sec" },
    { n: "Space Grotesk", g: 1, pes: [400, 700], cat: "Pal sec" },
    { n: "Syne", g: 1, pes: [400, 700, 800], cat: "Pal sec" },
    { n: "Unbounded", g: 1, pes: [400, 700, 900], cat: "Pal sec" },
    { n: "Anton", g: 1, pes: [400], cat: "Condensada" },
    { n: "Bebas Neue", g: 1, pes: [400], cat: "Condensada" },
    { n: "Oswald", g: 1, pes: [400, 700], cat: "Condensada" },
    { n: "Playfair Display", g: 1, pes: [400, 700, 900], cat: "Amb serifa" },
    { n: "DM Serif Display", g: 1, pes: [400], cat: "Amb serifa" },
    { n: "Instrument Serif", g: 1, pes: [400], cat: "Amb serifa" },
    { n: "Cormorant Garamond", g: 1, pes: [400, 700], cat: "Amb serifa" },
    { n: "EB Garamond", g: 1, pes: [400, 700], cat: "Amb serifa" },
    { n: "Space Mono", g: 1, pes: [400, 700], cat: "Monoespaiada" },
    { n: "IBM Plex Mono", g: 1, pes: [400, 700], cat: "Monoespaiada" }
  ];
  const fontDe = n => FONTS.find(f => f.n === n);
  // família CSS d'un nom de tipografia (les pujades: «u:<id>», amb el nom que els dona @font-face)
  const famDe = n => { if (String(n || "").startsWith("u:")) return '"trt-' + String(n).slice(2).replace(/[^a-z0-9]/gi, "") + '",Helvetica,Arial,sans-serif'; const f = fontDe(n) || FONTS[0]; return f.css || '"' + f.n + '",Helvetica,Arial,sans-serif' };
  // pes més proper que té la tipografia
  const pesDe = (n, w) => { const f = fontDe(n); if (!f) return +w || 400; return f.pes.reduce((a, b) => Math.abs(b - w) < Math.abs(a - w) ? b : a, f.pes[0]) };
  // enllaç de Google Fonts per a les tipografies que fa servir un estil
  function googleCSS(es) {
    const ns = [...new Set([es.fT, es.fS, es.fX, es.fE].filter(n => fontDe(n) && fontDe(n).g))];
    if (!ns.length) return "";
    return "https://fonts.googleapis.com/css2?" + ns.map(n => { const f = fontDe(n); return "family=" + n.replace(/ /g, "+") + (f.pes.length > 1 ? ":wght@" + f.pes.join(";") : "") }).join("&") + "&display=swap";
  }

  // ---------- estils ----------
  // fons, text, sec (text secundari), acc (accent: el bloc que sona, números); fT títol de portada, fS títols (propostes, blocs), fX text, fE etiquetes;
  // wT/wS gruix; majT/majS/majE majúscules; mida (1 = normal) del títol de portada
  const ESTIL = { fons: "#000000", text: "#ece6de", sec: "#8f8780", acc: "#ece6de", fT: "Helvetica", wT: 700, fS: "Helvetica", wS: 700, fX: "Helvetica", fE: "Helvetica", majT: 1, majS: 0, majE: 1, mida: 1 };
  const PRESETS = [
    { id: "negre", nom: "Negre", estil: { ...ESTIL } },
    { id: "paper", nom: "Paper", estil: { fons: "#efe9dd", text: "#1b1814", sec: "#7b7266", acc: "#b5401f", fT: "Instrument Serif", wT: 400, fS: "Inter", wS: 700, fX: "Inter", fE: "Inter", majT: 0, majS: 0, majE: 1, mida: 1.1 } },
    { id: "neo", nom: "Neó", estil: { fons: "#0a0a0d", text: "#f3f3f4", sec: "#85858f", acc: "#d4ff3a", fT: "Anton", wT: 400, fS: "Space Grotesk", wS: 700, fX: "Space Grotesk", fE: "Space Mono", majT: 1, majS: 0, majE: 1, mida: 1.1 } },
    { id: "blanc", nom: "Blanc", estil: { fons: "#ffffff", text: "#111111", sec: "#8a8a8a", acc: "#ff3b1f", fT: "Archivo Black", wT: 400, fS: "Archivo", wS: 700, fX: "Archivo", fE: "Archivo", majT: 1, majS: 0, majE: 1, mida: 1 } },
    { id: "cine", nom: "Cine", estil: { fons: "#15120f", text: "#efe6d8", sec: "#9c8f7d", acc: "#e0b55c", fT: "Playfair Display", wT: 700, fS: "Playfair Display", wS: 700, fX: "EB Garamond", fE: "Inter", majT: 0, majS: 0, majE: 1, mida: 1 } }
  ];
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : null;
  function estil(e) {
    const o = { ...ESTIL, ...(e || {}) };
    ["fons", "text", "sec", "acc"].forEach(k => { o[k] = hex(o[k]) || ESTIL[k] });
    ["fT", "fS", "fX", "fE"].forEach(k => { if (!String(o[k] || "").startsWith("u:") && !fontDe(o[k])) o[k] = ESTIL[k] });
    o.wT = pesDe(o.fT, +o.wT || 700); o.wS = pesDe(o.fS, +o.wS || 700);
    o.mida = Math.min(1.6, Math.max(.6, +o.mida || 1));
    ["majT", "majS", "majE"].forEach(k => { o[k] = o[k] ? 1 : 0 });
    return o;
  }

  // ---------- textos fixos de la pàgina (l'idioma el tria Pablo) ----------
  const LBL = {
    es: { props: "Propuestas", prop1: "La propuesta", des: "Desarrollo", refs: "Referencias", ini: "Inicio", obrir: "Abrir", pw: "Esta página tiene contraseña", mal: "Contraseña incorrecta", ent: "Entrar", no: "Este enlace no existe o ya no está activo.", play: "Reproducir", pausa: "Pausa", des1: "Escuchar desde aquí", tria: "Me quedo con esta", triada: "Elegida", com: "Comentar", coms: "Comentarios", nom: "Tu nombre", txt: "Escribe aquí tu comentario…", env: "Enviar", gr: "Enviado. ¡Gracias!", err: "No se ha podido enviar. Vuelve a intentarlo.", web: "Versión web", fmt: "Formato", art: "Artista", marca: "Marca", dir: "Dirección", vc: "Videoclip", spot: "Spot" },
    ca: { props: "Propostes", prop1: "La proposta", des: "Desenvolupament", refs: "Referències", ini: "Inici", obrir: "Obrir", pw: "Aquesta pàgina té contrasenya", mal: "Contrasenya incorrecta", ent: "Entrar", no: "Aquest enllaç no existeix o ja no està actiu.", play: "Reproduir", pausa: "Pausa", des1: "Escoltar des d'aquí", tria: "Em quedo amb aquesta", triada: "Triada", com: "Comentar", coms: "Comentaris", nom: "El teu nom", txt: "Escriu aquí el teu comentari…", env: "Enviar", gr: "Enviat. Gràcies!", err: "No s'ha pogut enviar. Torna-ho a provar.", web: "Versió web", fmt: "Format", art: "Artista", marca: "Marca", dir: "Direcció", vc: "Videoclip", spot: "Espot" },
    en: { props: "Concepts", prop1: "The concept", des: "Breakdown", refs: "References", ini: "Intro", obrir: "Open", pw: "This page is password protected", mal: "Wrong password", ent: "Enter", no: "This link does not exist or is no longer active.", play: "Play", pausa: "Pause", des1: "Listen from here", tria: "I'll go with this one", triada: "Chosen", com: "Comment", coms: "Comments", nom: "Your name", txt: "Write your comment here…", env: "Send", gr: "Sent. Thank you!", err: "Could not send it. Please try again.", web: "Web version", fmt: "Format", art: "Artist", marca: "Brand", dir: "Direction", vc: "Music video", spot: "Commercial" }
  };
  const lbl = l => LBL[l] || LBL.es;

  // ---------- la cançó ----------
  // la cançó del Resum, si encara hi és (com canco.js: si era un arxiu del projecte i s'ha esborrat des d'Arxius, ja no)
  const cancoDe = p => p && p.canco && p.canco.id && !(p.canco.deArxius && !(p.archivos || []).some(a => a.id === p.canco.id)) ? p.canco : null;
  // l'àudio del treatment: la cançó del videoclip o, si no n'hi ha, l'àudio pujat al treatment
  const audioDe = (t, p) => cancoDe(p) || (t && t.audio && t.audio.id ? t.audio : null);
  // trams de la cançó: cada inici de fragment (si no hi ha una marca just a l'inici) i cada marca, amb el seu final
  // (la marca o l'inici següent, o el final del fragment, o el final de la cançó); "_ini" si el primer és a 2 s o més
  function trams(c) {
    if (!c) return [];
    const D = +c.dur || 0;
    const M = (c.marques || []).filter(m => m && isFinite(+m.t)).map(m => ({ ...m, t: +m.t })).sort((a, b) => a.t - b.t);
    const F = (c.frags || []).filter(f => f && isFinite(+f.a) && isFinite(+f.b) && +f.b > +f.a).map(f => ({ ...f, a: +f.a, b: +f.b })).sort((a, b) => a.a - b.a);
    const fragDe = t => F.find(f => t >= f.a - 1e-6 && t < f.b) || null;
    const st = [];
    F.forEach(f => { if (!M.some(m => Math.abs(m.t - f.a) < .05)) st.push({ src: f.id, t: f.a, nom: "", f, inici: 1 }) });
    M.forEach(m => st.push({ src: m.id, t: m.t, nom: String(m.text || "").trim(), f: fragDe(m.t) }));
    st.sort((a, b) => a.t - b.t);
    st.forEach((x, i) => { const nx = st.find((y, j) => j > i && y.t > x.t + 1e-6); let fi = nx ? nx.t : D || null; if (x.f && (fi == null || x.f.b < fi)) fi = x.f.b; x.fi = fi });
    if (st.length && st[0].t >= 2) st.unshift({ src: "_ini", t: 0, fi: st[0].t, nom: "", f: null, ini: 1 });
    return st;
  }
  const teAlgo = b => !!(String(b.titol || "").trim() || String(b.text || "").trim() || (b.refs || []).length);
  // blocs d'una proposta, amb els temps. Si segueix la cançó: un bloc per tram (el que s'hi ha escrit va per `src`), i a més els blocs lliures
  // i els de trams que ja no hi són però tenien contingut (orfe, sense temps). Ordenats per temps; els que no en tenen, al final.
  function blocsDe(pr, c) {
    const st = (pr && pr.blocs) || [];
    const lliure = b => ({ ...b, a: num(b.a), b: num(b.b) != null && num(b.a) != null && num(b.b) > num(b.a) ? num(b.b) : null, lliure: 1 });
    if (!pr || !pr.canco || !c) return st.map(b => b.src ? { ...b, a: null, b: null, orfe: 1 } : lliure(b)).filter(b => !b.orfe || teAlgo(b)).map((b, i) => ({ ...b, ord: i }));
    const T = trams(c), per = new Map(st.filter(b => b.src).map(b => [b.src, b]));
    // un bloc escrit que ja no té tram però que n'ocupa el lloc: el de l'inici d'un fragment quan s'hi posa una marca just a l'inici,
    // o el de l'«Inici» quan la primera marca passa a ser abans dels 2 s. Es queda amb aquest tram (si ningú més l'ha escrit).
    st.filter(b => b.src && !T.some(x => x.src === b.src)).forEach(b => {
      const tr = b.src === "_ini" ? (T[0] && T[0].t < 2 ? T[0] : null) : T.find(x => x.f && x.f.id === b.src && Math.abs(x.t - x.f.a) < .05);
      if (tr && !per.has(tr.src)) { per.set(tr.src, b); b._lloc = 1 }
    });
    const out = T.map(tr => { const b = per.get(tr.src) || { id: "s-" + tr.src, src: tr.src, nou: 1 }; return { ...b, a: tr.t, b: tr.fi, tNom: tr.nom, frag: tr.f ? { id: tr.f.id, nom: tr.f.nom || "", color: tr.f.color || "" } : null, inici: tr.inici ? 1 : 0, ini: tr.ini ? 1 : 0, _lloc: undefined } });
    st.forEach(b => { if (!b.src) out.push(lliure(b)); else if (!b._lloc && !T.some(x => x.src === b.src) && teAlgo(b)) out.push({ ...b, a: null, b: null, orfe: 1 }); delete b._lloc });
    out.forEach((b, i) => b.ord = i);
    return out.sort((x, y) => ((x.a ?? 1e9) - (y.a ?? 1e9)) || x.ord - y.ord);
  }
  // títol d'un bloc: el que s'hi ha escrit; si no, el nom de la marca o del fragment (al començament del fragment); «Inici» al tram d'abans de tot
  const titolDe = (b, L) => String(b.titol || "").trim() || b.tNom || (b.inici && b.frag ? b.frag.nom : "") || (b.ini ? lbl(L).ini : "");
  // surt a la pàgina si té títol, text o referències (un tram buit de la cançó no surt)
  // (el títol automàtic —el nom de la marca, del fragment o «Inici»— sol no compta: les marques del Resum no surten fins que s'hi escriu alguna cosa)
  const visible = b => teAlgo(b);
  const lletra = i => i < 26 ? String.fromCharCode(65 + i) : "P" + (i + 1);

  // ---------- la pàgina pública ----------
  // o.url(id) → adreça d'un arxiu del magatzem (la pública o, a la vista prèvia, /api/archivo/<id>); o.font(id) igual per a les tipografies
  // o.fonts = tipografies pujades [{id, nom, arxiu}] (ajust:trtestils)
  function mediaPub(x, url) {
    if (!x) return null;
    const o = { k: x.k, peu: String(x.peu || "").trim() };
    if (num(x.ini) != null) o.ini = num(x.ini); if (num(x.fi) != null && (o.ini == null || num(x.fi) > o.ini)) o.fi = num(x.fi);
    if (x.k === "yt" || x.k === "vimeo") { const v = vidDe(x.url); if (!v) return null; o.k = v.k; o.vid = v.id; if (v.h) o.h = v.h; o.thumb = x.img ? url(x.img) : x.thumb || (v.k === "yt" ? "https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg" : ""); o.url = x.url; return o }
    if (x.k === "video" && x.video) { o.video = url(x.video); if (x.img) o.img = url(x.img); return o }
    if (x.img) { o.k = "img"; o.img = url(x.img); return o }
    return null;
  }
  function vidDe(u) {
    u = String(u || "").trim(); let m;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/))) { const t = u.match(/[?&#]t=(\d+)/); return { k: "yt", id: m[1], t: t ? +t[1] : null } }
    if ((m = u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/|showcase\/\d+\/video\/)?(\d+)(?:\/([\da-f]+))?(?:.*[?&]h=([\da-f]+))?/i))) return { k: "vimeo", id: m[1], h: m[2] || m[3] || "" };
    return null;
  }
  function build(t, p, o) {
    o = o || {}; const url = o.url || (id => "/api/archivo/" + id), L = LBL[t.lang] ? t.lang : "es", es = estil(t.estil);
    const c = audioDe(t, p), cDes = cancoDe(p);
    const out = { lang: L, l: lbl(L), coment: t.coment ? 1 : 0, titol: String(t.titol || "").trim() || String((p && p.titulo) || "").trim(), estil: es, google: googleCSS(es) };
    out.fitxa = (t.fitxa || []).filter(f => String(f.k || "").trim() && String(f.v || "").trim()).map(f => ({ k: String(f.k).trim(), v: String(f.v).trim() }));
    if (t.logo && t.logo.id) out.logo = url(t.logo.id);
    if (t.portada) out.portada = mediaPub(t.portada, url);
    if (String(t.intro || "").trim()) out.intro = String(t.intro).trim();
    if (c) out.audio = { src: url(c.id), nom: String(c.nom || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/_+/g, " ").trim(), dur: +c.dur || 0, ones: Array.isArray(c.ones) ? c.ones : [], frags: cDes === c ? (c.frags || []).filter(f => +f.b > +f.a).map(f => ({ a: +f.a, b: +f.b, color: f.color || "", nom: f.nom || "" })) : [] };
    // les propostes buides no surten; les lletres van per ordre de les que surten
    const D0 = c ? +c.dur || 0 : 0;
    out.props = (t.props || []).map(pr => {
      const bl = blocsDe(pr, cDes === c ? cDes : null).filter(b => visible(b) && !(b.orfe && pr.canco && cDes)); // un bloc d'una marca esborrada no surt (l'editor l'avisa)
      // un bloc lliure amb només «des de» s'acaba on comença el següent (o al final)
      bl.forEach((b, j) => { if (b.a != null && b.b == null) { const nx = bl.find((x, k) => k > j && x.a != null && x.a > b.a); b.b = nx ? nx.a : D0 || null } });
      return { pr, bl, media: (pr.media || []).map(x => mediaPub(x, url)).filter(Boolean) };
    }).filter(x => String(x.pr.nom || "").trim() || String(x.pr.frase || "").trim() || x.media.length || x.bl.length).map((x, i) => {
      const ll = lletra(i);
      return { id: x.pr.id, ll, nom: String(x.pr.nom || "").trim(), frase: String(x.pr.frase || "").trim(), media: x.media,
        blocs: x.bl.map((b, j) => ({ n: ll + (j + 1), titol: titolDe(b, L), text: String(b.text || "").trim(), a: c ? b.a : null, b: c ? b.b : null, frag: b.frag && b.frag.nom && !(b.inici && !String(b.titol || "").trim()) ? b.frag : null, refs: (b.refs || []).map(x => mediaPub(x, url)).filter(Boolean) })) };
    });
    const f = t.final || {};
    if (String(f.titol || "").trim() || String(f.text || "").trim() || String(f.url || "").trim()) {
      const u = /^https?:\/\//i.test(String(f.url || "").trim()) ? String(f.url).trim() : "", ll = (u.match(/[?&]list=([\w-]+)/) || [])[1], v = vidDe(u);
      out.final = { titol: String(f.titol || "").trim(), text: String(f.text || "").trim(), url: u };
      // una llista o un vídeo de YouTube, o un vídeo de Vimeo, es veu a la pàgina
      if (ll) out.final.emb = "https://www.youtube-nocookie.com/embed/videoseries?list=" + ll + "&rel=0&modestbranding=1";
      else if (v && v.k === "yt") out.final.emb = "https://www.youtube-nocookie.com/embed/" + v.id + "?rel=0&modestbranding=1";
      else if (v) out.final.emb = "https://player.vimeo.com/video/" + v.id + "?dnt=1" + (v.h ? "&h=" + v.h : "");
    }
    // tipografies pujades que fa servir l'estil
    out.fonts = [...new Set([es.fT, es.fS, es.fX, es.fE].filter(n => String(n).startsWith("u:")))].map(n => { const u = (o.fonts || []).find(x => "u:" + x.id === n); return u && u.arxiu ? { fam: famDe(n).split(",")[0].replace(/"/g, ""), src: (o.font || url)(u.arxiu) } : null }).filter(Boolean);
    return out;
  }
  // tots els arxius del magatzem que pot demanar la pàgina pública (la resta no es donen)
  function arxius(t, p, fonts) {
    const ids = new Set(), m = x => { if (x) { x.img && ids.add(x.img); x.video && ids.add(x.video) } };
    const c = audioDe(t, p); if (c) ids.add(c.id);
    if (t.logo && t.logo.id) ids.add(t.logo.id);
    m(t.portada); (t.props || []).forEach(pr => { (pr.media || []).forEach(m); (pr.blocs || []).forEach(b => (b.refs || []).forEach(m)) });
    const es = estil(t.estil); [es.fT, es.fS, es.fX, es.fE].forEach(n => { if (String(n).startsWith("u:")) { const u = (fonts || []).find(x => "u:" + x.id === n); if (u && u.arxiu) ids.add(u.arxiu) } });
    return ids;
  }
  G.TRTD = { FONTS, fontDe, famDe, pesDe, googleCSS, ESTIL, PRESETS, estil, LBL, lbl, cancoDe, audioDe, trams, blocsDe, titolDe, visible, teAlgo, lletra, vidDe, build, arxius, mm, llegeixT, num };
})(typeof window !== "undefined" ? window : globalThis);
