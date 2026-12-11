// Treatments: dibuixa la pàgina (window.TRTV). La fan servir la pàgina pública /t/<token> (functions/t/[token].js) i la vista prèvia
// del hub (trt.js, dins un iframe). Rep les dades ja preparades per TRTD.build (trtd.js).
// - La cançó sona amb un reproductor fix a baix: fer scroll no la toca. Els blocs del desenvolupament s'il·luminen segons on és la cançó;
//   tocar el temps d'un bloc la fa sonar des d'aquí.
// - Els vídeos pujats es carreguen quan apareixen (IntersectionObserver), sempre en silenci i en bucle (també dins del tram ini–fi).
//   A l'iPhone, si el mòbil no els deixa arrencar sols (mode de baix consum), arrenquen al primer toc.
// - YouTube i Vimeo: miniatura; en tocar-la, el vídeo s'obre allà mateix des del segon triat (i la cançó es posa en pausa).
// - render() es pot tornar a cridar (vista prèvia): l'àudio continua i els vídeos que ja hi eren no es tornen a carregar.
window.TRTV = (() => {
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mm = s => { s = Math.max(0, Math.floor(+s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
  const T = window.TRTD;
  const ICP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>', ICS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  const CSS = `
.trt{--linia:color-mix(in srgb,var(--text) 14%,var(--fons));--panel:color-mix(in srgb,var(--text) 6%,var(--fons));background:var(--fons);color:var(--text);font-family:var(--fX);-webkit-font-smoothing:antialiased;min-height:100vh;padding-bottom:calc(52px + env(safe-area-inset-bottom,0px))}
.trt.sense-audio{padding-bottom:0}
.trt *{box-sizing:border-box}.trt a{color:inherit}
.trt .te{font-family:var(--fE);font-size:11px;font-weight:700;letter-spacing:.16em;color:var(--sec);margin:0 0 22px;text-transform:var(--majE)}
.trt .tw{max-width:1240px;margin:0 auto;padding:0 clamp(18px,4vw,48px)}
.tc{position:relative;height:100vh;height:100svh;min-height:520px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;background:var(--panel)}
.tc .tcb{position:absolute;inset:0}.tc .tcb video,.tc .tcb img{width:100%;height:100%;object-fit:cover;display:block}
.tc .tcb iframe{position:absolute;top:50%;left:50%;width:177.78vh;height:56.25vw;min-width:100%;min-height:100%;transform:translate(-50%,-50%);border:0;pointer-events:none}
.tc::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,color-mix(in srgb,var(--fons) 94%,transparent) 0%,color-mix(in srgb,var(--fons) 70%,transparent) 22%,color-mix(in srgb,var(--fons) 22%,transparent) 46%,transparent 66%);pointer-events:none}
.tc.buida::after{display:none}
.tc .tci{position:relative;z-index:1;width:100%;padding-bottom:clamp(34px,6vh,64px)}.trt:not(.sense-audio) .tc .tci{padding-bottom:calc(clamp(34px,6vh,64px) + 44px + env(safe-area-inset-bottom,0px))}
.tc .tcl{display:flex;align-items:flex-end;gap:clamp(14px,2.4vw,30px)}
.tc .tlg{flex:none;height:calc(clamp(56px,10.5vw,150px) * var(--mida) * .42);max-width:28%;object-fit:contain;object-position:left bottom;margin-bottom:.12em}
.tc h1{text-wrap:balance;font-family:var(--fT);font-weight:var(--wT);font-size:calc(clamp(56px,10.5vw,150px) * var(--mida));line-height:.86;letter-spacing:-.025em;margin:0;text-transform:var(--majT);overflow-wrap:anywhere;min-width:0}
.tc dl{display:flex;flex-wrap:wrap;gap:6px 34px;margin:clamp(18px,3vh,30px) 0 0;font-size:13px}.tc dl div{display:flex;gap:10px}.tc dt{color:color-mix(in srgb,var(--text) 62%,var(--fons))}.tc dd{margin:0}
.trt .tin{font-size:clamp(19px,2.1vw,26px);line-height:1.38;max-width:860px;margin:0;padding:clamp(56px,9vw,110px) 0 0;white-space:pre-line}
.trt section{padding:clamp(60px,10vw,120px) 0 0}
.tps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:clamp(40px,5vw,64px) clamp(24px,4vw,56px)}
.tpa .tll{font-family:var(--fE);font-size:12px;font-weight:700;letter-spacing:.16em;color:var(--acc)}
.tpa h3,.tdh h3{font-family:var(--fS);font-weight:var(--wS);font-size:clamp(28px,3.4vw,44px);line-height:1.02;letter-spacing:-.02em;margin:10px 0 12px;text-transform:var(--majS)}
.tpa p,.tdh p{color:var(--sec);font-size:16px;line-height:1.5;margin:0 0 22px;max-width:620px;white-space:pre-line}
.tdh{margin-bottom:clamp(30px,5vw,56px)}.tdh h3{margin-top:0}
.tb{display:grid;grid-template-columns:minmax(240px,34%) 1fr;gap:clamp(22px,4vw,56px);padding:clamp(28px,4vw,44px) 0;border-top:1px solid var(--linia)}
.tb .tbt{position:sticky;top:56px;align-self:start;transition:opacity .45s}
.trt.sona .tb:not(.on) .tbt{opacity:.6}
.tb .tbh{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.tb .tn{font-family:var(--fE);font-size:12px;font-weight:700;letter-spacing:.12em;color:var(--sec);transition:color .3s}
.tb.on .tn{color:var(--acc)}
.tb .ttc{font:600 12px/1 var(--fE);font-variant-numeric:tabular-nums;letter-spacing:.04em;color:var(--text);background:var(--panel);border:1px solid var(--linia);border-radius:999px;padding:6px 10px 6px 8px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:background .2s,border-color .2s,color .2s}
.tb .ttc svg{width:11px;height:11px;fill:currentColor}
.tb .ttc:hover{border-color:var(--sec)}.tb.on .ttc{background:var(--acc);border-color:var(--acc);color:var(--fons)}
.tb .tfr{display:inline-flex;align-items:center;gap:6px;font:700 11px/1 var(--fE);letter-spacing:.12em;color:var(--sec);text-transform:var(--majE)}.tb .tfr i{width:7px;height:7px;border-radius:50%;background:var(--fc,var(--sec))}
.tb h4{font-family:var(--fS);font-weight:var(--wS);font-size:clamp(22px,2.2vw,28px);line-height:1.08;letter-spacing:-.015em;margin:0 0 10px;text-transform:var(--majS)}
.tb p{font-size:16px;line-height:1.55;margin:0;white-space:pre-line;color:color-mix(in srgb,var(--text) 86%,var(--fons))}
.tb .tbar{display:block;height:2px;margin-top:18px;background:var(--linia);border-radius:2px;overflow:hidden;opacity:0;transition:opacity .3s}.tb.on .tbar{opacity:1}.tb .tbar b{display:block;height:100%;width:calc(var(--bp,0) * 100%);background:var(--acc)}
.tb.sense .tbt{grid-column:1/-1;position:static}.tb.sense .tbar{max-width:min(420px,100%)}
.tg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(10px,1.6vw,18px) clamp(10px,1.6vw,18px)}
.tg.u{grid-template-columns:1fr}.tpa .tg.u{grid-template-columns:repeat(2,minmax(0,1fr))}
.tm{margin:0;min-width:0}.tmb{position:relative;aspect-ratio:16/9;overflow:hidden;background:var(--panel);border-radius:2px}
.tmb video,.tmb img{width:100%;height:100%;object-fit:cover;display:block}.tmb iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.tmb .tpv{position:absolute;inset:0;margin:auto;width:52px;height:52px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center;color:#fff;transition:transform .2s;border:0;cursor:pointer}.tmb .tpv svg{width:18px;height:18px;fill:#fff;margin-left:3px}
.tmb.yt{cursor:pointer}.tmb.yt:hover .tpv{transform:scale(1.08)}
.tm figcaption{font:500 12px/1.35 var(--fE);color:var(--sec);margin-top:8px;letter-spacing:.01em}
.tf{padding-bottom:clamp(40px,8vw,90px)}.tf h3{font-family:var(--fS);font-weight:var(--wS);font-size:clamp(26px,3vw,38px);margin:0 0 12px;letter-spacing:-.02em;text-transform:var(--majS)}.tf p{color:var(--sec);font-size:16px;line-height:1.5;margin:0 0 22px;max-width:620px;white-space:pre-line}
.tfe{position:relative;aspect-ratio:16/9;max-width:860px;background:var(--panel);margin:0 0 22px}.tfe iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.tf a.tbo{display:inline-flex;align-items:center;gap:8px;font:600 14px/1 var(--fE);letter-spacing:.04em;border:1px solid var(--text);border-radius:999px;padding:13px 20px;text-decoration:none;transition:background .2s,color .2s}.tf a.tbo:hover{background:var(--text);color:var(--fons)}
.tft{padding:clamp(40px,8vw,80px) 0 30px;font:700 11px/1 var(--fE);letter-spacing:.3em;color:var(--sec);text-transform:uppercase}
.tpy{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:6px clamp(12px,3vw,28px) calc(6px + env(safe-area-inset-bottom,0px));background:color-mix(in srgb,var(--fons) 95%,transparent);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border-top:1px solid var(--linia);display:flex;align-items:center;gap:14px}
.tpy .tpp{flex:none;width:30px;height:30px;border-radius:50%;border:0;background:var(--text);color:var(--fons);display:grid;place-items:center;cursor:pointer;transition:transform .18s}.tpy .tpp:active{transform:scale(.94)}.tpy .tpp svg{width:12px;height:12px;fill:currentColor}
.tpy .tpn{flex:none;width:150px;min-width:0;font:600 12px/1.2 var(--fE)}.tpy .tpn b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}.tpy .tpn small{display:block;color:var(--sec);font-size:10px;font-weight:500;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tpy .twv{position:relative;flex:1;min-width:0;height:20px;cursor:pointer;touch-action:none;--p:0}
.tpy .twb{position:absolute;left:0;right:0;top:0;height:15px;display:flex;align-items:center;justify-content:space-between;pointer-events:none}.tpy .twb i{flex:none;width:2px;border-radius:2px;background:color-mix(in srgb,var(--text) 26%,var(--fons))}
.tpy .twf{clip-path:inset(0 calc(100% - var(--p) * 100%) 0 0)}.tpy .twf i{background:var(--text)}
.tpy .twr{position:absolute;left:0;right:0;bottom:0;height:2px;pointer-events:none}.tpy .twr span{position:absolute;top:0;bottom:0;border-radius:2px;background:var(--fc);opacity:.85}
.tpy .twh{position:absolute;top:-2px;height:19px;left:calc(var(--p) * 100%);width:2px;margin-left:-1px;background:var(--acc);border-radius:2px;pointer-events:none}
.tpy .tpt{flex:none;font:500 11px/1 var(--fE);font-variant-numeric:tabular-nums;color:var(--sec);min-width:78px;text-align:right}.tpy .tpt span{color:var(--text)}
.tvt{margin-top:18px;display:inline-flex;align-items:center;gap:9px;font:600 13px/1 var(--fE);letter-spacing:.03em;color:var(--text);background:none;border:1px solid var(--linia);border-radius:999px;padding:11px 16px 11px 13px;cursor:pointer;transition:background .2s,color .2s,border-color .2s}.tvt i{width:12px;height:12px;border-radius:50%;border:1.5px solid currentColor}.tvt:hover{border-color:var(--text)}.tvt.on{background:var(--acc);border-color:var(--acc);color:var(--fons)}.tvt.on i{background:currentColor}
.tcm{margin-top:14px;background:none;border:0;padding:4px 0;font:600 12px/1 var(--fE);letter-spacing:.06em;color:var(--sec);cursor:pointer;text-transform:var(--majE)}.tcm:hover{color:var(--text)}
.tfm{display:flex;flex-direction:column;gap:8px;margin-top:12px;max-width:620px}.tfm textarea,.tfm input{font:15px/1.4 var(--fX);color:var(--text);background:var(--panel);border:1px solid var(--linia);border-radius:10px;padding:11px 12px;width:100%;outline:0;resize:vertical}.tfm textarea:focus,.tfm input:focus{border-color:var(--sec)}
.tfr{display:flex;gap:8px}.tfr input{flex:1;min-width:0}.tfr button{flex:none;font:600 14px/1 var(--fE);border:0;border-radius:10px;padding:0 18px;background:var(--text);color:var(--fons);cursor:pointer}.tfm .tfok{font:500 12px/1.3 var(--fE);color:var(--sec);min-height:1em}
.tco{padding-bottom:20px}
.tpvp{pointer-events:none}
@media print{@page{size:A4 landscape;margin:0}.trt{padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;min-height:0}.tc{height:100vh;min-height:0;break-after:page}.tc .tci{padding-bottom:40px!important}.tb{break-inside:avoid}.tb .tbt{position:static}.trt section{break-before:page;padding-top:48px}.trt section.tf{break-before:auto}.tm{break-inside:avoid}.tft a{color:inherit}.trt .tin{break-after:page}.tps{break-inside:avoid}}
@media(max-width:760px){
 .tb{grid-template-columns:1fr;gap:18px}.tb .tbt{position:static}
 .tpy{gap:10px}.tpy .tpn{display:none}.tpy .tpt{min-width:0;font-size:11px}.tpy .twb i:nth-child(2n){display:none}
 .tc dl{gap:4px 22px;font-size:12px}.tc .tcl{flex-direction:column;align-items:flex-start;gap:14px}.tc .tlg{max-width:46%}
}
@media(prefers-reduced-motion:reduce){.tb .tbt,.tb .ttc,.tb .tn{transition:none}}
`;
  let O = {}, seccions = [], scT = 0, au = null, AUSRC = "", root = null, D = null, raf = 0, io = null, desbloquejat = false, arr = null, blocs = [], seguitInit = false;

  function estilCSS(es, fonts) {
    return `--fons:${es.fons};--text:${es.text};--sec:${es.sec};--acc:${es.acc};--fT:${T.famDe(es.fT)};--fS:${T.famDe(es.fS)};--fX:${T.famDe(es.fX)};--fE:${T.famDe(es.fE)};--wT:${es.wT};--wS:${es.wS};--majT:${es.majT ? "uppercase" : "none"};--majS:${es.majS ? "uppercase" : "none"};--majE:${es.majE ? "uppercase" : "none"};--mida:${es.mida}`;
  }
  // tipografies: Google Fonts i les pujades (@font-face)
  function fonts(d) {
    let l = document.getElementById("trt-gf"); if (!l) { l = document.createElement("link"); l.id = "trt-gf"; l.rel = "stylesheet"; document.head.appendChild(l) }
    if (d.google) { if (l.getAttribute("href") !== d.google) l.href = d.google } else l.removeAttribute("href");
    let s = document.getElementById("trt-ff"); if (!s) { s = document.createElement("style"); s.id = "trt-ff"; document.head.appendChild(s) }
    const css = (d.fonts || []).map(f => `@font-face{font-family:"${f.fam}";src:url("${f.src}");font-display:swap}`).join("");
    if (s.textContent !== css) s.textContent = css;
  }
  const clau = m => m ? [m.k, m.video || m.img || m.vid || "", m.ini ?? "", m.fi ?? ""].join("|") : "";
  function tile(m, peu) {
    if (!m) return "";
    const cap = peu !== false && m.peu ? `<figcaption>${E(m.peu)}</figcaption>` : "";
    // PDF: els vídeos queden com a imatge fixa (fotograma o miniatura)
    if (O.print) { const im = m.k === "img" ? m.img : m.img || m.thumb; if (!im) return ""; return `<figure class="tm"><div class="tmb"><img src="${E(im)}" alt="" onerror="this.remove()">${m.k !== "img" ? `<span class="tpv tpvp">${ICP}</span>` : ""}</div>${cap}</figure>` }
    if (m.k === "video") return `<figure class="tm"><div class="tmb" data-mk="${E(clau(m))}"><video muted loop playsinline webkit-playsinline preload="none" data-src="${E(m.video)}"${m.img ? ` poster="${E(m.img)}"` : ""}${m.ini != null ? ` data-ini="${m.ini}"` : ""}${m.fi != null ? ` data-fi="${m.fi}"` : ""}></video></div>${cap}</figure>`;
    if (m.k === "yt" || m.k === "vimeo") return `<figure class="tm"><div class="tmb yt" data-mk="${E(clau(m))}" data-k="${m.k}" data-vid="${E(m.vid)}"${m.h ? ` data-h="${E(m.h)}"` : ""}${m.ini != null ? ` data-ini="${m.ini}"` : ""}${m.fi != null ? ` data-fi="${m.fi}"` : ""}>${m.thumb ? `<img src="${E(m.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<button class="tpv" aria-label="${E((D && D.l && D.l.play) || "Play")}">${ICP}</button></div>${cap}</figure>`;
    return `<figure class="tm"><div class="tmb" data-mk="${E(clau(m))}"><img src="${E(m.img)}" alt="" loading="lazy"></div>${cap}</figure>`;
  }
  const grid = l => l && l.length ? `<div class="tg${l.length === 1 ? " u" : ""}">${l.map(m => tile(m)).join("")}</div>` : "";
  function portada(m) {
    if (!m) return "";
    if (O.print) { const im = m.k === "img" ? m.img : m.img || m.thumb; return im ? `<div class="tcb"><img src="${E(im)}" alt=""></div>` : "" }
    if (m.k === "video") return `<div class="tcb" data-mk="${E("p|" + clau(m))}"><video muted loop playsinline webkit-playsinline autoplay preload="auto" data-src="${E(m.video)}"${m.img ? ` poster="${E(m.img)}"` : ""}${m.ini != null ? ` data-ini="${m.ini}"` : ""}${m.fi != null ? ` data-fi="${m.fi}"` : ""}></video></div>`;
    if (m.k === "yt") return `<div class="tcb" data-mk="${E("p|" + clau(m))}"><iframe src="https://www.youtube-nocookie.com/embed/${E(m.vid)}?autoplay=1&mute=1&loop=1&playlist=${E(m.vid)}&controls=0&playsinline=1&rel=0&modestbranding=1${m.ini ? "&start=" + Math.floor(m.ini) : ""}${m.fi ? "&end=" + Math.ceil(m.fi) : ""}" allow="autoplay; encrypted-media" tabindex="-1" title=""></iframe></div>`;
    if (m.k === "vimeo") return `<div class="tcb" data-mk="${E("p|" + clau(m))}"><iframe src="https://player.vimeo.com/video/${E(m.vid)}?background=1&autoplay=1&muted=1&loop=1&dnt=1${m.h ? "&h=" + E(m.h) : ""}${m.ini ? "#t=" + Math.floor(m.ini) + "s" : ""}" allow="autoplay" tabindex="-1" title=""></iframe></div>`;
    return `<div class="tcb" data-mk="${E("p|" + clau(m))}"><img src="${E(m.img || m.thumb)}" alt=""></div>`;
  }
  function barres(ones) {
    const o = ones && ones.length ? ones : Array(120).fill(34), M = 150, r = [];
    for (let i = 0; i < M; i++) { const x = i * (o.length - 1) / (M - 1), a = Math.floor(x), f = x - a; r.push(o[a] * (1 - f) + (o[a + 1] ?? o[a]) * f) }
    return r.map((v, i) => `<i style="height:${Math.round(14 + .86 * ((r[i - 1] ?? v) * .25 + v * .5 + (r[i + 1] ?? v) * .25))}%"></i>`).join("");
  }
  const durA = () => (au && isFinite(au.duration) && au.duration) || (D && D.audio && D.audio.dur) || 0;

  function html(d) {
    const L = d.l, a = d.audio;
    let h = `<header class="tc${d.portada ? "" : " buida"}">${portada(d.portada)}<div class="tw tci"><div class="tcl">${d.logo ? `<img class="tlg" src="${E(d.logo)}" alt="">` : ""}<h1>${E(d.titol || "").replace(/ ·/g, "&nbsp;·")}</h1></div>${d.fitxa.length ? `<dl>${d.fitxa.map(f => `<div><dt>${E(f.k)}</dt><dd>${E(f.v)}</dd></div>`).join("")}</dl>` : ""}</div></header>`;
    h += `<div class="tw">`;
    if (d.intro) h += `<p class="tin">${E(d.intro)}</p>`;
    const ps = d.props.filter(p => p.nom || p.frase || p.media.length);
    if (ps.length) h += `<section><h2 class="te">${E(ps.length === 1 && d.props.length === 1 ? L.prop1 : L.props)}</h2><div class="tps">${ps.map(p => `<article class="tpa">${d.props.length > 1 ? `<span class="tll">${E(p.ll)}</span>` : ""}${p.nom ? `<h3>${E(p.nom)}</h3>` : ""}${p.frase ? `<p>${E(p.frase)}</p>` : ""}${grid(p.media)}${d.coment && !O.print && ps.length > 1 ? `<button class="tvt" data-vot="${E(p.ll)}"><i></i><span>${E(L.tria)}</span></button>` : ""}</article>`).join("")}</div></section>`;
    d.props.filter(p => p.blocs.length).forEach(p => {
      h += `<section data-pp="${E(p.ll)}"><div class="tdh"><h2 class="te">${E(L.des)}${d.props.length > 1 ? " · " + E(p.ll) : ""}</h2>${p.nom && d.props.length > 1 ? `<h3>${E(p.nom)}</h3>` : ""}</div>`;
      h += p.blocs.map(b => { const t = a && b.a != null; return `<article class="tb${b.refs.length ? "" : " sense"}"${t ? ` data-a="${b.a}" data-b="${b.b ?? ""}"` : ""}><div class="tbt"><div class="tbh"><span class="tn">${E(b.n)}</span>${t ? `<button class="ttc" data-seek="${b.a}" title="${E(L.des1)}">${ICP}${T.mm(b.a)}${b.b != null ? " – " + T.mm(b.b) : ""}</button>` : ""}${b.frag ? `<span class="tfr" style="--fc:${E(b.frag.color || "")}"><i></i>${E(b.frag.nom)}</span>` : ""}</div>${b.titol ? `<h4>${E(b.titol)}</h4>` : ""}${b.text ? `<p>${E(b.text)}</p>` : ""}${t && !O.print ? `<i class="tbar"><b></b></i>` : ""}${d.coment && !O.print ? `<button class="tcm" data-cm="${E(b.n)}">${E(L.com)}</button><div class="tcf" data-cf="${E(b.n)}" hidden></div>` : ""}</div>${grid(b.refs)}</article>` }).join("");
      h += `</section>`;
    });
    if (d.final) h += `<section class="tf"><h2 class="te">${E(L.refs)}</h2>${d.final.titol ? `<h3>${E(d.final.titol)}</h3>` : ""}${d.final.text ? `<p>${E(d.final.text)}</p>` : ""}${d.final.emb && !O.print ? `<div class="tfe"><iframe src="${E(d.final.emb)}" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen title=""></iframe></div>` : ""}${d.final.url ? `<a class="tbo" href="${E(d.final.url)}" target="_blank" rel="noopener">${E(L.obrir)} ↗</a>` : ""}</section>`;
    if (d.coment && !O.print) h += `<section class="tco"><h2 class="te">${E(L.coms)}</h2>${form("")}</section>`;
    h += `<div class="tft">pablo anarte${O.print && O.web ? ` · <a href="${E(O.web)}">${E(L.web)}: ${E(O.web.replace(/^https?:\/\//, ""))}</a>` : ""}</div></div>`;
    if (a && !O.print) {
      const D0 = a.dur || 0, fr = D0 ? (a.frags || []).map(f => `<span style="left:${(f.a / D0 * 100).toFixed(3)}%;width:${((Math.min(f.b, D0) - f.a) / D0 * 100).toFixed(3)}%;--fc:${E(f.color || "var(--sec)")}"></span>`).join("") : "";
      const bs = barres(a.ones);
      h += `<div class="tpy"><button class="tpp" data-tp="play" aria-label="${E(L.play)}">${ICP}</button><div class="tpn"><b>${E(d.titol || a.nom || "")}</b>${d.fitxa[0] && d.fitxa[0].v !== d.titol ? `<small>${E(d.fitxa[0].v)}</small>` : ""}</div><div class="twv" data-tp="wv"><div class="twb">${bs}</div><div class="twb twf">${bs}</div><div class="twr">${fr}</div><i class="twh"></i></div><div class="tpt"><span data-tp="t">0:00</span> / <span data-tp="d" style="color:inherit">${mm(D0)}</span></div></div>`;
    }
    return h;
  }

  const form = bloc => `<form class="tfm" data-bloc="${E(bloc)}"><textarea name="t" rows="3" placeholder="${E(D.l.txt)}" required></textarea><div class="tfr"><input name="n" placeholder="${E(D.l.nom)}" autocomplete="name"><button>${E(D.l.env)}</button></div><small class="tfok" aria-live="polite"></small></form>`;
  // envia una resposta (vot o comentari) a /api/public/trt/<token>/msg; a la vista prèvia del hub no s'envia res
  async function envia(o) {
    if (!O.tok) return O.prev ? "prev" : false;
    try { const r = await fetch("/api/public/trt/" + O.tok + "/msg" + (O.pw ? "?pw=" + encodeURIComponent(O.pw) : ""), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }); return r.ok } catch (e) { return false }
  }
  const lsG = k => { try { return localStorage.getItem(k) || "" } catch (e) { return "" } }, lsS = (k, v) => { try { localStorage.setItem(k, v) } catch (e) { } };
  function marcaVot() { const v = lsG("trt-vot-" + (O.tok || "")); root && root.querySelectorAll("[data-vot]").forEach(b => { const on = b.dataset.vot === v; b.classList.toggle("on", on); b.querySelector("span").textContent = on ? D.l.triada + " ✓" : D.l.tria }) }

  // ---------- vídeos ----------
  const tram = v => { const a = +v.dataset.ini, b = +v.dataset.fi; return { a: isFinite(a) ? a : 0, b: isFinite(b) && b > (isFinite(a) ? a : 0) ? b : 0 } };
  function engega(v) {
    if (!v.src && v.dataset.src) { v.src = v.dataset.src; v.preload = "auto"; const { a } = tram(v); if (a) v.addEventListener("loadedmetadata", () => { try { v.currentTime = a } catch (e) { } }, { once: true }) }
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    const r = v.play(); if (r && r.catch) r.catch(() => { });
  }
  function preparaVideos(el) {
    if (io) io.disconnect();
    const vs = [...el.querySelectorAll("video")];
    vs.forEach(v => {
      if (v._trt) return; v._trt = 1;
      v.addEventListener("timeupdate", () => { const { a, b } = tram(v); if (b && v.currentTime >= b) { try { v.currentTime = a } catch (e) { } } });
      // bucle des d'un segon sense final: en acabar torna a aquest segon (el bucle natiu tornaria a 0)
      if (tram(v).a && !tram(v).b) { v.loop = false; v.removeAttribute("loop"); v.addEventListener("ended", () => { try { v.currentTime = tram(v).a } catch (e) { } const r = v.play(); if (r && r.catch) r.catch(() => { }) }) }
      v.addEventListener("click", e => { e.stopPropagation(); if (v.paused) engega(v); else v.pause() });
    });
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) engega(v); else if (!v.paused) v.pause() }), { rootMargin: "200px 0px" });
      vs.forEach(v => io.observe(v));
    } else vs.forEach(engega);
  }
  // el primer toc arrenca els vídeos visibles (mòbils en mode de baix consum)
  function desbloqueja() { if (desbloquejat || !root) return; desbloquejat = true; root.querySelectorAll("video").forEach(v => { const r = v.getBoundingClientRect(); if (v.paused && r.bottom > -200 && r.top < innerHeight + 200) engega(v) }) }

  // ---------- àudio i blocs ----------
  function pinta() {
    if (!root || !D || !D.audio) return;
    const d = durA(), t = au ? au.currentTime : 0, p = d ? Math.min(1, t / d) : 0, sona = au && !au.paused;
    const wv = root.querySelector(".twv"); if (wv) wv.style.setProperty("--p", p.toFixed(5));
    const tt = root.querySelector('[data-tp="t"]'); if (tt) tt.textContent = mm(t);
    const dd = root.querySelector('[data-tp="d"]'); if (dd && d) dd.textContent = mm(d);
    const pl = root.querySelector('[data-tp="play"]'); if (pl && pl._s !== sona) { pl._s = sona; pl.innerHTML = sona ? ICS : ICP; pl.setAttribute("aria-label", sona ? D.l.pausa : D.l.play) }
    const actiu = sona || t > .05; root.querySelector(".trt").classList.toggle("sona", !!actiu);
    // si hi ha més d'una proposta amb temps, només s'il·lumina la que es té a la vista (la que creua el mig de la pantalla, o la més propera)
    let vis = null; if (actiu && seccions.length > 1) { const mig = innerHeight / 2; let mi = 1e9; seccions.forEach(s => { const r = s.getBoundingClientRect(), dd = r.top <= mig && r.bottom >= mig ? 0 : Math.min(Math.abs(r.top - mig), Math.abs(r.bottom - mig)); if (dd < mi) { mi = dd; vis = s.dataset.pp } }) }
    blocs.forEach(x => { const fi = x.b || d || x.a + 1, on = actiu && (!vis || x.pp === vis) && t >= x.a && t < fi; if (x.on !== on) { x.on = on; x.el.classList.toggle("on", on) } if (on) x.el.style.setProperty("--bp", Math.min(1, (t - x.a) / Math.max(.1, fi - x.a)).toFixed(4)) });
  }
  function bucle() { cancelAnimationFrame(raf); pinta(); if (au && !au.paused) raf = requestAnimationFrame(bucle) }
  function salta(s, play) { if (!au) return; const d = durA(); try { au.currentTime = Math.max(0, d ? Math.min(d - .05, s) : s) } catch (e) { } if (play) { pausaVideos(); const r = au.play(); if (r && r.catch) r.catch(() => { }) } pinta() }
  function pausaVideos() { root && root.querySelectorAll(".tmb.yt iframe").forEach(f => { const m = f.closest(".tmb"); f.remove(); m.classList.remove("obert") }) }
  function audio(a) {
    if (!a) { if (au) { au.pause(); au.removeAttribute("src"); au.load() } AUSRC = ""; return }
    if (!au) {
      au = new Audio(); au.preload = "metadata";
      ["play", "pause", "seeked", "loadedmetadata", "ended"].forEach(ev => au.addEventListener(ev, () => { if (ev === "play") bucle(); else pinta() }));
    }
    if (AUSRC !== a.src) { AUSRC = a.src; au.src = a.src }
  }

  // ---------- render ----------
  function render(el, d, o) {
    O = o || {};
    if (!document.getElementById("trtv-css")) { const s = document.createElement("style"); s.id = "trtv-css"; s.textContent = CSS; document.head.appendChild(s) }
    D = d; fonts(d);
    // els vídeos i les miniatures que ja hi eren es conserven (la vista prèvia es torna a dibuixar a cada canvi)
    const vells = new Map(); if (root) root.querySelectorAll("[data-mk]").forEach(n => { if (!vells.has(n.dataset.mk)) vells.set(n.dataset.mk, n) });
    const y = window.scrollY;
    if (!root || root.parentNode !== el) { el.innerHTML = '<div class="trt"></div>'; root = el }
    const tr = root.querySelector(".trt"); tr.setAttribute("style", estilCSS(d.estil)); tr.classList.toggle("sense-audio", !d.audio || !!O.print);
    tr.innerHTML = html(d);
    // moveBefore (Chrome) no recarrega els iframes (YouTube obert, fons de portada); si no n'hi ha, replaceWith
    tr.querySelectorAll("[data-mk]").forEach(n => { const v = vells.get(n.dataset.mk); if (v && v !== n) { const pa = n.parentNode; if (pa.moveBefore) { try { pa.moveBefore(v, n); n.remove() } catch (e) { n.replaceWith(v) } } else n.replaceWith(v); vells.delete(n.dataset.mk) } });
    window.scrollTo(0, y);
    audio(d.audio);
    blocs = [...tr.querySelectorAll(".tb[data-a]")].map(el => ({ el, a: +el.dataset.a, b: el.dataset.b === "" ? 0 : +el.dataset.b, on: false, pp: (el.closest("[data-pp]") || {}).dataset ? el.closest("[data-pp]").dataset.pp : "" }));
    seccions = [...new Set(blocs.map(x => x.el.closest("[data-pp]")).filter(Boolean))];
    preparaVideos(tr); marcaVot();
    document.title = (d.titol ? d.titol + " · " : "") + "pablo anarte";
    if (!seguitInit) { seguitInit = true; connecta() }
    pinta();
  }
  function connecta() {
    ["touchstart", "pointerdown", "click"].forEach(ev => document.addEventListener(ev, desbloqueja, { passive: true, once: true }));
    document.addEventListener("click", e => {
      if (!root || !root.contains(e.target)) return;
      const sk = e.target.closest("[data-seek]"); if (sk) return salta(+sk.dataset.seek, true);
      const vt = e.target.closest("[data-vot]"); if (vt) { const k = "trt-vot-" + (O.tok || ""); if (lsG(k) === vt.dataset.vot) return; lsS(k, vt.dataset.vot); marcaVot(); envia({ tipus: "vot", prop: vt.dataset.vot, nom: lsG("trt-nom") }); return }
      const cm = e.target.closest("[data-cm]"); if (cm) { const f = [...root.querySelectorAll("[data-cf]")].find(x => x.dataset.cf === cm.dataset.cm); if (f) { if (!f.innerHTML) { f.innerHTML = form(cm.dataset.cm); const n = f.querySelector('[name="n"]'); n.value = lsG("trt-nom") } f.hidden = !f.hidden; if (!f.hidden) f.querySelector("textarea").focus() } return }
      const pl = e.target.closest('[data-tp="play"]'); if (pl && au) { if (au.paused) { pausaVideos(); const r = au.play(); if (r && r.catch) r.catch(() => { }) } else au.pause(); return }
      const yt = e.target.closest(".tmb.yt"); if (yt && !yt.classList.contains("obert")) {
        if (au && !au.paused) au.pause();
        pausaVideos();
        const k = yt.dataset.k, id = yt.dataset.vid, a = +yt.dataset.ini || 0, b = +yt.dataset.fi || 0, f = document.createElement("iframe");
        f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; f.allowFullscreen = true;
        f.src = k === "yt" ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0&modestbranding=1${a ? "&start=" + Math.floor(a) : ""}${b ? "&end=" + Math.ceil(b) : ""}` : `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&dnt=1${yt.dataset.h ? "&h=" + encodeURIComponent(yt.dataset.h) : ""}${a ? "#t=" + Math.floor(a) + "s" : ""}`;
        yt.classList.add("obert"); yt.appendChild(f);
      }
    });
    document.addEventListener("submit", async e => {
      const f = e.target.closest && e.target.closest(".tfm"); if (!f || !root || !root.contains(f)) return; e.preventDefault();
      const t = f.t.value.trim(), n = f.n.value.trim(), ok = f.querySelector(".tfok"), b = f.querySelector("button"); if (!t) return f.t.focus();
      if (n) lsS("trt-nom", n);
      b.disabled = true; const r = await envia({ tipus: "com", bloc: f.dataset.bloc, text: t, nom: n }); b.disabled = false;
      if (r === "prev") { ok.textContent = "Vista prèvia: no s'envia"; return }
      ok.textContent = r ? D.l.gr : D.l.err; if (r) f.t.value = "";
    });
    // arrossegar o tocar l'ona per saltar
    document.addEventListener("pointerdown", e => {
      const w = root && e.target.closest && e.target.closest('[data-tp="wv"]'); if (!w || !au) return;
      e.preventDefault(); arr = w; try { w.setPointerCapture(e.pointerId) } catch (er) { } mou(e);
    });
    const mou = e => { if (!arr) return; const r = arr.getBoundingClientRect(), d = durA(); if (!d) return; const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); salta(p * d); };
    document.addEventListener("pointermove", e => { if (arr) mou(e) });
    document.addEventListener("pointerup", () => { arr = null });
    document.addEventListener("pointercancel", () => { arr = null });
    // en fer scroll amb la cançó aturada a mig tema, es posa al dia quina proposta s'il·lumina
    addEventListener("scroll", () => { if (au && au.paused && seccions.length > 1 && !scT) scT = requestAnimationFrame(() => { scT = 0; pinta() }) }, { passive: true });
    // espai: reproduir o aturar (si no s'està escrivint)
    document.addEventListener("keydown", e => { if (e.code !== "Space" || !au || !D || !D.audio || /input|textarea|select/i.test((e.target.tagName || "")) || e.target.isContentEditable) return; e.preventDefault(); if (au.paused) { pausaVideos(); const r = au.play(); if (r && r.catch) r.catch(() => { }) } else au.pause() });
  }
  const atura = () => { if (au) au.pause() };
  return { render, atura, CSS };
})();
