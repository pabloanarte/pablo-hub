// Visor de PDF del hub (window.PDFV), amb pdf.js (public/vendor/).
// PDFV.miniatures(arrel): pinta la primera pàgina a cada <canvas data-pdfmin="<id>"> quan apareix a la pantalla.
// PDFV.obre(id, nom): visor a pantalla completa dins del hub (pàgines carregades a mesura que es baixa).
// Fa servir peticions per trossos (Range): no cal baixar tot el PDF per veure'n una pàgina.
(() => {
  let lib = null;
  const pdfjs = () => lib || (lib = import("/vendor/pdf.min.mjs").then(m => { m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs"; return m }));
  const docs = {}, mins = {}; // id → promesa del document; id → dataURL de la miniatura
  const doc = id => docs[id] || (docs[id] = pdfjs().then(m => m.getDocument({ url: "/api/archivo/" + id, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144 }).promise).catch(e => { delete docs[id]; throw e }));
  const E = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  async function pinta(pg, canvas, ample) {
    const v0 = pg.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2), v = pg.getViewport({ scale: ample * dpr / v0.width });
    canvas.width = Math.round(v.width); canvas.height = Math.round(v.height);
    await pg.render({ canvasContext: canvas.getContext("2d"), viewport: v }).promise;
  }

  async function miniatura(cv) {
    const id = cv.dataset.pdfmin, box = cv.parentElement;
    try {
      if (!mins[id]) {
        const d = await doc(id), pg = await d.getPage(1), c = document.createElement("canvas");
        await pinta(pg, c, 220); mins[id] = { url: c.toDataURL("image/jpeg", .82), n: d.numPages, w: c.width, h: c.height };
      }
      const m = mins[id], img = new Image(); img.src = m.url; img.alt = ""; img.className = "pdfmi";
      cv.replaceWith(img); box.classList.add("ok"); box.style.aspectRatio = m.w + "/" + m.h;
      const n = box.closest(".pdfc") && box.closest(".pdfc").querySelector("[data-pdfn]"); if (n) n.textContent = m.n + (m.n === 1 ? " pàgina" : " pàgines");
    } catch (e) { box.classList.add("err") }
  }
  let io = null;
  function miniatures(arrel) {
    const l = (arrel || document).querySelectorAll("canvas[data-pdfmin]"); if (!l.length) return;
    if (!("IntersectionObserver" in window)) return l.forEach(miniatura);
    io = io || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const c = e.target.querySelector("canvas[data-pdfmin]"); if (c) miniatura(c) } }), { rootMargin: "300px" });
    l.forEach(c => io.observe(c.parentElement)); // el canvas està amagat: s'observa la caixa
  }

  let obert = null;
  function tanca() { if (!obert) return; obert.io && obert.io.disconnect(); obert.el.remove(); document.removeEventListener("keydown", obert.tecla); document.documentElement.classList.remove("pdfvon"); obert = null }
  async function obre(id, nom) {
    tanca();
    const el = document.createElement("div"); el.className = "pdfv";
    el.innerHTML = `<div class="pdfvh"><b>${E(nom || "PDF")}</b><span class="em" data-pdfvn>Obrint…</span><span style="flex:1"></span>
      <a class="t" href="/api/archivo/${E(id)}" download="${E(nom || "document.pdf")}">Descarregar</a><a class="t" href="/api/archivo/${E(id)}" target="_blank" rel="noopener">Obrir a part</a><button class="b" data-pdfvx>Tancar</button></div>
      <div class="pdfvc"></div>`;
    document.body.appendChild(el); document.documentElement.classList.add("pdfvon");
    const tecla = e => { if (e.key === "Escape") tanca() };
    document.addEventListener("keydown", tecla);
    el.querySelector("[data-pdfvx]").onclick = tanca;
    const o = obert = { el, tecla, io: null }, cont = el.querySelector(".pdfvc"), nEl = el.querySelector("[data-pdfvn]");
    let d; try { d = await doc(id) } catch (e) { nEl.textContent = "No s'ha pogut obrir. Prova «Obrir a part» o «Descarregar»."; return }
    if (obert !== o) return;
    nEl.textContent = d.numPages + (d.numPages === 1 ? " pàgina" : " pàgines");
    const p1 = await d.getPage(1), v1 = p1.getViewport({ scale: 1 }), ample = () => Math.min(cont.clientWidth - 24, 1100);
    for (let i = 1; i <= d.numPages; i++) cont.insertAdjacentHTML("beforeend", `<div class="pdfvp" data-p="${i}" style="aspect-ratio:${v1.width}/${v1.height}"><span>${i}</span></div>`);
    o.io = new IntersectionObserver(es => es.forEach(async e => {
      if (!e.isIntersecting) return; const box = e.target; o.io.unobserve(box);
      try { const pg = await d.getPage(+box.dataset.p), c = document.createElement("canvas"), v = pg.getViewport({ scale: 1 }); box.style.aspectRatio = v.width + "/" + v.height; await pinta(pg, c, ample()); if (obert !== o) return; box.innerHTML = ""; box.appendChild(c) } catch (er) { box.classList.add("err") }
    }), { root: cont, rootMargin: "800px 0px" });
    cont.querySelectorAll(".pdfvp").forEach(b => o.io.observe(b));
  }

  const css = document.createElement("style");
  css.textContent = `
  .pdfg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin:4px 0 16px}
  .pdfc{position:relative;background:var(--card);border-radius:12px;box-shadow:var(--sh);overflow:hidden;cursor:pointer;display:flex;flex-direction:column}
  .pdfc:hover{box-shadow:var(--sh),0 0 0 2px var(--tint,#0a84ff)}
  .pdfmb{background:#fff;aspect-ratio:3/4;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--sep,rgba(0,0,0,.08));overflow:hidden}
  .pdfmb canvas{display:none}.pdfmb:not(.ok)::after{content:"PDF";font-weight:700;letter-spacing:.06em;color:#8e8e93;font-size:13px}
  .pdfmb.err::after{content:"Sense vista prèvia"}
  .pdfmi{width:100%;height:100%;object-fit:contain;display:block}
  .pdfct{padding:8px 10px 10px;min-width:0}.pdfct b{display:block;font-size:13px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}
  .pdfct small{display:block;margin-top:3px;color:var(--mut);font-size:12px}
  .pdfc .x{position:absolute;top:6px;right:6px;background:rgba(0,0,0,.55);color:#fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border:0;opacity:0;transition:opacity .15s}
  .pdfc:hover .x{opacity:1}@media (hover:none){.pdfc .x{opacity:1}}
  html.pdfvon,html.pdfvon body{overflow:hidden}
  .pdfv{position:fixed;inset:0;z-index:9000;background:var(--bg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top)}
  .pdfvh{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--sep,rgba(0,0,0,.08));flex-wrap:wrap}
  .pdfvh b{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50vw}
  .pdfvc{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:16px 12px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:14px}
  .pdfvp{width:min(100%,1100px);background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.18);position:relative;flex:none}
  .pdfvp canvas{width:100%;height:100%;display:block}
  .pdfvp>span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#c7c7cc;font-size:13px}
  @media (max-width:700px){.pdfvh b{max-width:100%;flex-basis:100%}.pdfvc{padding:10px 6px}}`;
  document.head.appendChild(css);

  window.PDFV = { miniatures, obre, tanca, esPdf: a => /pdf/i.test((a && a.tipo) || "") || /\.pdf$/i.test((a && a.nombre) || "") };
})();
