// Editor de notes com el de Notes de l'iPhone (10 des. 2026; camp `tipo:"nota"` de H.editar, el fa servir Brainstorm).
// Text amb línies normals, llistes de verificació (cercle que es marca) i llistes amb punts.
// Es desa com a text pla: «☐ fer x», «☑ fet», «• punt» (també llegeix «- [ ] », «- [x] »). Així les idees antigues es veuen igual.
// Retorn en una línia de llista en crea una altra; Retorn en una línia de llista buida (o esborrar al principi) la torna normal.
// Els enllaços escrits al text surten a sota com a botons per obrir-los.
window.NOTA = (() => {
  const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const URL_RE = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+/gi;

  function parse(l) {
    let m;
    if ((m = /^\s*(☐|☑)\s?(.*)$/.exec(l))) return { k: "nck", ok: m[1] === "☑", t: m[2] };
    if ((m = /^\s*-\s\[( |x|X)\]\s?(.*)$/.exec(l))) return { k: "nck", ok: m[1] !== " ", t: m[2] };
    if ((m = /^\s*•\s?(.*)$/.exec(l))) return { k: "npt", t: m[1] };
    return { k: "", t: l };
  }
  const linia = l => { const p = parse(l); return `<div${p.k ? ` class="${p.k}${p.ok ? " ok" : ""}"` : ""}>${p.t ? E(p.t) : "<br>"}</div>` };
  const html = (f, v, ph) => `<div class="hnota"><div class="hnbar"><button type="button" class="t" data-nb="nck" title="Llista de verificació"><span class="hncb"></span>Llista</button><button type="button" class="t" data-nb="npt" title="Llista amb punts">• Punts</button></div>` +
    `<div class="hne${String(v || "").trim() ? "" : " buit"}" contenteditable="true" data-f="${E(f)}" data-ph="${E(ph || "Escriu la idea…")}">${String(v || "").split("\n").map(linia).join("")}</div><div class="hnlk">${enllacos(v)}</div></div>`;
  const tipus = d => d.classList.contains("nck") ? "nck" : d.classList.contains("npt") ? "npt" : "";
  const txt = d => d.textContent.replace(/ /g, " ").replace(/\n/g, " ");
  const text = ed => [...ed.children].map(d => { const k = tipus(d), t = txt(d); return k === "nck" ? (d.classList.contains("ok") ? "☑ " : "☐ ") + t : k === "npt" ? "• " + t : t }).join("\n").replace(/\s+$/, "");
  const obre = u => /^https?:/i.test(u) ? u : "https://" + u;
  function enllacos(v) {
    const l = [...new Set((String(v || "").match(URL_RE) || []).map(u => u.replace(/[).,;:!?»”']+$/, "")))];
    return l.map(u => `<a class="ln" target="_blank" rel="noopener" href="${E(obre(u))}">${E(u.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 44))}</a>`).join("");
  }

  // ---- ordre intern: només divs (una per línia) directament dins l'editor ----
  const net = d => { if (!d.textContent.length) { d.innerHTML = "<br>"; return } const b = d.lastChild; if (b && b.nodeName === "BR" && d.childNodes.length > 1) b.remove() };
  function normalitza(ed) {
    let nou = null;
    [...ed.childNodes].forEach(n => {
      if (n.nodeType === 1 && n.nodeName === "DIV") { nou = null; [...n.querySelectorAll(":scope > div, :scope > p")].forEach(x => { const d = document.createElement("div"); d.append(...x.childNodes); x.replaceWith(d); }); if (n.querySelector(":scope > div")) { [...n.querySelectorAll(":scope > div")].reverse().forEach(x => n.after(x)) } return }
      if (n.nodeType === 3 && !n.textContent.length) return n.remove();
      if (n.nodeType === 1 && n.nodeName === "P") { const d = document.createElement("div"); d.append(...n.childNodes); n.replaceWith(d); nou = null; return }
      if (n.nodeName === "BR" && !nou) { const d = document.createElement("div"); d.innerHTML = "<br>"; n.replaceWith(d); return }
      if (!nou) { nou = document.createElement("div"); n.before(nou) } nou.append(n);
    });
    if (!ed.children.length) ed.innerHTML = "<div><br></div>";
    ed.classList.toggle("buit", !text(ed).trim() && ed.children.length < 2 && !tipus(ed.children[0]));
  }
  const liniaDe = (n, ed) => { while (n && n.parentNode !== ed) n = n.parentNode; return n && n.parentNode === ed ? n : null };
  const avisa = ed => { normalitza(ed); ed.dispatchEvent(new Event("input", { bubbles: true })) };
  const caret = (n, o) => { const r = document.createRange(), s = getSelection(); r.setStart(n, o); r.collapse(true); s.removeAllRanges(); s.addRange(r) };
  const inici = d => { const t = document.createTreeWalker(d, NodeFilter.SHOW_TEXT).nextNode(); t ? caret(t, 0) : caret(d, 0) };
  const editor = t => t && t.closest && t.closest(".hne");

  // parteix la línia on hi ha el cursor; torna {line, resta (div nou amb el que hi havia darrere)}
  function parteix(ed, r) {
    if (!r.collapsed) r.deleteContents();
    let line = liniaDe(r.startContainer, ed);
    if (!line) { normalitza(ed); line = liniaDe(r.startContainer, ed) || ed.lastElementChild }
    const a = document.createRange(); a.setStart(r.startContainer, r.startOffset); a.setEnd(line, line.childNodes.length);
    const resta = document.createElement("div"); resta.append(a.extractContents());
    resta.querySelectorAll("div").forEach(x => x.replaceWith(...x.childNodes));
    return { line, resta };
  }

  let ultim = null; // última selecció dins d'un editor (per als botons de la barra)
  document.addEventListener("selectionchange", () => { const s = getSelection(); if (s.rangeCount && editor(s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode))) ultim = s.getRangeAt(0).cloneRange() });

  // cercle de la llista: marcar/desmarcar sense posar el cursor
  const alCercle = e => { const ed = editor(e.target); if (!ed) return null; const d = liniaDe(e.target, ed); if (!d || tipus(d) !== "nck") return null; const b = d.getBoundingClientRect(); return e.clientX - b.left < 30 ? { ed, d } : null };
  ["pointerdown", "mousedown"].forEach(t => document.addEventListener(t, e => { if (alCercle(e)) e.preventDefault(); if (e.target.closest && e.target.closest("[data-nb]")) e.preventDefault() }, true));
  document.addEventListener("click", e => {
    const c = alCercle(e); if (c) { e.preventDefault(); c.d.classList.toggle("ok"); return avisa(c.ed) }
    const b = e.target.closest && e.target.closest("[data-nb]"); if (!b) return;
    const ed = b.closest(".hnota") && b.closest(".hnota").querySelector(".hne"); if (!ed) return;
    const k = b.dataset.nb, r = ultim && ed.contains(ultim.startContainer) ? ultim : null;
    let ls = r ? [...ed.children].filter(d => r.intersectsNode(d)) : [];
    if (!ls.length) { if (ed.lastElementChild && txt(ed.lastElementChild).trim()) { const d = document.createElement("div"); d.innerHTML = "<br>"; ed.append(d) } ls = [ed.lastElementChild] }
    const treu = ls.every(d => tipus(d) === k);
    ls.forEach(d => { d.classList.remove("nck", "npt", "ok"); if (!treu) d.classList.add(k) });
    ed.focus(); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r) } else inici(ls[0]);
    avisa(ed);
  }, true);

  document.addEventListener("keydown", e => {
    const ed = editor(e.target); if (!ed || e.isComposing || e.keyCode === 229) return;
    const s = getSelection(); if (!s.rangeCount) return; const r = s.getRangeAt(0);
    if (e.key === "Enter") {
      e.preventDefault();
      const line0 = liniaDe(r.startContainer, ed), k0 = line0 ? tipus(line0) : "";
      if (line0 && k0 && r.collapsed && !txt(line0).trim()) { line0.classList.remove("nck", "npt", "ok"); return avisa(ed) } // llista buida → línia normal
      const { line, resta } = parteix(ed, r), k = tipus(line);
      if (k) resta.className = k; line.after(resta); net(line); net(resta); inici(resta); return avisa(ed);
    }
    if (e.key === "Backspace" && r.collapsed) {
      const line = liniaDe(r.startContainer, ed); if (!line || !tipus(line)) return;
      const a = document.createRange(); a.setStart(line, 0); a.setEnd(r.startContainer, r.startOffset);
      if (!a.toString().length) { e.preventDefault(); line.classList.remove("nck", "npt", "ok"); avisa(ed) }
    }
  }, true);

  document.addEventListener("paste", e => {
    const ed = editor(e.target); if (!ed) return;
    const t = (e.clipboardData && e.clipboardData.getData("text/plain") || "").replace(/\r\n?/g, "\n"); e.preventDefault(); if (!t) return;
    const s = getSelection(); if (!s.rangeCount) return;
    const ls = t.split("\n");
    if (ls.length === 1) { document.execCommand("insertText", false, t); return }
    const { line, resta } = parteix(ed, s.getRangeAt(0)), k = tipus(line);
    line.append(document.createTextNode(ls[0])); net(line);
    let ult = line;
    ls.slice(1, -1).forEach(l => { const w = document.createElement("div"); w.innerHTML = linia(l); const d = w.firstChild; ult.after(d); ult = d });
    const p = parse(ls[ls.length - 1]), fi = document.createElement("div"), tn = document.createTextNode(p.t);
    if (p.k) fi.className = p.k + (p.ok ? " ok" : ""); else if (k && txt(resta).trim()) fi.className = k;
    fi.append(tn, ...resta.childNodes); ult.after(fi); net(fi);
    tn.length ? caret(tn, tn.length) : inici(fi); avisa(ed);
  }, true);

  // normalitza abans que H.editar desi, i refà els enllaços de sota
  document.addEventListener("input", e => {
    const ed = editor(e.target); if (!ed) return; normalitza(ed);
    const lk = ed.parentNode.querySelector(".hnlk"); if (lk) { const h = enllacos(text(ed)); if (lk.innerHTML !== h) lk.innerHTML = h }
  }, true);

  // per a les llistes: primera línia sense marques i quantes caselles hi ha marcades
  const resum = v => { const ls = String(v || "").split("\n").map(parse), ck = ls.filter(x => x.k === "nck"); return { primera: (ls.find(x => x.t.trim()) || { t: "" }).t.trim(), fet: ck.filter(x => x.ok).length, total: ck.length } };

  const st = document.createElement("style");
  st.textContent = `.hnota{margin-top:8px}.hnbar{display:flex;gap:6px;margin-bottom:8px}.hnbar .t{display:inline-flex;align-items:center;gap:6px}
.hncb{width:13px;height:13px;border-radius:50%;border:1.6px solid currentColor;box-sizing:border-box;display:inline-block}
.hne{position:relative;min-height:240px;padding:12px 14px;border-radius:12px;background:var(--fill,var(--soft,#f2f2f7));color:var(--ink);font-size:16px;line-height:1.5;outline:none;white-space:pre-wrap;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
.hne:focus{box-shadow:0 0 0 3px color-mix(in srgb,var(--tint,#0071e3) 28%,transparent)}
.hne.buit::before{content:attr(data-ph);position:absolute;left:14px;top:12px;color:var(--mut,#8e8e93);pointer-events:none}
.hne>div{min-height:1.5em}
.hne>.nck,.hne>.npt{position:relative;padding-left:30px}
.hne>.nck::before{content:"";position:absolute;left:1px;top:calc(.75em - 10px);width:20px;height:20px;border-radius:50%;border:1.6px solid var(--mut,#c7c7cc);box-sizing:border-box;cursor:pointer;transition:background-color .15s,border-color .15s}
.hne>.nck.ok::before{border-color:var(--tint,#0071e3);background:var(--tint,#0071e3) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.6 6.3l2.2 2.2 4.6-4.9' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/13px no-repeat}
.hne>.nck.ok{color:var(--mut,#8e8e93)}
.hne>.npt::before{content:"•";position:absolute;left:8px;top:0}
.hnlk{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.hnlk:empty{display:none}`;
  document.head.appendChild(st);
  return { html, text, resum, parse };
})();
