// Brainstorm (secció pròpia del menú des del 10 des. 2026): idees de videoclips, pel·lis, escenes… com Notes de l'iPhone.
// El text (`texto`) és el camp «nota» de nota.js: línies, llistes de verificació («☐/☑») i amb punts («•»); els enllaços escrits surten a sota.
(() => {
  const ETQ = ["Videoclip", "Llarg", "Curt", "Escena", "Personatge", "Imatge", "Publicitat", "Altres"];
  const COL = { Videoclip: "#af52de", Llarg: "#ff3b30", Curt: "#ff9500", Escena: "#34c759", Personatge: "#5ac8fa", Imatge: "#ffcc00", Publicitat: "#007aff" };
  H.coleccion({
    sec: "brainstorm", tipo: "idea", nuevo: "Nota",
    tabs: { f: "etiqueta", op: ETQ },
    defecto: () => ({ fecha: H.today() }),
    campos: [
      { f: "titulo", tipo: "titulo", ph: "Títol" },
      { f: "texto", tipo: "nota", ph: "Escriu la idea…" },
      { f: "etiqueta", l: "Què és", tipo: "pills", op: ETQ },
      { f: "proyecto", l: "Projecte", tipo: "proyecto" },
      { f: "archivos", l: "Gravacions, fotos i àudios", tipo: "archivos" },
      { f: "enlaces", l: "Enllaços", tipo: "links" }
    ],
    orden: (a, b) => (b.fecha || "").localeCompare(a.fecha || ""),
    fila: d => { const r = NOTA.resum(d.texto), t = d.titulo || r.primera || "Nota";
      return { t, s: [d.etiqueta, d.titulo ? r.primera.slice(0, 80) : "", r.total ? `☑ ${r.fet}/${r.total}` : "", (d.archivos || []).length ? "📎 " + d.archivos.length : ""].filter(Boolean).join(" · "), c: COL[d.etiqueta] || "#ffcc00" } }
  });
})();
