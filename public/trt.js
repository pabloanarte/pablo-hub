// Pestanya «Treatment» dels videoclips i de la publicitat (window.TRT, 11 des. 2026): el document per presentar la idea a l'artista o al client,
// com una pàgina web amb la cançó que sona a baix. Dades i estil a trtd.js; la pàgina la dibuixa trtv.js (la mateixa a la vista prèvia i a /t/<token>).
// - Editor a l'esquerra (portada, propostes, desenvolupament per blocs, referències finals, estil i compartir) i vista prèvia a la dreta
//   (escriptori o mòbil), que es refà a cada canvi sense recarregar els vídeos ni aturar la cançó. En mòbil, «Veure com queda».
// - El desenvolupament d'una proposta pot seguir el desglossament de la cançó (marques i fragments del Resum, canco.js): un bloc per tram,
//   amb els temps que hi hagi a la cançó en cada moment. Es poden afegir blocs lliures. A la publicitat (sense cançó al Resum) es pot pujar un àudio.
// - Estil: plantilles (Negre, Paper, Neó, Blanc, Cine i les desades), colors, tipografies (Google Fonts o pujades) i majúscules.
//   `ajust:trtestils` {l:[{id, nom, estil}], fonts:[{id, nom, arxiu}], def (estil per als treatments nous)}.
window.TRT = (() => {
  const E = H.E, T = window.TRTD;
  const es = p => !!p && (p.categoria === "Videoclip" || p.categoria === "Publicitat");
  const idDe = pid => "trt:" + String(pid).replace(/^proyecto:/, "");
  const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const tok = () => [...crypto.getRandomValues(new Uint8Array(20))].map(x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
  const url = t => location.origin + "/t/" + t.tok;
  const MAXB = 95 * 1024 * 1024;
  const ICP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`;

  // ---------- estat ----------
  let tGT = 0, tNum = 0, D = null, P = null, AJ = null, EL = null, pvMode = "esc", obertsB = new Set(), tPv = 0, firmaC = "";
  const ajust = async () => { if (!AJ) { const a = await H.col("ajust"); AJ = a.find(x => x.id === "ajust:trtestils") || { id: "ajust:trtestils", l: [], fonts: [] } } AJ.l = AJ.l || []; AJ.fonts = AJ.fonts || []; return AJ };
  const fitxaDef = (p, L, nom) => { const l = T.lbl(L), c = T.cancoDe(p), vc = p.categoria === "Videoclip";
    return [{ id: nid(), k: vc ? l.art : l.marca, v: (p.artista || (p.web || {}).artista || "").trim() }, { id: nid(), k: l.fmt, v: (vc ? l.vc : l.spot) + (c && c.dur ? " · " + T.mm(c.dur) : "") }, { id: nid(), k: l.dir, v: nom || "Pablo Anarte" }] };
  function nou(p, aj, nom) {
    const c = T.cancoDe(p);
    return { id: idDe(p.id), proyecto: p.id, tok: tok(), actiu: false, pw: "", lang: "es", titol: p.titulo || "", fitxa: fitxaDef(p, "es", nom), intro: "",
      props: [{ id: nid(), nom: "", frase: "", media: [], canco: c ? 1 : 0, blocs: [] }], final: { titol: "", text: "", url: "" }, estil: { ...(aj.def || T.PRESETS[0].estil) } };
  }
  const desa = () => { if (!D) return; D.mod = Date.now(); H.put(D); programaPv(); clearTimeout(tGT); tGT = setTimeout(alGT, 2500) };
  const audio = () => T.audioDe(D, P);
  const segueix = pr => !!(pr.canco && T.cancoDe(P));

  // ---------- vista prèvia ----------
  const dades = () => T.build(D, P, { url: id => "/api/archivo/" + id, fonts: (AJ || {}).fonts || [] });
  const SRCDOC = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${location.origin}/"><style>html,body{margin:0;background:#000}</style><script src="/trtd.js"><\/script><script src="/trtv.js"><\/script></head><body><div id="b"></div><script>
addEventListener("message",e=>{if(e.source!==parent||!e.data||!e.data.trt)return;const d=e.data.trt;document.documentElement.style.background=d.estil.fons;document.body.style.background=d.estil.fons;TRTV.render(document.getElementById("b"),d,{prev:1})});
parent.postMessage({trtLlest:1},"*");<\/script></body></html>`;
  function programaPv(ara) { clearTimeout(tPv); tPv = setTimeout(enviaPv, ara ? 0 : 180) }
  function enviaPv() { if (!D || !P) return; const d = dades(); document.querySelectorAll("iframe.trtif").forEach(f => { try { f.contentWindow && f.contentWindow.postMessage({ trt: d }, "*") } catch (e) { } }) }
  addEventListener("message", e => { if (e.data && e.data.trtLlest && [...document.querySelectorAll("iframe.trtif")].some(f => f.contentWindow === e.source)) programaPv(1) });
  // escala la vista prèvia: escriptori = 1280 px d'ample; mòbil = 390 × 844
  function ajustaPv() {
    const c = document.getElementById("trtfr"), f = c && c.querySelector("iframe"); if (!f) return;
    const W = c.clientWidth, Hh = c.clientHeight; if (!W || !Hh) return;
    c.classList.toggle("mob", pvMode === "mob");
    if (pvMode === "mob") { const k = Math.min(1, (Hh - 16) / 844, (W - 16) / 390); f.style.width = "390px"; f.style.height = "844px"; f.style.transform = `scale(${k})`; f.style.left = Math.round((W - 390 * k) / 2) + "px"; f.style.top = "8px"; f.classList.add("mob") }
    else { const k = W / 1280; f.style.width = "1280px"; f.style.height = Math.round(Hh / k) + "px"; f.style.transform = `scale(${k})`; f.style.left = "0"; f.style.top = "0"; f.classList.remove("mob") }
  }
  let ro = null;
  function veureMobil() {
    const o = document.createElement("div"); o.className = "trtfull";
    o.innerHTML = `<div class="trtfullb"><button class="b2" data-tr="tancapv">Tancar</button><span>Vista prèvia · ${D.actiu ? "així la veu qui obre l'enllaç" : "encara no està publicat"}</span><a class="b2" href="${E(url(D))}" target="_blank" rel="noopener" ${D.actiu ? "" : "hidden"}>Obrir ↗</a></div><iframe class="trtif" title="Vista prèvia"></iframe>`;
    document.body.appendChild(o); document.body.style.overflow = "hidden";
    o.querySelector("iframe").srcdoc = SRCDOC;
    o.addEventListener("click", e => { if (e.target.closest('[data-tr="tancapv"]')) { o.remove(); document.body.style.overflow = "" } });
  }

  // ---------- pintar ----------
  async function pinta(el, p, v, viu) {
    EL = el; const aj = await ajust(), nomP = window.PERFIL ? await PERFIL.nom().catch(() => "") : ""; if (!viu()) return;
    const l = await H.col("trt").catch(() => []); if (!viu()) return;
    const ja = el.querySelector("#trtw");
    P = p; D = l.find(x => x.id === idDe(p.id)) || (D && D.id === idDe(p.id) ? D : nou(p, aj, nomP));
    // si ja hi era (es torna a pintar perquè s'ha desat alguna cosa): només es posa al dia el que depèn de la cançó, i la vista prèvia
    if (ja && ja.dataset.pid === p.id) { const f = firma(); if (f !== firmaC) { firmaC = f; pintaEd() } programaPv(); return }
    obertsB = new Set();
    if (window.CAN && CAN.atura) CAN.atura(); // que no sonin la cançó del Resum i la de la vista prèvia alhora
    focus(true);
    el.innerHTML = `<button class="b trtveure" data-tr="veure">Veure com queda</button><div id="trtw" data-pid="${E(p.id)}"><div class="trted" id="trted"></div><div class="trtpv"><div class="trtpvb"><button class="b2 trtmn" data-tr="menu" title="Mostrar o amagar el menú">Menú</button><div class="seg" style="margin:0"><button class="t ${pvMode === "esc" ? "on" : ""}" data-tr="pv" data-m="esc">Escriptori</button><button class="t ${pvMode === "mob" ? "on" : ""}" data-tr="pv" data-m="mob">Mòbil</button></div><span style="flex:1"></span><button class="b2" data-tr="veure">Pantalla completa</button><a class="b2 trtobre" href="${E(url(D))}" target="_blank" rel="noopener" ${D.actiu ? "" : "hidden"}>Obrir l'enllaç ↗</a></div><div class="trtfr" id="trtfr"><iframe class="trtif" title="Vista prèvia"></iframe></div><p class="em trtpvn">Es posa al dia mentre escrius. Toca ▶ a baix per escoltar-la: els blocs s'il·luminen quan sonen.</p></div></div>`;
    el.querySelector("#trtfr iframe").srcdoc = SRCDOC;
    if (ro) ro.disconnect(); ro = new ResizeObserver(ajustaPv); ro.observe(el.querySelector("#trtfr"));
    firmaC = firma(); pintaEd(); ajustaPv();
  }
  // empremta del que ve del projecte (cançó, títol): si canvia, l'editor es torna a pintar
  const firma = () => { const c = T.cancoDe(P); return JSON.stringify([P.titulo, P.categoria, c && [c.id, c.dur, c.marques, c.frags]]) };

  const fld = (k, l, v, ph, ta, attrs = "") => `<label>${l}</label>${ta ? `<textarea data-tf="${k}" rows="${ta}" placeholder="${E(ph || "")}" ${attrs}>${E(v || "")}</textarea>` : `<input data-tf="${k}" value="${E(v || "")}" placeholder="${E(ph || "")}" ${attrs}>`}`;
  // camp amb el focus, per tornar-l'hi després de repintar (p. ex. passar amb el tabulador de «Des de» a «Fins a»)
  const ATR = ["tf", "fk", "pf", "bf", "es", "mf", "tr"];
  function focusDe(ed) {
    const a = document.activeElement; if (!a || !ed.contains(a)) return null;
    const k = ATR.find(x => a.dataset && a.dataset[x] != null); if (!k) return null;
    const wrap = (s, n) => { const c = a.closest(s); return c ? `[${n}="${CSS.escape(c.getAttribute(n))}"] ` : "" };
    return { sel: wrap("[data-pr]", "data-pr") + wrap("[data-bl]", "data-bl") + wrap("[data-fx]", "data-fx") + `[data-${k}="${CSS.escape(a.dataset[k])}"]` + (a.dataset.hex ? "[data-hex]" : a.tagName === "INPUT" && a.type === "color" ? '[type="color"]' : ""), s: a.selectionStart, e: a.selectionEnd };
  }
  function pintaEd() {
    const ed = document.getElementById("trted"); if (!ed || !D) return;
    const fo = focusDe(ed);
    const y = window.scrollY, c = audio(), cD = T.cancoDe(P), vc = P.categoria === "Videoclip", L = D.lang || "es";
    const lt = T.lbl(L);
    let h = "";
    // compartir
    h += `<div class="card trtcomp"><h3>Compartir</h3>
      ${D.actiu ? `<p class="trtok"><i class="dot" style="background:var(--green,#34c759)"></i>Publicat${D.pw ? " · amb contrasenya" : ""}</p>
        <div class="row"><input readonly value="${E(url(D))}" onclick="this.select()"><button class="b2" data-tr="copia">Copiar</button></div>` : `<p class="em" style="margin:0 0 12px">Quan el publiquis, tindrà un enllaç per enviar-lo${vc ? " a l'artista" : " al client"}. Mentrestant, només el veus tu aquí.</p>`}
      <div class="trtg2c"><div><label>Contrasenya (opcional)</label><input data-tf="pw" value="${E(D.pw || "")}" placeholder="Sense contrasenya" autocomplete="off"></div>
      <div><label>Idioma de la pàgina</label><div class="seg" style="margin:4px 0">${[["es", "Castellà"], ["ca", "Català"], ["en", "Anglès"]].map(([k, t]) => `<button class="t ${L === k ? "on" : ""}" data-tr="lang" data-l="${k}">${t}</button>`).join("")}</div></div></div>
      <label class="ck" style="margin-top:14px"><input type="checkbox" data-tr="coment" ${D.coment ? "checked" : ""}> <span>Deixar que ${vc ? "l'artista" : "el client"} triï una proposta i comenti</span></label>
      ${D.actiu ? `<p class="em trtvis" id="trtvis" style="margin:10px 0 0">…</p>` : ""}
      <div id="trtres"></div>
      <div class="ls" style="margin-top:12px">${D.actiu ? `<button class="b2" data-tr="despub">Deixar de compartir</button>` : `<button class="b" data-tr="pub">Publicar el treatment</button>`}<button class="b2" data-tr="pdf">Exportar en PDF</button></div></div>`;
    // portada
    h += `<div class="card"><h3>Portada</h3>
      ${fld("titol", "Títol", D.titol, P.titulo || "Títol")}
      <label>Imatge o vídeo de fons</label>${mgrid(D.portada ? [D.portada] : [], "portada", 1)}
      <label>Logo (opcional)</label><div class="trtlogo">${D.logo && D.logo.id ? `<img src="/api/archivo/${E(D.logo.id)}" alt=""><button class="trtx" data-tr="treulogo" title="Treure">×</button>` : `<label class="b2 trtup">Pujar el logo (PNG transparent)<input type="file" accept="image/*" data-up="logo" hidden></label>`}</div>
      <label>Fitxa</label><div class="trtfx">${(D.fitxa || []).map(f => `<div class="trtfxr" data-fx="${E(f.id)}"><input data-fk="k" value="${E(f.k)}" placeholder="${E(lt.art)}"><input data-fk="v" value="${E(f.v)}" placeholder="—"><button class="trtx" data-tr="treufx" title="Treure">×</button></div>`).join("")}</div>
      <button class="b2" data-tr="noufx" style="margin-top:6px">+ Línia</button>
      ${fld("intro", "Text d'introducció (opcional)", D.intro, "Unes línies sobre la idea, sota la portada", 3)}</div>`;
    // cançó o àudio
    h += `<div class="card"><h3>${vc ? "Cançó" : "Àudio"}</h3>${cD ? `<p class="trtso"><b>${E(String(cD.nom || "Cançó").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/_+/g, " "))}</b> <span class="em">${cD.dur ? T.mm(cD.dur) : ""} · ${T.trams(cD).length} ${T.trams(cD).length === 1 ? "tram" : "trams"} al desglossament</span></p><p class="em" style="margin:6px 0 10px">Sona a baix del treatment. Els blocs que segueixen la cançó agafen les marques i els fragments del Resum: si els mous allà, canvien aquí.</p><button class="b2" data-tr="resum">Editar les marques al Resum</button>`
      : vc ? `<p class="em" style="margin:0 0 10px">Puja la cançó al Resum del projecte: sonarà a baix del treatment i podràs fer-ne el desglossament per blocs.</p><button class="b2" data-tr="resum">Anar al Resum</button>`
      : `${D.audio && D.audio.id ? `<p class="trtso"><b>${E(String(D.audio.nom || "Àudio").replace(/\.[a-z0-9]{2,4}$/i, ""))}</b> <span class="em">${D.audio.dur ? T.mm(D.audio.dur) : ""}</span><button class="trtx" data-tr="treuaudio" title="Treure">×</button></p><p class="em" style="margin:6px 0 0">Sona a baix. Als blocs pots posar des de quin segon fins a quin.</p>` : `<p class="em" style="margin:0 0 10px">Opcional: la música o la maqueta de l'espot (fins a 95 MB). Sonarà a baix i els blocs s'il·luminaran segons els temps que hi posis.</p><label class="b2 trtup">Pujar l'àudio<input type="file" accept="audio/*" data-up="audio" hidden></label>`}`}</div>`;
    // propostes
    h += (D.props || []).map((pr, i) => proposta(pr, i, c, cD, L)).join("");
    h += `<button class="b2 trtnp" data-tr="noupr">+ Proposta</button>`;
    // final
    const f = D.final || {};
    h += `<div class="card"><h3>Referències al final</h3><p class="em" style="margin:0 0 4px">Per exemple, una llista de YouTube amb totes les referències. Si és una llista o un vídeo de YouTube o Vimeo, es veurà a la pàgina.</p>
      ${fld("final.titol", "Títol", f.titol, "Llista de YouTube")}${fld("final.text", "Text", f.text, "Totes les referències, en una llista.", 2)}${fld("final.url", "Enllaç", f.url, "https://www.youtube.com/playlist?list=…")}</div>`;
    // estil
    h += estilCard();
    ed.innerHTML = h;
    window.scrollTo(0, y);
    respostes();
    if (fo) { const x = ed.querySelector(fo.sel); if (x) { x.focus({ preventScroll: true }); try { if (fo.s != null && x.setSelectionRange) x.setSelectionRange(fo.s, fo.e) } catch (e) { } } }
    programaPv();
  }

  function proposta(pr, i, c, cD, L) {
    const n = D.props.length, ll = T.lletra(i), bl = T.blocsDe(pr, segueix(pr) ? cD : null);
    let k = 0; const nums = bl.map(b => T.visible(b, L) ? ll + (++k) : "");
    return `<div class="card trtpr" data-pr="${E(pr.id)}"><h3><span class="trtll">${E(ll)}</span>${n > 1 ? `Proposta ${E(ll)}` : "Proposta"}<span style="flex:1"></span>${n > 1 ? `<button class="trtic" data-tr="prup" title="Pujar" ${i ? "" : "disabled"}>↑</button><button class="trtic" data-tr="prdn" title="Baixar" ${i < n - 1 ? "" : "disabled"}>↓</button>` : ""}</h3>
      <label>Nom</label><input data-pf="nom" value="${E(pr.nom || "")}" placeholder="${P.categoria === "Publicitat" ? "La terrassa" : "El desert"}">
      <label>En una frase</label><textarea data-pf="frase" rows="2" placeholder="${P.categoria === "Publicitat" ? "Una tarda d'estiu que no s'acaba mai. La marca, al centre de la taula." : "Del dia a la nit als Monegros. Un miratge, i el final en un plató negre."}">${E(pr.frase || "")}</textarea>
      <label>Referència principal</label>${mgrid(pr.media || [], "pm:" + pr.id)}
      <div class="trtdes"><div class="trtdh"><b>Desenvolupament</b>${cD ? `<label class="ck trtsg"><input type="checkbox" data-tr="segueix" ${pr.canco ? "checked" : ""}> Seguir el desglossament de la cançó</label>` : ""}</div>
      ${segueix(pr) && !T.trams(cD).length ? `<p class="em trtav">La cançó encara no té marques ni fragments. Posa'n al Resum (tecla M o el botó «Marcar») i cada tram serà un bloc.</p>` : ""}
      ${bl.map((b, j) => bloc(pr, b, nums[j], c, L)).join("") || (segueix(pr) ? "" : `<p class="em trtav">Encara no hi ha blocs.</p>`)}
      <button class="b2" data-tr="noubl" style="margin-top:8px">+ Bloc${segueix(pr) ? " lliure" : ""}</button></div>
      ${n > 1 ? `<button class="del" data-tr="treupr">Eliminar la proposta ${E(ll)}</button>` : ""}</div>`;
  }
  const keyB = b => b.src ? "s-" + b.src : b.id;
  function bloc(pr, b, num, c, L) {
    const k = keyB(b), obert = obertsB.has(k), tit = T.titolDe(b, "ca"), tc = c && b.a != null ? T.mm(b.a) + (b.b != null ? "–" + T.mm(b.b) : "") : "";
    const cap = `<span class="trtbn">${num ? E(num) : "—"}</span>${tc ? `<span class="trtbt">${tc}</span>` : ""}${b.frag && b.frag.nom ? `<span class="trtbf" style="--fc:${E(b.frag.color || "var(--mut)")}"><i></i><span>${E(b.frag.nom)}</span></span>` : ""}<span class="trtbtt">${num ? (tit ? E(tit) : `<span class="em">Sense títol</span>`) : `<span class="em">${tit ? E(tit) + " · " : ""}buit, no surt</span>`}</span>${(b.refs || []).length ? `<span class="trtbr">${b.refs.length} ref.</span>` : ""}${b.orfe ? `<span class="trtbo">Ja no és a la cançó · no surt</span>` : ""}`;
    if (!obert) return `<div class="trtb" data-bl="${E(k)}"><button class="trtbh" data-tr="obre">${cap}<i class="trtch">›</i></button></div>`;
    const ph = b.tNom || (b.inici && b.frag ? b.frag.nom : "") || (b.ini ? "Inici" : "L'arribada");
    return `<div class="trtb on" data-bl="${E(k)}"><button class="trtbh" data-tr="obre">${cap}<i class="trtch">›</i></button><div class="trtbc">
      <label>Títol</label><input data-bf="titol" value="${E(b.titol || "")}" placeholder="${E(ph)}" data-def="${E(T.titolDe({ ...b, titol: "" }, "ca"))}">
      <label>Què passa</label><textarea data-bf="text" rows="3" placeholder="Arriba al desert en cotxe, de dia.">${E(b.text || "")}</textarea>
      ${b.lliure && c ? `<div class="trtg2"><div><label>Des de</label><input data-bf="a" value="${b.a != null ? T.mm(b.a) : ""}" placeholder="0:25" inputmode="numeric"></div><div><label>Fins a</label><input data-bf="b" value="${b.b != null ? T.mm(b.b) : ""}" placeholder="0:40" inputmode="numeric"></div></div>` : ""}
      ${b.src && !b.orfe ? `<p class="em trtbs">${b.ini ? "Des del principi de la cançó fins a la primera marca." : "Els temps surten de la cançó."}</p>` : ""}
      <label>Referències</label>${mgrid(b.refs || [], "br:" + pr.id + ":" + k)}
      <div class="ls trtba">${b.lliure && !(c && b.a != null) ? `<button class="trtic" data-tr="blup" title="Pujar">↑</button><button class="trtic" data-tr="bldn" title="Baixar">↓</button>` : ""}<span style="flex:1"></span>${b.src && !b.orfe ? (T.teAlgo(b) ? `<button class="del" data-tr="buida">Buidar el bloc</button>` : "") : `<button class="del" data-tr="treubl">Eliminar el bloc</button>`}</div>
    </div></div>`;
  }
  // graella de mèdia: «where» = portada | pm:<proposta> | br:<proposta>:<bloc>
  function mgrid(l, where, un) {
    return `<div class="trtmg" data-mw="${E(where)}">${l.map(x => `<button class="trtmt" data-tr="mi" data-mi="${E(x.id)}" title="${E(x.peu || "")}">${thumb(x)}${x.k === "video" ? `<i class="trtmk">vídeo</i>` : x.k === "yt" ? `<i class="trtmk">YouTube</i>` : x.k === "vimeo" ? `<i class="trtmk">Vimeo</i>` : ""}</button>`).join("")}${un && l.length ? "" : `<button class="trtmt trtadd" data-tr="afegeix" title="Afegir">+</button>`}</div>`;
  }
  const thumb = x => { const s = x.img ? "/api/archivo/" + x.img : x.thumb || ""; return s ? `<img src="${E(s)}" alt="" loading="lazy" onerror="this.remove()">` : x.k === "video" && x.video ? `<video src="/api/archivo/${E(x.video)}#t=0.5" muted playsinline preload="metadata"></video>` : `<span>${E(x.peu || x.url || "")}</span>` };

  // ---------- estil ----------
  function estilCard() {
    const es = T.estil(D.estil), aj = AJ;
    const opF = sel => { const g = {}; T.FONTS.forEach(f => (g[f.cat] = g[f.cat] || []).push(f)); return Object.entries(g).map(([cat, l]) => `<optgroup label="${E(cat)}">${l.map(f => `<option value="${E(f.n)}" ${sel === f.n ? "selected" : ""}>${E(f.n)}</option>`).join("")}</optgroup>`).join("") + (aj.fonts.length ? `<optgroup label="Les meves">${aj.fonts.map(f => `<option value="u:${E(f.id)}" ${sel === "u:" + f.id ? "selected" : ""}>${E(f.nom)}</option>`).join("")}</optgroup>` : "") };
    const opW = (n, w) => { const f = T.fontDe(n), ps = f ? f.pes : [400, 700]; return ps.map(x => `<option value="${x}" ${+w === x ? "selected" : ""}>${{ 400: "Normal", 700: "Negreta", 800: "Molt negreta", 900: "Extranegreta" }[x] || x}</option>`).join("") };
    const col = (k, l) => `<div class="trtcol"><input type="color" data-es="${k}" value="${es[k]}"><span>${l}</span><input data-es="${k}" data-hex="1" value="${es[k]}" maxlength="7" spellcheck="false"></div>`;
    const sw = x => { const e = T.estil(x.estil); return `<span class="trtsw" style="background:${e.fons};color:${e.text};font-family:${E(T.famDe(e.fT))};font-weight:${e.wT}">Aa<i style="background:${e.acc}"></i></span>` };
    const igual = x => JSON.stringify(T.estil(x)) === JSON.stringify(es);
    return `<div class="card"><h3>Estil</h3>
      <label>Plantilles</label><div class="trtpre">${T.PRESETS.map(x => `<button class="trtpi ${igual(x.estil) ? "on" : ""}" data-tr="preset" data-p="${x.id}">${sw(x)}<b>${E(x.nom)}</b></button>`).join("")}${aj.l.map(x => `<span class="trtpw"><button class="trtpi ${igual(x.estil) ? "on" : ""}" data-tr="plant" data-p="${E(x.id)}">${sw(x)}<b>${E(x.nom)}</b></button><button class="trtx" data-tr="treuplant" data-p="${E(x.id)}" title="Esborrar la plantilla">×</button></span>`).join("")}</div>
      <label>Colors</label><div class="trtcols">${col("fons", "Fons")}${col("text", "Text")}${col("sec", "Text secundari")}${col("acc", "Accent (el bloc que sona)")}</div>
      <label>Tipografies</label>
      <div class="trtft"><span>Títol de portada</span><select data-es="fT">${opF(es.fT)}</select><select data-es="wT">${opW(es.fT, es.wT)}</select></div>
      <div class="trtft"><span>Títols</span><select data-es="fS">${opF(es.fS)}</select><select data-es="wS">${opW(es.fS, es.wS)}</select></div>
      <div class="trtft"><span>Text</span><select data-es="fX">${opF(es.fX)}</select></div>
      <div class="trtft"><span>Etiquetes</span><select data-es="fE">${opF(es.fE)}</select></div>
      <label class="b2 trtup" style="margin-top:8px">Pujar una tipografia (.woff2, .woff, .otf, .ttf)<input type="file" accept=".woff2,.woff,.otf,.ttf,font/*" data-up="font" hidden></label>
      ${aj.fonts.length ? `<div class="trtfl">${aj.fonts.map(f => `<span class="chip">${E(f.nom)}<button class="trtx" data-tr="treufont" data-p="${E(f.id)}" title="Esborrar">×</button></span>`).join("")}</div>` : ""}
      <label>Majúscules</label>
      <label class="ck"><input type="checkbox" data-es="majT" ${es.majT ? "checked" : ""}> Títol de portada</label>
      <label class="ck"><input type="checkbox" data-es="majS" ${es.majS ? "checked" : ""}> Títols de propostes i blocs</label>
      <label class="ck"><input type="checkbox" data-es="majE" ${es.majE ? "checked" : ""}> Etiquetes</label>
      <label>Mida del títol de portada <span data-mida>${Math.round(es.mida * 100)} %</span></label><input type="range" min="60" max="160" step="5" data-es="mida" value="${Math.round(es.mida * 100)}" class="trtrng">
      <div class="ls" style="margin-top:14px">${D.portada && (D.portada.img || D.portada.thumb) ? `<button class="b2" data-tr="paleta">Colors de la portada</button>` : ""}<button class="b2" data-tr="desaplant">Desar com a plantilla</button><button class="b2" data-tr="perdef">Fer-lo servir als treatments nous</button></div></div>`;
  }

  // ---------- respostes i vegades que s'ha obert ----------
  // trtmsg:<id> {l:[{id, d, nom, tipus vot|com, prop, bloc, text}]} i trtvis:<id> {n, primer, ultim}: només els escriu l'API pública
  const sufDe = id => String(id).replace(/^trt:/, "");
  const quan = d => { const x = new Date(d); return x.toLocaleDateString("ca-ES", { day: "numeric", month: "short" }) + " · " + x.toLocaleTimeString("ca-ES", { hour: "2-digit", minute: "2-digit" }) };
  async function respostes() {
    if (!D) return; const id = D.id, [ms, vs] = await Promise.all([H.col("trtmsg", true).catch(() => []), H.col("trtvis", true).catch(() => [])]); if (!D || D.id !== id) return;
    const l = ((ms.find(x => x.id === "trtmsg:" + sufDe(id)) || {}).l) || [], v = vs.find(x => x.id === "trtvis:" + sufDe(id));
    const ev = document.getElementById("trtvis"); if (ev) ev.textContent = v && v.n ? `Obert ${v.n === 1 ? "1 vegada" : v.n + " vegades"} · la primera, ${quan(v.primer)}${v.n > 1 ? ` · l'última, ${quan(v.ultim)}` : ""}` : "Encara no l'ha obert ningú.";
    const er = document.getElementById("trtres"); if (!er) return;
    if (!l.length) { er.innerHTML = ""; return }
    const nou = m => !D.vist || m.d > D.vist, vots = l.filter(m => m.tipus === "vot"), cs = l.filter(m => m.tipus !== "vot"), vot = vots.at(-1);
    er.innerHTML = `<div class="trtrs"><b>Respostes</b>${vot ? `<p class="trtrv${nou(vot) ? " nou" : ""}">Tria la proposta <span class="trtll sm">${E(vot.prop)}</span>${vot.nom ? " · " + E(vot.nom) : ""} <small>${E(quan(vot.d))}</small></p>` : ""}
      ${cs.slice().reverse().map(m => `<div class="trtrc${nou(m) ? " nou" : ""}"><small>${E([m.nom || "Sense nom", m.bloc ? "bloc " + m.bloc : "comentari general", quan(m.d)].join(" · "))}</small><p>${E(m.text)}</p></div>`).join("")}</div>`;
    // vistes aquí, ja no surten com a noves (ni a Avui)
    if (l.some(nou)) { D.vist = l.at(-1).d; H.put(D) }
  }
  // Avui: projectes amb respostes noves
  async function pendents() {
    const [ts, ms, ps] = await Promise.all([H.col("trt"), H.col("trtmsg", true).catch(() => []), H.col("proyecto")]);
    return ts.filter(t => t.actiu && t.coment).map(t => { const p = ps.find(x => x.id === t.proyecto), d = ms.find(x => x.id === "trtmsg:" + sufDe(t.id)); return [p, ((d && d.l) || []).filter(m => !t.vist || m.d > t.vist)] }).filter(([p, l]) => p && es(p) && l.length);
  }

  // ---------- PDF: la mateixa pàgina, sense reproductor, amb els vídeos com a imatge fixa ----------
  function pdf() {
    const w = window.open("", "_blank"); if (!w) return H.toast("El navegador ha bloquejat la finestra: permet les finestres emergents");
    const d = dades(), web = D.actiu ? url(D) : "";
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${E(d.titol || "Treatment")}</title><base href="${location.origin}/"><style>html,body{margin:0;background:${d.estil.fons}}</style><script src="/trtd.js"><\/script><script src="/trtv.js"><\/script></head><body><div id="b"></div><script>
TRTV.render(document.getElementById("b"), ${JSON.stringify(d).replace(/</g, "\\u003c")}, { print: 1, web: ${JSON.stringify(web)} });
const imgs = [...document.images]; Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r }))).then(() => (document.fonts ? document.fonts.ready : 0)).then(() => setTimeout(() => print(), 300));
<\/script></body></html>`);
    w.document.close();
  }

  // ---------- colors a partir de la portada ----------
  async function paleta() {
    const src = D.portada.img ? "/api/archivo/" + D.portada.img : D.portada.thumb;
    const im = await new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src }); if (!im) return H.toast("No s'ha pogut llegir la imatge");
    let px; try { const c = document.createElement("canvas"); c.width = 64; c.height = Math.max(1, Math.round(64 * im.naturalHeight / im.naturalWidth)); const x = c.getContext("2d"); x.drawImage(im, 0, 0, c.width, c.height); px = x.getImageData(0, 0, c.width, c.height).data } catch (e) { return H.toast("No s'ha pogut llegir la imatge (ve d'un altre lloc)") }
    // colors per grups (k-means senzill, 6 grups)
    const pts = []; for (let i = 0; i < px.length; i += 4) pts.push([px[i], px[i + 1], px[i + 2]]);
    let cs = Array.from({ length: 6 }, (_, k) => pts[Math.floor((k + .5) * pts.length / 6)].slice()), n = [];
    for (let it = 0; it < 8; it++) { const s = cs.map(() => [0, 0, 0, 0]); pts.forEach(p => { let b = 0, bd = 1e9; cs.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; b = k } }); s[b][0] += p[0]; s[b][1] += p[1]; s[b][2] += p[2]; s[b][3]++ }); cs = s.map((x, k) => x[3] ? [x[0] / x[3], x[1] / x[3], x[2] / x[3]] : cs[k]); n = s.map(x => x[3]) }
    const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255, sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0 };
    const hx = c => "#" + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join(""), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const ord = cs.map((c, k) => ({ c, n: n[k] })).sort((a, b) => b.n - a.n), dom = ord[0].c, clar = lum(dom) > .55;
    // fons: el color que domina, portat a molt fosc (o molt clar); accent: el més saturat que es vegi bé sobre el fons
    const fons = clar ? mix(dom, [255, 255, 255], .82) : mix(dom, [0, 0, 0], .82), text = clar ? mix(dom, [0, 0, 0], .9) : mix(dom, [255, 255, 255], .9), sec = mix(text, fons, .45);
    const acc = (cs.slice().sort((a, b) => sat(b) - sat(a)).find(c => Math.abs(lum(c) - lum(fons)) > .3) || text);
    D.estil = T.estil({ ...T.estil(D.estil), fons: hx(fons), text: hx(text), sec: hx(sec), acc: hx(acc) }); desa(); pintaEd(); H.toast("Colors de la portada aplicats");
  }

  // ---------- les referències dels blocs, al guió tècnic del videoclip ----------
  // El GT que surt de la cançó (canco.js, p.canco.gt) té un pla per marca (mrc = id de la marca) i una escena per fragment. La primera
  // imatge de cada bloc de la cançó va al pla (o al primer pla de l'escena) si no en té cap, marcada `imgTrt`; si es treu del treatment, se'n va.
  async function alGT() {
    const c = T.cancoDe(P); if (!D || !c || !c.gt) return;
    const g = (await H.col("gt")).find(x => x.id === c.gt); if (!g || !Array.isArray(g.escenas)) return;
    const pr = (D.props || []).find(x => x.canco); const img = {};
    if (pr) (pr.blocs || []).forEach(b => { const r = b.src && (b.refs || []).find(x => x.img); if (r) img[b.src] = r.img });
    let canvi = false;
    g.escenas.forEach(e => (e.planos || []).forEach((pl, i) => {
      const k = pl.mrc && img[pl.mrc] ? pl.mrc : i === 0 && e.mrc && img[e.mrc] && !(e.planos || []).some(x => x.mrc && img[x.mrc]) ? e.mrc : null;
      if (k && (!pl.img || pl.imgTrt) && pl.img !== img[k]) { pl.img = img[k]; pl.imgTrt = 1; canvi = true }
      else if (!k && pl.imgTrt) { delete pl.img; delete pl.imgTrt; canvi = true }
    }));
    if (canvi) { await H.put(g, 1); if (window.GT && GT.repinta) GT.repinta(g.id) }
  }

  // ---------- mèdia ----------
  const fotograma = file => new Promise(ok => {
    const u = URL.createObjectURL(file), v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = u;
    const fi = r => { URL.revokeObjectURL(u); ok(r) }; const t0 = setTimeout(() => fi(null), 15000);
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2) };
    v.onseeked = () => { clearTimeout(t0); try { const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas"); c.width = Math.round(v.videoWidth * k) || 1280; c.height = Math.round(v.videoHeight * k) || 720; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => fi(b ? { blob: b, dur: v.duration || 0 } : null), "image/jpeg", .84) } catch (e) { fi(null) } };
    v.onerror = () => { clearTimeout(t0); fi(null) };
  });
  const puja = (blob, nom) => H.api("POST", "archivo?nombre=" + encodeURIComponent(nom), blob instanceof File ? blob : new File([blob], nom, { type: blob.type || "image/jpeg" }));
  async function pujaMedia(file, gran) {
    const vid = /^video\//.test(file.type) || /\.(mov|mp4|m4v|webm)$/i.test(file.name), img = /^image\//.test(file.type) || /\.(jpe?g|png|gif|webp|heic)$/i.test(file.name);
    if (!vid && !img) { H.toast(file.name + ": només fotos o vídeos"); return null }
    if (file.size > MAXB) { H.toast(file.name + " passa de 95 MB. Retalla'l o exporta'l a 720p."); return null }
    const base = file.name.replace(/\.\w+$/, "");
    try {
      if (vid) { const f = await fotograma(file), v = await puja(file, file.name), o = { id: nid(), k: "video", video: v.id }; if (f) o.img = (await puja(f.blob, base + ".jpg")).id; return o }
      if (/gif$/i.test(file.type) || /\.gif$/i.test(file.name)) return { id: nid(), k: "img", img: (await puja(file, file.name)).id };
      let r = null; try { r = await MED.redueix(file, gran ? 2400 : 1600) } catch (e) { }
      return { id: nid(), k: "img", img: (await puja(r ? r.blob : file, r ? base + ".jpg" : file.name)).id };
    } catch (e) { H.toast(e && e.offline ? "Sense connexió: per pujar cal internet" : "No s'ha pogut pujar " + file.name); return null }
  }
  // «Rauw Alejandro - Ni Me Conozco (Official Video)» → «Rauw Alejandro · Ni Me Conozco»; si no, «canal · títol» (sense VEVO ni «- Topic»)
  function peuDe(autor, titol) {
    const net = s => String(s || "").replace(/\s*[\(\[][^\)\]]*(official|oficial|video|vídeo|videoclip|lyric|letra|audio|visualizer|hd|4k|remaster)[^\)\]]*[\)\]]/gi, "").replace(/\s+/g, " ").trim();
    const t = net(titol), a = String(autor || "").replace(/vevo$/i, "").replace(/\s*-\s*topic$/i, "").trim(), m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    return (m ? m[1] + " · " + m[2] : [a, t].filter(Boolean).join(" · ")).slice(0, 120);
  }
  async function deEnllac(u) {
    const v = T.vidDe(u); if (!v) { H.toast("Aquest enllaç no és de YouTube ni de Vimeo"); return null }
    const o = { id: nid(), k: v.k, url: u.trim(), peu: "" }; if (v.t) o.ini = v.t;
    try { const m = await H.api("GET", "oembed?url=" + encodeURIComponent(u.trim())); o.peu = peuDe(m.autor, m.titol); if (m.thumb) o.thumb = m.thumb } catch (e) { }
    if (!o.thumb && v.k === "yt") o.thumb = "https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg";
    return o;
  }
  // llista de mèdia d'un «where» (es crea si cal)
  function llista(w, crea) {
    if (w === "portada") return { get: () => D.portada ? [D.portada] : [], set: l => { D.portada = l[0] || null } };
    const [t, pid, bk] = w.split(":"), pr = (D.props || []).find(x => x.id === pid); if (!pr) return null;
    if (t === "pm") return { get: () => pr.media || [], set: l => { pr.media = l } };
    const b = blocObj(pr, bk, crea); if (!b) return { get: () => [], set: l => { const nb = blocObj(pr, bk, 1); if (nb) nb.refs = l } };
    return { get: () => b.refs || [], set: l => { b.refs = l } };
  }
  // el bloc desat (els de la cançó es creen el primer cop que s'hi escriu)
  function blocObj(pr, k, crea) {
    pr.blocs = pr.blocs || [];
    let b = pr.blocs.find(x => (x.src ? "s-" + x.src : x.id) === k);
    if (!b && crea && k.startsWith("s-")) { b = { id: nid(), src: k.slice(2), titol: "", text: "", refs: [] }; pr.blocs.push(b) }
    return b || null;
  }
  async function afegeix(w) {
    const un = w === "portada";
    H.sheet(`<h2 style="margin-top:0">${un ? "Fons de la portada" : "Afegir referències"}</h2>
      <div class="trtadds"><label class="b trtup">Pujar fotos o vídeos<input type="file" accept="image/*,video/*" ${un ? "" : "multiple"} data-up="media" hidden></label>
      <button class="b2" data-tr="enllac">Enllaç de YouTube o Vimeo</button><button class="b2" data-tr="deref">De les referències</button></div>
      <p class="em">Vídeos fins a 95 MB (retalla'ls i exporta'ls a 720p): sonen en silenci i en bucle. Els de YouTube i Vimeo s'obren en tocar-los.</p>`, () => { delete document.getElementById("hshc").dataset.mw });
    const box = document.getElementById("hshc"); box.dataset.mw = w;
  }
  async function afegirA(w, items) {
    items = items.filter(Boolean); if (!items.length) return;
    const ls = llista(w, 1); if (!ls) return;
    ls.set(w === "portada" ? [items[0]] : ls.get().concat(items));
    desa(); pintaEd();
  }
  async function deReferencies(w) {
    const refs = (await H.col("ref")).filter(r => r.img || T.vidDe(r.url));
    let font = refs.some(r => (r.proyectos || []).includes(P.id)) ? "proj" : "tot", sel = new Set(), un = w === "portada";
    const pinta = () => {
      const l = font === "proj" ? refs.filter(r => (r.proyectos || []).includes(P.id)) : refs;
      H.sheet(`<h2 style="margin-top:0">De les referències</h2><div class="seg"><button class="t ${font === "proj" ? "on" : ""}" data-rf="proj">D'aquest projecte</button><button class="t ${font === "tot" ? "on" : ""}" data-rf="tot">Tota la biblioteca</button></div>
        ${l.length ? `<div class="trtrg">${l.map(r => `<button class="trtmt ${sel.has(r.id) ? "on" : ""}" data-ri="${E(r.id)}" title="${E(r.titulo || "")}">${r.img ? `<img src="/api/archivo/${E(r.img)}" alt="" loading="lazy">` : r.thumb ? `<img src="${E(r.thumb)}" alt="" loading="lazy">` : `<span>${E(r.titulo || r.url || "")}</span>`}${r.video ? `<i class="trtmk">vídeo</i>` : T.vidDe(r.url) ? `<i class="trtmk">${T.vidDe(r.url).k === "yt" ? "YouTube" : "Vimeo"}</i>` : ""}</button>`).join("")}</div>` : `<p class="em">Aquí encara no hi ha referències.</p>`}
        <div class="sfoot"><small>${sel.size ? sel.size + (sel.size === 1 ? " triada" : " triades") : un ? "Toca'n una" : "Toca les que vulguis"}</small><button class="b" data-rf="fet" ${sel.size ? "" : "disabled"}>Afegir</button></div>`, () => box.removeEventListener("click", fn));
    };
    pinta();
    const box = document.getElementById("hshc");
    const fn = async e => {
      const b = e.target.closest("[data-rf],[data-ri]"); if (!b) return;
      if (b.dataset.ri) { const id = b.dataset.ri; if (un) { sel = new Set([id]); return fet() } sel.has(id) ? sel.delete(id) : sel.add(id); return pinta() }
      if (b.dataset.rf === "fet") return fet();
      font = b.dataset.rf; pinta();
    };
    const fet = async () => {
      box.removeEventListener("click", fn); H.cerrar();
      const its = await Promise.all(refs.filter(r => sel.has(r.id)).map(async r => {
        const v = T.vidDe(r.url); if (v) { const o = await deEnllac(r.url); if (o && r.img) o.img = r.img; if (o && !o.peu) o.peu = r.titulo || ""; return o }
        return r.video ? { id: nid(), k: "video", video: r.video, img: r.img, peu: r.titulo || "" } : { id: nid(), k: "img", img: r.img, peu: r.titulo || "" };
      }));
      afegirA(w, its);
    };
    box.addEventListener("click", fn);
  }
  // fitxa d'una referència: peu, tram (vídeos), moure i treure
  function mediaFitxa(w, id) {
    const ls = llista(w); if (!ls) return; const l = ls.get(), i = l.findIndex(x => x.id === id), x = l[i]; if (!x) return;
    const s = x.img ? "/api/archivo/" + x.img : x.thumb || "";
    const vist = x.k === "video" ? `<video src="/api/archivo/${E(x.video)}" ${x.img ? `poster="/api/archivo/${E(x.img)}"` : ""} controls playsinline muted loop style="width:100%;max-height:46vh;border-radius:10px;background:#000"></video>` : s ? `<img src="${E(s)}" alt="" style="width:100%;max-height:46vh;object-fit:contain;border-radius:10px;background:var(--soft);display:block">` : "";
    H.sheet(`<h2 style="margin-top:0">${x.k === "img" ? "Imatge" : x.k === "video" ? "Vídeo" : x.k === "yt" ? "YouTube" : "Vimeo"}</h2>${vist}
      ${x.url ? `<p style="margin:8px 0 0"><a class="ln" href="${E(x.url)}" target="_blank" rel="noopener">Obrir l'enllaç ↗</a></p>` : ""}
      <label>Peu (artista · cançó)</label><input data-mf="peu" value="${E(x.peu || "")}" placeholder="Rauw Alejandro · Ni Me Conozco">
      ${x.k !== "img" ? `<div class="trtg2"><div><label>${x.k === "video" ? "Bucle des de" : "Comença a"}</label><input data-mf="ini" value="${x.ini != null ? T.mm(x.ini) : ""}" placeholder="0:00" inputmode="numeric"></div><div><label>${x.k === "video" ? "Fins a" : "Acaba a"}</label><input data-mf="fi" value="${x.fi != null ? T.mm(x.fi) : ""}" placeholder="${x.k === "video" ? "el final" : "—"}" inputmode="numeric"></div></div>` : ""}
      <div class="sfoot">${l.length > 1 ? `<span class="ls"><button class="b2" data-mf="esq" ${i ? "" : "disabled"}>← Moure</button><button class="b2" data-mf="dre" ${i < l.length - 1 ? "" : "disabled"}>Moure →</button></span>` : "<span></span>"}<button class="del" data-mf="treu" style="margin:0">Treure</button></div>`, () => pintaEd());
    const box = document.getElementById("hshc");
    box.oninput = e => { const t = e.target, k = t.dataset.mf; if (!k) return; if (k === "peu") { x.peu = t.value; desa() } };
    box.onchange = e => { const t = e.target, k = t.dataset.mf; if (k !== "ini" && k !== "fi") return; const v = T.llegeixT(t.value); if (v === null) delete x[k]; else if (isNaN(v)) { H.toast("Escriu el moment com 1:10"); t.value = x[k] != null ? T.mm(x[k]) : ""; return } else x[k] = v; desa() };
    box.onclick = e => { const b = e.target.closest("[data-mf]"); if (!b || b.tagName === "INPUT") return; const k = b.dataset.mf;
      if (k === "treu") { l.splice(i, 1); ls.set(l); desa(); return H.cerrar() }
      if (k === "esq" || k === "dre") { const j = k === "esq" ? i - 1 : i + 1; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; ls.set(l); desa(); H.cerrar(); return mediaFitxa(w, id) } };
  }
  // àudio de la publicitat: forma d'ona com a la cançó del videoclip (120 barres)
  async function ones(buf) {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return { ones: [], dur: 0 };
      const cx = new C(), b = await new Promise((ok, ko) => { const p = cx.decodeAudioData(buf, ok, ko); p && p.then && p.then(ok, ko) });
      const ch = b.getChannelData(0), N = 120, pas = Math.floor(ch.length / N) || 1, out = [];
      for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = i * pas; j < (i + 1) * pas && j < ch.length; j += 16) { s += ch[j] * ch[j]; n++ } out.push(Math.sqrt(s / (n || 1))) }
      const max = Math.max(...out) || 1; cx.close && cx.close();
      return { ones: out.map(v => Math.max(4, Math.round(Math.pow(v / max, .8) * 100))), dur: Math.round(b.duration * 10) / 10 };
    } catch (e) { return { ones: [], dur: 0 } }
  }

  // ---------- esdeveniments ----------
  const prDe = t => { const c = t.closest("[data-pr]"); return c && (D.props || []).find(x => x.id === c.dataset.pr) };
  const set = (o, path, v) => { const k = path.split("."); let x = o; for (let i = 0; i < k.length - 1; i++) x = x[k[i]] = x[k[i]] || {}; x[k.at(-1)] = v };
  function connecta(el) {
    const dins = e => EL === el && e.target.closest && e.target.closest("#trtw, .trtveure") && D;
    el.addEventListener("input", e => {
      if (!dins(e)) return; const t = e.target;
      if (t.dataset.tf) { set(D, t.dataset.tf, t.value); return desa() }
      if (t.dataset.fk) { const f = (D.fitxa || []).find(x => x.id === t.closest("[data-fx]").dataset.fx); if (f) { f[t.dataset.fk] = t.value; desa() } return }
      if (t.dataset.pf) { const pr = prDe(t); if (pr) { pr[t.dataset.pf] = t.value; desa() } return }
      if (t.dataset.bf === "titol" || t.dataset.bf === "text") { const pr = prDe(t), b = pr && blocObj(pr, t.closest("[data-bl]").dataset.bl, 1); if (b) { const ab = T.teAlgo(b); b[t.dataset.bf] = t.value; desa(); capBloc(t); if (ab !== T.teAlgo(b)) { clearTimeout(tNum); tNum = setTimeout(pintaEd, 500) } } return } // si el bloc passa a sortir (o deixa de sortir), es renumera
      if (t.dataset.es) { estilDe(t); return }
    });
    el.addEventListener("change", async e => {
      if (!dins(e)) return; const t = e.target;
      if (t.dataset.bf === "a" || t.dataset.bf === "b") { const pr = prDe(t), b = pr && blocObj(pr, t.closest("[data-bl]").dataset.bl); if (!b) return; const v = T.llegeixT(t.value); if (v === null) delete b[t.dataset.bf]; else if (isNaN(v)) { H.toast("Escriu el moment com 1:10"); return pintaEd() } else b[t.dataset.bf] = v; desa(); return setTimeout(pintaEd) }
      if (t.dataset.tr === "coment") { D.coment = t.checked ? 1 : 0; desa(); return }
      if (t.dataset.tr === "segueix") { const pr = prDe(t); if (!pr) return;
        // en deixar de seguir la cançó, els blocs amb contingut es queden amb el títol i els temps d'ara (blocs lliures)
        if (!t.checked) { const cD = T.cancoDe(P), bl = T.blocsDe(pr, cD), amb = bl.filter(b => b.src && !b.nou && T.teAlgo(b));
          if (amb.length && !await H.confirma(`Deixar de seguir la cançó? Els ${amb.length === 1 ? "bloc que ja tens escrit es quedarà" : amb.length + " blocs que ja tens escrits es quedaran"} amb els temps d'ara i ja no canviaran si mous les marques.`, { ok: "Deixar de seguir-la" })) { t.checked = true; return }
          pr.blocs = bl.filter(b => !b.nou && (!b.src || T.teAlgo(b))).map(b => { const o = { id: b.id, titol: String(b.titol || "").trim() || T.titolDe(b, D.lang || "es"), text: b.text || "", refs: b.refs || [] }; if (b.src) { o.de = b.src; o.deT = o.titol !== String(b.titol || "").trim() ? 1 : 0 } if (b.a != null) o.a = b.a; if (b.b != null) o.b = b.b; return o }) }
        // en tornar-la a seguir, els blocs que venien de la cançó (i que no s'han mogut de lloc) tornen al seu tram
        if (t.checked) { const cD = T.cancoDe(P), ts = new Map(T.trams(cD).map(x => [x.src, x])), ja = new Set((pr.blocs || []).filter(b => b.src).map(b => b.src));
          (pr.blocs || []).forEach(b => { const tr = b.de && ts.get(b.de); if (tr && !ja.has(b.de) && T.num(b.a) === tr.t) { b.src = b.de; ja.add(b.de); if (b.deT) b.titol = ""; delete b.a; delete b.b } delete b.de; delete b.deT }) }
        pr.canco = t.checked ? 1 : 0; desa(); pintaEd(); return }
      if (t.dataset.es && t.tagName === "SELECT") { estilDe(t); return setTimeout(pintaEd) }
      if (t.dataset.es && t.type === "checkbox") return estilDe(t);
      if (t.dataset.es && t.dataset.hex) return setTimeout(pintaEd);
      if (t.dataset.up) return pujada(t);
    });
    el.addEventListener("click", async e => {
      if (!dins(e)) return; const b = e.target.closest("[data-tr]"); if (!b || b.tagName === "INPUT") return; const k = b.dataset.tr;
      if (k === "pv") { pvMode = b.dataset.m; el.querySelectorAll('[data-tr="pv"]').forEach(x => x.classList.toggle("on", x === b)); return ajustaPv() }
      if (k === "veure") return veureMobil();
      if (k === "pdf") return pdf();
      if (k === "paleta") return paleta();
      if (k === "menu") { document.body.classList.toggle("trtmenu"); return setTimeout(ajustaPv, 30) }
      if (k === "obre") { const c = b.closest("[data-bl]").dataset.bl; obertsB.has(c) ? obertsB.delete(c) : obertsB.add(c); return pintaEd() }
      if (k === "copia") { try { await navigator.clipboard.writeText(url(D)); H.toast("Enllaç copiat") } catch (er) { await H.pregunta("Copia l'enllaç", url(D)) } return }
      if (k === "pub") { D.actiu = true; desa(); try { await navigator.clipboard.writeText(url(D)); H.toast("Publicat. Enllaç copiat") } catch (er) { H.toast("Publicat") } el.querySelectorAll(".trtobre").forEach(a => a.hidden = false); return pintaEd() }
      if (k === "despub") { if (!await H.confirma("Deixar de compartir el treatment? L'enllaç deixarà de funcionar (el pots tornar a publicar quan vulguis, amb el mateix enllaç).", { ok: "Deixar de compartir", perill: 1 })) return; D.actiu = false; desa(); el.querySelectorAll(".trtobre").forEach(a => a.hidden = true); return pintaEd() }
      if (k === "lang") { const L = b.dataset.l, l0 = T.lbl(D.lang || "es"), l1 = T.lbl(L); (D.fitxa || []).forEach(f => { const c = ["art", "marca", "fmt", "dir"].find(x => f.k === l0[x]); if (c) f.k = l1[c]; [["vc"], ["spot"]].forEach(([x]) => { if (String(f.v || "").startsWith(l0[x])) f.v = l1[x] + f.v.slice(l0[x].length) }) }); D.lang = L; desa(); return pintaEd() }
      if (k === "resum") return HUB.obreProjecte(P.id, "resum");
      if (k === "noufx") { (D.fitxa = D.fitxa || []).push({ id: nid(), k: "", v: "" }); desa(); pintaEd(); const r = el.querySelectorAll(".trtfxr"); r.length && r[r.length - 1].querySelector("input").focus(); return }
      if (k === "treufx") { D.fitxa = D.fitxa.filter(x => x.id !== b.closest("[data-fx]").dataset.fx); desa(); return pintaEd() }
      if (k === "treulogo") { D.logo = null; desa(); return pintaEd() }
      if (k === "treuaudio") { if (!await H.confirma("Treure l'àudio del treatment?", { ok: "Treure", perill: 1 })) return; D.audio = null; desa(); return pintaEd() }
      if (k === "noupr") { D.props.push({ id: nid(), nom: "", frase: "", media: [], canco: T.cancoDe(P) ? 1 : 0, blocs: [] }); desa(); pintaEd(); const c = el.querySelectorAll(".trtpr"); c.length && c[c.length - 1].scrollIntoView({ behavior: "smooth", block: "start" }); return }
      const pr = prDe(b);
      if (k === "treupr" && pr) { if (!await H.confirma(`Eliminar la proposta ${T.lletra(D.props.indexOf(pr))}${pr.nom ? " («" + pr.nom + "»)" : ""} i el seu desenvolupament?`, { ok: "Eliminar", perill: 1 })) return; D.props = D.props.filter(x => x !== pr); desa(); return pintaEd() }
      if ((k === "prup" || k === "prdn") && pr) { const i = D.props.indexOf(pr), j = k === "prup" ? i - 1 : i + 1; if (j < 0 || j >= D.props.length) return; [D.props[i], D.props[j]] = [D.props[j], D.props[i]]; desa(); return pintaEd() }
      if (k === "noubl" && pr) { const nb = { id: nid(), titol: "", text: "", refs: [] }; (pr.blocs = pr.blocs || []).push(nb); obertsB.add(nb.id); desa(); pintaEd(); const x = el.querySelector(`[data-bl="${nb.id}"] input`); x && x.focus(); return }
      const bk = b.closest("[data-bl]") && b.closest("[data-bl]").dataset.bl;
      if (k === "treubl" && pr) { const bo = blocObj(pr, bk); if (bo && T.teAlgo(bo) && !await H.confirma("Eliminar aquest bloc?", { ok: "Eliminar", perill: 1 })) return; pr.blocs = pr.blocs.filter(x => x !== bo); desa(); return pintaEd() }
      if (k === "buida" && pr) { if (!await H.confirma("Buidar el bloc? Se'n treuen el títol, el text i les referències (el tram de la cançó es queda).", { ok: "Buidar", perill: 1 })) return; const bo = blocObj(pr, bk); pr.blocs = pr.blocs.filter(x => x !== bo); desa(); return pintaEd() }
      if ((k === "blup" || k === "bldn") && pr) { const bo = blocObj(pr, bk), l = pr.blocs, i = l.indexOf(bo); if (i < 0) return; // es mou per sobre del bloc lliure sense temps veí
        const lliures = l.map((x, j) => [x, j]).filter(([x]) => !x.src && !(audio() && T.num(x.a) != null)), p = lliures.findIndex(([x]) => x === bo), q = k === "blup" ? p - 1 : p + 1; if (q < 0 || q >= lliures.length) return;
        const j = lliures[q][1]; [l[i], l[j]] = [l[j], l[i]]; desa(); return pintaEd() }
      if (k === "afegeix") return afegeix(b.closest("[data-mw]").dataset.mw);
      if (k === "mi") return mediaFitxa(b.closest("[data-mw]").dataset.mw, b.dataset.mi);
      if (k === "preset" || k === "plant") { const x = (k === "preset" ? T.PRESETS : AJ.l).find(y => y.id === b.dataset.p); if (x) { D.estil = { ...T.estil(x.estil) }; desa(); pintaEd() } return }
      if (k === "treuplant") { const x = AJ.l.find(y => y.id === b.dataset.p); if (!x || !await H.confirma(`Esborrar la plantilla «${x.nom}»? Els treatments que ja la fan servir no canvien.`, { ok: "Esborrar", perill: 1 })) return; AJ.l = AJ.l.filter(y => y !== x); H.put(AJ, 1); return pintaEd() }
      if (k === "desaplant") { const n = await H.pregunta("Nom de la plantilla", ""); if (!n || !n.trim()) return; AJ.l.push({ id: nid(), nom: n.trim().slice(0, 40), estil: { ...T.estil(D.estil) } }); await H.put(AJ, 1); H.toast("Plantilla desada"); return pintaEd() }
      if (k === "perdef") { AJ.def = { ...T.estil(D.estil) }; await H.put(AJ, 1); return H.toast("Els treatments nous començaran amb aquest estil") }
      if (k === "treufont") { const f = AJ.fonts.find(y => y.id === b.dataset.p); if (!f) return; const ja = (await H.col("trt")).filter(t => JSON.stringify(t.estil || {}).includes('"u:' + f.id + '"')); if (!await H.confirma(`Esborrar la tipografia «${f.nom}»?${ja.length ? ` La fan servir ${ja.length === 1 ? "1 treatment" : ja.length + " treatments"}: tornaran a Helvetica.` : ""}`, { ok: "Esborrar", perill: 1 })) return; AJ.fonts = AJ.fonts.filter(y => y !== f); await H.put(AJ, 1); H.api("DELETE", "archivo/" + f.arxiu).catch(() => { }); return pintaEd() }
    });
    // fulls (afegir referències): es connecten al full obert
    document.getElementById("hsh").addEventListener("click", async e => {
      const box = document.getElementById("hshc"), w = box.dataset.mw; if (!w || EL !== el || !D) return;
      const b = e.target.closest('[data-tr="enllac"],[data-tr="deref"]'); if (!b) return;
      delete box.dataset.mw; H.cerrar();
      if (b.dataset.tr === "deref") return deReferencies(w);
      const u = await H.pregunta("Enllaç de YouTube o Vimeo", ""); if (!u || !u.trim()) return;
      H.toast("Afegint…"); afegirA(w, [await deEnllac(u)]);
    });
    document.getElementById("hsh").addEventListener("change", async e => {
      const box = document.getElementById("hshc"), w = box.dataset.mw, t = e.target; if (!w || EL !== el || !D || t.dataset.up !== "media" || !t.files.length) return;
      const fs = [...t.files]; delete box.dataset.mw; H.cerrar(); H.toast(fs.length > 1 ? `Pujant ${fs.length} arxius…` : "Pujant…");
      const its = []; for (const f of fs) its.push(await pujaMedia(f, w === "portada"));
      afegirA(w, its); if (its.some(Boolean)) H.toast("Fet");
    });
  }
  // capçalera d'un bloc obert: el títol es posa al dia mentre s'escriu (sense tornar a pintar)
  function capBloc(t) { const c = t.closest(".trtb"), s = c && c.querySelector(".trtbtt"); if (!s || t.dataset.bf !== "titol") return; const v = t.value.trim() || t.dataset.def; s.innerHTML = v ? E(v) : `<span class="em">Sense títol</span>` }
  function estilDe(t) {
    const k = t.dataset.es, e = D.estil = { ...T.estil(D.estil) };
    if (t.type === "checkbox") e[k] = t.checked ? 1 : 0;
    else if (k === "mida") { e.mida = +t.value / 100; const s = EL.querySelector("[data-mida]"); if (s) s.textContent = t.value + " %" }
    else if (t.type === "color") { e[k] = t.value; const x = t.parentNode.querySelector("[data-hex]"); if (x) x.value = t.value }
    else if (t.dataset.hex) { const v = t.value.trim().replace(/^([0-9a-f]{6})$/i, "#$1"); if (!/^#[0-9a-f]{6}$/i.test(v)) return; e[k] = v.toLowerCase(); const c = t.parentNode.querySelector('input[type="color"]'); if (c) c.value = e[k] }
    else if (k === "wT" || k === "wS") e[k] = +t.value;
    else { e[k] = t.value; if (k === "fT") e.wT = T.pesDe(e.fT, e.wT); if (k === "fS") e.wS = T.pesDe(e.fS, e.wS) }
    D.estil = T.estil(e); desa();
    EL.querySelectorAll(".trtpi").forEach(x => x.classList.remove("on"));
  }
  async function pujada(t) {
    const f = t.files[0], k = t.dataset.up; t.value = ""; if (!f) return;
    if (f.size > MAXB) return H.toast(f.name + " passa de 95 MB");
    const l = t.closest("label"); l && l.classList.add("ocupat");
    try {
      if (k === "logo") { let r = null; if (!/png|svg|gif|webp/i.test(f.type)) try { r = await MED.redueix(f, 1200) } catch (e) { } const a = await puja(r ? r.blob : f, r ? f.name.replace(/\.\w+$/, "") + ".jpg" : f.name); D.logo = { id: a.id, tipo: a.tipo }; desa() }
      if (k === "audio") { H.toast("Pujant " + f.name + "…"); const [o, a] = await Promise.all([ones(await f.arrayBuffer()), puja(f, f.name)]); D.audio = { id: a.id, nom: f.name, tipo: a.tipo, size: a.size, dur: o.dur, ones: o.ones }; desa(); H.toast("Fet") }
      if (k === "font") { const nom = f.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 40) || "Tipografia", a = await puja(f, f.name), id = nid(); AJ.fonts.push({ id, nom, arxiu: a.id }); await H.put(AJ, 1); D.estil = { ...T.estil(D.estil), fT: "u:" + id }; desa(); H.toast("Tipografia pujada: ja és al títol de portada") }
    } catch (e) { H.toast(e && e.offline ? "Sense connexió: per pujar cal internet" : "No s'ha pogut pujar " + f.name) }
    l && l.classList.remove("ocupat"); pintaEd();
  }

  // ---------- pantalla completa: dins del Treatment (escriptori), el menú lateral s'amaga; «Menú» el torna a mostrar ----------
  const focus = on => document.body.classList.toggle("trtfocus", !!on);
  addEventListener("hub-sec", e => { if (!(e.detail === "projecte" && window.HUB && HUB.mode() === "trt")) { focus(false); document.body.classList.remove("trtmenu") } });

  // ---------- estils de la pestanya ----------
  const st = document.createElement("style");
  st.textContent = `
@media(min-width:901px){body.trtfocus:not(.trtmenu) .app{grid-template-columns:minmax(0,1fr)}body.trtfocus:not(.trtmenu) .side{display:none}body.trtfocus:not(.trtmenu) .main,body.trtfocus:not(.trtmenu) .hdr{grid-column:1/-1}}
body.trtfocus .fab{display:none}.trtmn{display:none}@media(min-width:1101px){.trtmn{display:inline-flex}}
.trted input[type=checkbox],.trtrng{accent-color:var(--tint,#0a84ff)}.trted input[type=checkbox]{width:20px;height:20px}
#trtw{display:grid;grid-template-columns:minmax(340px,440px) minmax(0,1fr);gap:22px;align-items:start}
.trted{min-width:0;display:flex;flex-direction:column;gap:14px}.trted .card{margin:0}
.trtfr.mob{aspect-ratio:auto;height:min(calc(100vh - 200px),780px);background:var(--soft);box-shadow:none}
.trtpv{position:sticky;top:76px;display:flex;flex-direction:column;gap:10px;min-width:0}
.trtpvb{display:flex;align-items:center;gap:8px;flex-wrap:nowrap}.trtpvb .seg{flex-wrap:nowrap}.trtpvb .b2{text-decoration:none;color:var(--ink)}
.trtfr{position:relative;aspect-ratio:16/10;max-height:calc(100vh - 150px);border-radius:14px;overflow:hidden;background:#0d0d0d;box-shadow:var(--sh)}
.trtfr iframe{position:absolute;border:0;transform-origin:0 0;background:#000}.trtfr iframe.mob{border-radius:34px;box-shadow:0 0 0 10px #1c1c1e,0 20px 50px rgba(0,0,0,.35)}
.trtveure{display:none}.trtpvn{margin:0;font-size:12px;text-align:center}
.trtrs{margin-top:14px;padding-top:12px;border-top:1px solid var(--bd)}.trtrs>b{display:block;font-size:14px;margin-bottom:6px}.trtrv{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 8px;font-size:14px}.trtrv small,.trtrc small{color:var(--mut)}
.trtll.sm{width:22px;height:22px;font-size:11px}.trtrc{padding:8px 10px;border-radius:10px;background:var(--soft);margin-bottom:6px}.trtrc p{margin:3px 0 0;font-size:14px;white-space:pre-line}.trtrc.nou,.trtrv.nou{box-shadow:inset 3px 0 0 var(--tint,#0a84ff)}.trtrv.nou{padding-left:8px}
.trtok{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14px}.trtcomp .row input{margin:0}
.trtg2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.trtg2>div{min-width:0}
.trtup{display:inline-flex;align-items:center;cursor:pointer;margin:4px 0}.trtup.ocupat{opacity:.5;pointer-events:none}
.trtx{border:0;background:none;color:var(--mut);font-size:19px;line-height:1;cursor:pointer;width:30px;height:30px;flex:none;border-radius:50%}.trtx:hover{color:var(--ink);background:var(--hov)}
.trtic{border:0;background:var(--soft);color:var(--ink);width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:14px;flex:none}.trtic:disabled{opacity:.3;cursor:default}
.trtlogo{display:flex;align-items:center;gap:8px}.trtlogo img{max-height:56px;max-width:200px;object-fit:contain;background:repeating-conic-gradient(var(--soft) 0 25%,var(--card) 0 50%) 0 0/14px 14px;border-radius:6px;padding:6px}
.trtfx{display:flex;flex-direction:column;gap:6px}.trtfxr{display:grid;grid-template-columns:120px 1fr 30px;gap:6px;align-items:center}.trtfxr input{margin:0}
.trtso{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0}.trtso b{font-weight:600}.trtso .em{margin:0}
.trtnp{align-self:flex-start}
.trtpr h3{gap:10px}.trtll{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--ink);color:var(--card);font-size:13px;font-weight:700}
.trtdes{margin-top:18px;padding-top:14px;border-top:1px solid var(--bd)}.trtdh{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.trtdh b{font-size:15px;font-weight:600;flex:1}.trtsg{margin:0;font-size:13px;color:var(--ink2)}
.trtav{margin:6px 0 8px;font-size:13px}
.trtb{border-radius:12px;background:var(--soft);margin-bottom:6px;overflow:hidden}.trtb.on{background:var(--card);box-shadow:0 0 0 1px var(--bd)}
.trtbh{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;padding:10px 12px;cursor:pointer;text-align:left;font-size:14px;min-height:44px}
.trtbn{font-weight:700;font-size:12px;min-width:22px;color:var(--ink)}.trtbt{font-variant-numeric:tabular-nums;font-size:12px;color:var(--mut);white-space:nowrap}
.trtbf{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;letter-spacing:.04em;color:var(--ink2);white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis}.trtbf i{width:7px;height:7px;border-radius:50%;background:var(--fc);flex:none}
.trtbtt{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.trtbtt .em{margin:0;font-size:13px}
.trtbr{font-size:11px;color:var(--mut);white-space:nowrap}.trtbo{font-size:11px;color:var(--red,#ff3b30);white-space:nowrap}
.trtch{font-style:normal;color:var(--mut);transition:transform .2s;font-size:16px}.trtb.on .trtch{transform:rotate(90deg)}
.trtbc{padding:0 12px 12px}.trtbc label:first-child{margin-top:0}.trtbs{font-size:12px;margin:8px 0 0}.trtba{margin-top:8px}.trtba .del{margin:0}
.trtmg{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:6px;margin:4px 0}
.trtmt{position:relative;aspect-ratio:16/9;border:0;padding:0;border-radius:8px;overflow:hidden;background:var(--soft);cursor:pointer;display:flex;align-items:center;justify-content:center}
.trtmt img,.trtmt video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}.trtmt span{font-size:11px;color:var(--mut);padding:4px;overflow:hidden;text-overflow:ellipsis;max-height:100%}
.trtmt.on{box-shadow:0 0 0 3px var(--tint,#0a84ff)}.trtmt .trtmk{position:absolute;left:4px;bottom:4px;font-style:normal;font-size:9px;font-weight:600;background:rgba(0,0,0,.62);color:#fff;border-radius:4px;padding:2px 5px}
.trtadd{font-size:22px;color:var(--mut);border:1.5px dashed var(--bd);background:none}.trtadd:hover{color:var(--ink);border-color:var(--mut)}
.trted .trtmg+label{margin-top:12px}
.trtadds{display:flex;flex-direction:column;gap:8px;margin:6px 0}.trtadds>*{justify-content:center;text-align:center}
.trtrg{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:10px 0}
.trtpre{display:flex;flex-wrap:wrap;gap:8px}.trtpw{position:relative;display:inline-flex}.trtpw .trtx{position:absolute;top:-8px;right:-8px;background:var(--card);box-shadow:var(--sh);width:22px;height:22px;font-size:14px}
.trtpi{display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;cursor:pointer;padding:0;font-size:12px;color:var(--ink2)}.trtpi b{font-weight:500}
.trtsw{position:relative;width:64px;height:44px;border-radius:9px;display:grid;place-items:center;font-size:19px;box-shadow:0 0 0 1px var(--bd);transition:box-shadow .15s}.trtsw i{position:absolute;right:6px;bottom:6px;width:8px;height:8px;border-radius:50%}
.trtpi.on .trtsw{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--ink)}
.trtcols{display:grid;grid-template-columns:1fr 1fr;gap:8px}.trtcol{display:grid;grid-template-columns:34px 1fr;grid-template-rows:auto auto;gap:0 8px;align-items:center}
.trtcol input[type=color]{grid-row:1/3;width:34px;height:34px;padding:0;border:0;border-radius:50%;overflow:hidden;cursor:pointer;background:none;margin:0}.trtcol input[type=color]::-webkit-color-swatch-wrapper{padding:0}.trtcol input[type=color]::-webkit-color-swatch{border:1px solid var(--bd);border-radius:50%}
.trtcol span{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.trtcol input[data-hex]{margin:0;padding:3px 6px;font-size:13px;font-family:ui-monospace,Menlo,monospace;border-radius:6px}
.trtft{display:grid;grid-template-columns:110px 1fr 110px;gap:6px;align-items:center}.trtft>span{font-size:13px;color:var(--ink2)}.trtft select{margin:2px 0}.trtft select:only-of-type{grid-column:2/4}
.trtfl{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.trtfl .chip{display:inline-flex;align-items:center;gap:2px;background:var(--soft);border-radius:999px;padding:2px 2px 2px 10px;font-size:13px}
.trtrng{padding:0;accent-color:var(--ink)}
.trtfull{position:fixed;inset:0;z-index:60;background:#000;display:flex;flex-direction:column}.trtfull iframe{flex:1;width:100%;border:0}
.trtfullb{display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;background:#111;color:#fff;font-size:14px}.trtfullb span{flex:1;text-align:center;color:#aaa}.trtfullb .b2{background:#2a2a2a;border-color:#2a2a2a;color:#fff;text-decoration:none}
@media(max-width:1100px){#trtw{grid-template-columns:1fr}.trtpv{display:none}.trtveure{display:block;width:100%;margin:0 0 14px;padding:12px}}
@media(max-width:480px){.trtbf span{display:none}.trtbh{flex-wrap:wrap;row-gap:2px}.trtbtt{order:5;flex-basis:calc(100% - 30px);white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.trtch{order:6}.trtfxr{grid-template-columns:96px 1fr 30px}.trtft{grid-template-columns:1fr 1fr}.trtft>span{grid-column:1/-1;margin-top:6px}.trtft select:only-of-type{grid-column:1/-1}.trtcols{grid-template-columns:1fr}}
`;
  document.head.appendChild(st);
  return { es, pinta, connecta, idDe, pendents };
})();
