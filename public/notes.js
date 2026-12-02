// Notes del projecte (pestanya «Notes», 2 des. 2026; substitueix el Briefing dels videoclips i el camp «Notes» de la fitxa).
// Text lliure. Una nota pot ser «de reunió»: data i amb qui. Als videoclips, cada nota es pot marcar perquè la vegi l'artista
// (pàgina /a/, `inc.notes` a p.art; només les marcades amb `art`).
// Dades: p.notes [{id, titol, text, reunio, data, amb, art, creat, mod}]. Les preguntes del briefing (ajust:brief, BRIEF.preguntes)
// ja no són un formulari: «Posar les preguntes del briefing» les escriu dins la nota com a text.
// Migració única (p.notesMig): les respostes del briefing (p.brief), les seves notes (p.briefNotes) i p.notas passen a notes;
// si el briefing es compartia amb l'artista, la nota sense diners queda compartida.
window.NOTES = (() => {
  const E = H.E;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const doc = async pid => (await H.col("proyecto")).find(x => x.id === pid);
  const DINERS = /pressupost|presupuesto|budget|\bfee\b|cach[eé]|diners|dinero/i;

  const enCurs = {}; // una sola migració alhora per projecte (si no, les notes es duplicarien)
  function migra(p) { if (p.notesMig) return Promise.resolve(false); return enCurs[p.id] || (enCurs[p.id] = migra0(p).finally(() => delete enCurs[p.id])) }
  async function migra0(p) {
    p = await doc(p.id) || p; if (p.notesMig) return false;
    const l = p.notes = p.notes || [], ara = new Date().toISOString();
    if (p.brief && Object.values(p.brief).some(v => String(v || "").trim())) {
      let pr = []; try { pr = await BRIEF.preguntes() } catch (e) { }
      const t = Object.fromEntries(pr.map(q => [q.id, q.t])), ord = Object.keys(p.brief).filter(k => !pr.length || t[k]).sort((a, b) => pr.findIndex(q => q.id === a) - pr.findIndex(q => q.id === b));
      const qa = ks => ks.filter(k => String(p.brief[k] || "").trim()).map(k => (t[k] || k) + "\n" + String(p.brief[k]).trim()).join("\n\n");
      const diners = k => k === "presu" || DINERS.test(t[k] || "");
      const obert = qa(ord.filter(k => !diners(k))), privat = qa(ord.filter(diners));
      if (obert) l.push({ id: uid(), titol: "Briefing", text: obert, reunio: 1, data: "", amb: "", art: p.art && p.art.inc && p.art.inc.brief ? 1 : 0, creat: ara });
      if (privat || (p.briefNotes || "").trim()) l.push({ id: uid(), titol: "Briefing · pressupost i notes", text: [privat, (p.briefNotes || "").trim()].filter(Boolean).join("\n\n"), creat: ara });
    } else if ((p.briefNotes || "").trim()) l.push({ id: uid(), titol: "Briefing · notes", text: p.briefNotes.trim(), creat: ara });
    if ((p.notas || "").trim()) { l.push({ id: uid(), titol: "Notes", text: p.notas.trim(), creat: ara }); delete p.notas }
    if (p.art && p.art.inc) { if (p.art.inc.brief) p.art.inc.notes = 1; p.art.inc.brief = 0 }
    p.notesMig = 1; await H.put(p, 1); return true;
  }

  const ordena = l => l.slice().sort((a, b) => ((b.data || b.creat || "") + (b.creat || "")).localeCompare((a.data || a.creat || "") + (a.creat || "")));
  const nota = (n, vc) => `<div class="card nt" data-id="${E(n.id)}">
    <div class="nth"><input class="ntt" data-nf="titol" value="${E(n.titol || "")}" placeholder="${n.reunio ? "Reunió" : "Títol"}">${n.reunio ? `<span class="chip">Reunió</span>` : ""}</div>
    ${n.reunio ? `<div class="ntm"><input type="date" data-nf="data" value="${E(n.data || "")}"><input data-nf="amb" value="${E(n.amb || "")}" placeholder="Amb qui"></div>` : ""}
    <textarea data-nf="text" rows="4" placeholder="Escriu el que vulguis…">${E(n.text || "")}</textarea>
    <div class="ntp">${vc ? `<label class="ck ntart"><input type="checkbox" data-nf="art" ${n.art ? "checked" : ""}> La veu l'artista</label>` : ""}<span style="flex:1"></span>
      ${vc ? `<button class="b2" data-nt="preg">Posar les preguntes del briefing</button>` : ""}<button class="b2" data-nt="copia">Copiar</button><button class="b2" data-nt="reu">${n.reunio ? "No és d'una reunió" : "És d'una reunió"}</button><button class="del" data-nt="treu">Eliminar</button></div>
  </div>`;

  async function pinta(el, p, v, viu) {
    if (await migra(p)) p = await doc(p.id);
    if (!viu()) return;
    const vc = !!(window.BRIEF && BRIEF.es(p)), l = ordena(p.notes || []);
    el.innerHTML = `<div class="nts">
      <div class="ls" style="margin-bottom:16px"><button class="b" data-nt="nova">+ Nota</button><button class="b2" data-nt="nreu">+ Notes d'una reunió</button>${vc ? `<span style="flex:1"></span><button class="b2" data-nt="edpreg">Editar les preguntes del briefing</button>` : ""}</div>
      ${l.length ? l.map(n => nota(n, vc)).join("") : `<p class="em">Encara no hi ha notes. Escriu-hi el que vulguis: idees, el que parleu a les reunions${vc ? " (amb les preguntes del briefing, si et van bé)" : ""}…</p>`}
      ${vc ? `<p class="em" style="margin-top:14px">Les notes marcades amb «La veu l'artista» surten a la seva pàgina si hi tens «Notes» activat (Resum → Amb l'artista).</p>` : ""}
    </div>`;
    el.querySelectorAll(".nt textarea").forEach(creix);
  }
  const creix = t => { t.style.height = "auto"; t.style.height = Math.max(110, t.scrollHeight + 2) + "px" };

  function connecta(el, pid, repinta) {
    const troba = async b => { const c = b.closest(".nt"), p = await doc(pid()); return { c, p, n: c && p && (p.notes || []).find(x => x.id === c.dataset.id) } };
    el.addEventListener("input", async e => {
      const t = e.target; if (!t.dataset || !t.dataset.nf || !t.closest(".nts")) return;
      if (t.tagName === "TEXTAREA") creix(t);
      const { p, n } = await troba(t); if (!n) return;
      n[t.dataset.nf] = t.type === "checkbox" ? (t.checked ? 1 : 0) : t.value; n.mod = new Date().toISOString();
      H.put(p, t.type === "checkbox" || t.type === "date" ? 1 : 0);
      if (t.dataset.nf === "art" && t.checked && !(p.art && p.art.inc && p.art.inc.notes)) H.toast(p.art && p.art.atok ? "Activa «Notes» a Amb l'artista perquè la vegi" : "Quan comparteixis amb l'artista, la veurà");
    });
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-nt]"); if (!b || !b.closest(".nts")) return; const k = b.dataset.nt;
      if (k === "edpreg") return BRIEF.editaPreguntes(repinta);
      if (k === "nova" || k === "nreu") {
        const p = await doc(pid()); if (!p) return; const n = { id: uid(), titol: "", text: "", creat: new Date().toISOString(), ...(k === "nreu" ? { reunio: 1, data: H.today(), amb: "" } : {}) };
        p.notes = (p.notes || []).concat(n); await H.put(p, 1); await repinta();
        const i = el.querySelector(`.nt[data-id="${n.id}"] ${k === "nreu" ? '[data-nf="amb"]' : ".ntt"}`); i && i.focus(); return;
      }
      const { c, p, n } = await troba(b); if (!n) return;
      if (k === "treu") { if (!await H.confirma("Eliminar aquesta nota?", { ok: "Eliminar", perill: 1 })) return; p.notes = p.notes.filter(x => x !== n); await H.put(p, 1); return repinta() }
      if (k === "reu") { if (n.reunio) { delete n.reunio } else { n.reunio = 1; n.data = n.data || H.today() } await H.put(p, 1); return repinta() }
      if (k === "copia") { const t = [n.titol, n.reunio ? [n.data && H.fecha(n.data), n.amb].filter(Boolean).join(" · ") : "", n.text].filter(Boolean).join("\n\n"); try { await navigator.clipboard.writeText(t); H.toast("Copiat") } catch (er) { H.toast("No s'ha pogut copiar") } return }
      if (k === "preg") { // les preguntes, com a text, al final de la nota (només les que encara no hi són)
        const pr = await BRIEF.preguntes(), ta = c.querySelector("textarea"), ja = ta.value, falten = pr.filter(q => !ja.includes(q.t));
        if (!falten.length) return H.toast("Ja hi són totes");
        ta.value = (ja.trim() ? ja.replace(/\s*$/, "") + "\n\n" : "") + falten.map(q => q.t + "\n").join("\n"); n.text = ta.value; creix(ta); H.put(p, 1); ta.focus(); return;
      }
    });
  }
  // notes que veu l'artista (per a la llista de «Què veu»)
  const compartides = p => (p.notes || []).filter(n => n.art && String(n.text || "").trim());
  return { pinta, connecta, migra, compartides };
})();
