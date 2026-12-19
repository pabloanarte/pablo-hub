// API del hub.
//  - Datos del hub: tabla docs de D1 (variable DB). Cada documento es un JSON con un id.
//    Contactos: ids "c_..." y "cfg". Resto de secciones: ids "tipo:xxxx" (p. ej. "reunion:abc").
//  - Archivos (audios, vídeos, imágenes de Proyectos…): Cloudflare R2 (variable FITXERS, máx. ~95 MB); los antiguos en KV (ARCHIVOS) se pasan solos a R2.
//  - Web (pabloanarte.com): lee y escribe public/contenido.json en GitHub (variable GITHUB_TOKEN).
import "../../public/trtd.js"; // TRTD: dades dels treatments (el mateix arxiu que fa servir el hub)
const REPO = "pabloanarte/pabloanarte-web", RAMA = "main";

export async function onRequest({ request, env, params, waitUntil }) {
  const p = (params.path || []).join("/"), m = request.method, db = env.DB;
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  try {
    await db.prepare("CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER)").run();

    if (p === "all" && m === "GET") { // Contactos (todo lo que no lleva ":")
      const { results } = await db.prepare("SELECT id,data FROM docs WHERE id NOT LIKE '%:%'").all();
      const out = { contacts: [], cfg: {} };
      for (const r of results) { const o = JSON.parse(r.data); if (r.id === "cfg") out.cfg = o; else out.contacts.push({ ...o, id: r.id }) }
      return j(out);
    }
    if (p.startsWith("col/") && m === "GET") { // Colección de una sección: /api/col/reunion
      const t = decodeURIComponent(p.slice(4)); if (!/^[a-z]+$/.test(t) || t === "secret") return j({ error: "no" }, 403); // sense comodins de LIKE
      const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE ?1").bind(t + ":%").all();
      return j(results.map(r => ({ ...JSON.parse(r.data), id: r.id })));
    }
    if (p.startsWith("doc/")) {
      const id = decodeURIComponent(p.slice(4)); if (id.toLowerCase().startsWith("secret:")) return j({ error: "no" }, 403);
      if (m === "PUT") {
        let b = await request.text(); JSON.parse(b);
        if (id.startsWith("c_")) b = await igConserva(db, id, b); // no perdre missatges d'Instagram arribats amb la fitxa oberta
        if (id.startsWith("recce:")) b = await recceConserva(db, id, b); // no perdre les fotos arribades del Drive amb el recce obert
        if (id.startsWith("proyecto:")) await reanomenaDrive(db, id, b, waitUntil); // canvi de títol → el pont del Drive canvia el nom de la carpeta ara mateix
        await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(id, b, Date.now()).run();
        return j({ ok: 1 });
      }
      if (m === "DELETE") { await db.prepare("DELETE FROM docs WHERE id=?1").bind(id).run(); return j({ ok: 1 }) }
      if (m === "GET") { const r = await db.prepare("SELECT data,updated FROM docs WHERE id=?1").bind(id).first(); return r ? j({ data: JSON.parse(r.data), updated: r.updated }) : j({ error: "no" }, 404) } // per sincronitzar els canvis fets sense connexió
    }
    if (p === "web" || p.startsWith("web/")) return web(p, m, request, env, j);
    if (p === "archivo" || p.startsWith("archivo/")) return archivo(p, m, request, env, j);
    if (p === "importar" && m === "GET") return importar(request);
    if (p === "oembed" && m === "GET") return oembed(request, j);
    if (p === "maps" && m === "GET") return mapsMeta(request, j);
    if (p === "maps/cerca" && m === "GET") return mapsCerca(request, j);
    if (p.startsWith("correu/")) return correu(p.slice(7), m, request, db, j);
    if (p.startsWith("public/arxiu/")) { const [, , id, sig] = p.split("/"); if (id && sig && sig === await signa(db, id)) return archivo("archivo/" + id, "GET", request, env, j) } // si no és un enllaç signat, pot ser una imatge d'un dossier compartit (publica)
    if (p === "arxius-publics" && m === "POST") { const b = await request.json().catch(() => ({})), o = {}, base = new URL(request.url).origin; for (const id of (b.ids || []).slice(0, 100)) if (/^[a-z0-9]{6,40}$/.test(id)) o[id] = base + "/api/public/arxiu/" + id + "/" + await signa(db, id); return j(o) }
    if (p === "pont/diari" && m === "POST") return pontDiari(request, db, j);
    if (p.startsWith("push/")) return push(p.slice(5), m, request, db, j);
    if (p === "pont/vigila") return pontVigila(m, request, db, j);
    if (p.startsWith("public/art/")) return artista(p, m, request, env, db, j);
    if (p.startsWith("public/trt/")) return treatment(p, m, request, env, db, j);
    if (p.startsWith("public/widget/") && m === "GET") return widget(p, db, j);
    if (p.startsWith("public/")) return publica(p, request, env, db, j);
    if (p === "copia") return copia(m, request, db, j);
    if (p === "pont/copia" && m === "POST") return pontCopia(request, db, j);
    if (p === "pont/cal" && m === "POST") return pontCal(request, db, j);
    if (p.startsWith("ical/")) return ical(decodeURIComponent(p.slice(5)), db);
    if (p === "calendari" ) return calCfg(m, request, db, j);
    if (p === "drecera" && (m === "GET" || m === "POST")) return dreceraCfg(m, request, db, j);
    if (p.startsWith("drecera/")) return drecera(decodeURIComponent(p.slice(8)), request, db, env);
    if (p === "album" || p.startsWith("album/")) return album(p.slice(6), m, request, db, j);
    if (p.startsWith("instagram/")) return instagram(p.slice(10), m, request, env, db, j);
    if (p.startsWith("drive/")) return drive(p.slice(6), m, request, db, j);
    if (p === "pontdrive" && m === "POST") return pontDrive(request, env, db, j);
    return j({ error: "not found" }, 404);
  } catch (e) { return j({ error: String(e.message || e) }, 500) }
}

// ---------- Web ----------
async function web(p, m, request, env, j) {
  if (!env.GITHUB_TOKEN) return j({ error: "sin-token" }, 503);
  if (!env.HUB_PASSWORD) return j({ error: "sin-contraseña" }, 503);
  const gh = (ruta, o = {}) => fetch(`https://api.github.com/repos/${REPO}/contents/${ruta}`, {
    ...o, headers: { authorization: "Bearer " + env.GITHUB_TOKEN, accept: "application/vnd.github+json", "user-agent": "pablo-hub", "content-type": "application/json" }
  });
  const RUTA = "public/contenido.json";

  if (p === "web" && m === "GET") {
    const r = await gh(RUTA + "?ref=" + RAMA); if (!r.ok) return j({ error: "github " + r.status }, 502);
    const f = await r.json();
    return j({ data: JSON.parse(deB64(f.content)), sha: f.sha });
  }
  if (p === "web" && m === "PUT") {
    const { data, sha } = await request.json();
    const r = await gh(RUTA, { method: "PUT", body: JSON.stringify({ message: "Hub: actualizar contenido de la web", content: b64(new TextEncoder().encode(JSON.stringify(data, null, 2) + "\n")), sha, branch: RAMA }) });
    if (r.status === 409) return j({ error: "conflicto" }, 409);
    if (!r.ok) return j({ error: "github " + r.status }, 502);
    return j({ sha: (await r.json()).content.sha });
  }
  if (p === "web/subir" && m === "POST") { // ?carpeta=assets|img&nombre=archivo.ext  (cuerpo = el archivo)
    const u = new URL(request.url), carpeta = u.searchParams.get("carpeta") === "assets" ? "assets" : "img";
    const nombre = (u.searchParams.get("nombre") || "archivo").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.]+/g, "-");
    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.length > 25 * 1024 * 1024) return j({ error: "L'arxiu passa de 25 MB" }, 413);
    const ruta = `${carpeta}/${Date.now().toString(36)}-${nombre}`;
    const r = await gh("public/" + ruta, { method: "PUT", body: JSON.stringify({ message: "Hub: subir " + ruta, content: b64(buf), branch: RAMA }) });
    if (!r.ok) return j({ error: "github " + r.status }, 502);
    return j({ ruta });
  }
  return j({ error: "not found" }, 404);
}
function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s) }
function deB64(t) { const s = atob(t.replace(/\s/g, "")); return new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0))) }

// ---------- Archivos ----------
// Títol, autor i miniatura d'un vídeo de YouTube o Vimeo (només aquests dos llocs)
async function oembed(request, j) {
  let u; try { u = new URL(new URL(request.url).searchParams.get("url") || "") } catch (e) { return j({ error: "url" }, 400) }
  const h = u.hostname.replace(/^(www|m)\./, "");
  const api = /^(youtube\.com|youtu\.be)$/.test(h) ? "https://www.youtube.com/oembed?format=json&url=" : /^(vimeo\.com|player\.vimeo\.com)$/.test(h) ? "https://vimeo.com/api/oembed.json?width=640&url=" : "";
  if (!/^https?:$/.test(u.protocol)) return j({ error: "plataforma" }, 400);
  if (!api) { if (new URL(request.url).searchParams.get("tot")) return paginaMeta(u, j); return j({ error: "plataforma" }, 400) }
  let o; try { const r = await fetch(api + encodeURIComponent(u.href), { headers: { "user-agent": "Mozilla/5.0 (pablo-hub)" } }); if (!r.ok) return j({ error: "no", status: r.status }, 404); o = await r.json() } catch (e) { return j({ error: "xarxa" }, 502) }
  return j({ titol: String(o.title || ""), autor: String(o.author_name || ""), thumb: /^https:\/\//.test(o.thumbnail_url || "") ? o.thumbnail_url : "", durada: +o.duration || 0 });
}
// Títol i imatge d'un enllaç qualsevol (referències): Google Drive (miniatura de l'arxiu si és públic) o les etiquetes og: de la pàgina
// Localitzacions: llegeix un enllaç de Google Maps o Apple Maps (també els curts maps.app.goo.gl i maps.apple)
// i en treu nom, adreça, coordenades i la imatge (og:image: sovint una foto del lloc a Google). /api/maps?url=
async function mapsMeta(request, j) {
  let u; try { u = new URL(new URL(request.url).searchParams.get("url") || "") } catch (e) { return j({ error: "Enllaç no vàlid" }, 400) }
  if (!/^https?:$/.test(u.protocol)) return j({ error: "Enllaç no vàlid" }, 400);
  const net = t => String(t || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\\u0026/g, "&").replace(/\s+/g, " ").trim().slice(0, 240);
  const dec = t => { try { return decodeURIComponent(String(t || "").replace(/\+/g, " ")) } catch (e) { return String(t || "") } };
  const H0 = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", "accept-language": "es-ES,es;q=0.9,ca;q=0.8,en;q=0.7", cookie: "CONSENT=YES+cb; SOCS=CAESHAgBEhJnd3NfMjAyNDA5MTAtMF9SQzIaAmVzIAEaBgiA_LW3Bg" };
  let fin = u.href, html = "";
  try {
    // seguir les redireccions a mà per quedar-nos amb l'adreça final (on hi ha les coordenades)
    let cur = u.href;
    for (let i = 0; i < 6; i++) {
      const r = await fetch(cur, { redirect: "manual", headers: H0 }), loc = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && loc) { cur = new URL(loc, cur).href; if (/consent\.google/.test(cur)) { const c = new URL(cur).searchParams.get("continue"); if (c) cur = c } continue }
      fin = cur; if (r.ok && /html/i.test(r.headers.get("content-type") || "")) html = (await r.text()).slice(0, 600000); break;
    }
  } catch (e) { }
  const f = new URL(fin), sp = f.searchParams, plat = /apple/.test(f.hostname) ? "Apple" : /google|goo\.gl/.test(f.hostname) ? "Google" : "";
  let lat = null, lng = null, nom = "", adreca = "";
  const pos = (a, b) => { a = +a; b = +b; if (isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b)) { lat = a; lng = b; return true } };
  const h = dec(fin);
  (h.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) && pos(...h.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/).slice(1)))
    || (h.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) && pos(...h.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/).slice(1)));
  for (const k of ["coordinate", "ll", "sll", "center", "q", "query", "daddr"]) { const v = sp.get(k); if (lat == null && v && /^\s*-?\d+\.\d+\s*,\s*-?\d+\.\d+\s*$/.test(v)) pos(...v.split(",")) }
  const pl = h.match(/\/maps\/place\/([^/@?]+)/); if (pl) nom = dec(pl[1]);
  nom = nom || sp.get("name") || (sp.get("q") && !/^-?\d+\.\d+,/.test(sp.get("q")) ? sp.get("q") : "") || sp.get("query") || "";
  adreca = sp.get("address") || "";
  if (html) {
    const meta = k => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${k}["'][^>]*>`, "i")); return m ? net((m[0].match(/content=["']([^"']*)["']/i) || [])[1]) : "" };
    const ti = meta("og:title"), de = meta("og:description");
    if (ti && !/^google maps$/i.test(ti)) { const [a, ...b] = ti.split(/\s+[·-]\s+/); nom = nom || a; if (!adreca && b.length) adreca = b.join(", ") }
    if (!adreca && de && !/find local businesses|encuentra negocios|busca negocis/i.test(de)) adreca = de;
    var thumb = meta("og:image") || meta("twitter:image");
    if (lat == null) { const c = html.match(/center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) || html.match(/"latitude"\s*:\s*(-?\d+\.\d+)[^}]*?"longitude"\s*:\s*(-?\d+\.\d+)/); if (c) pos(c[1], c[2]) }
  }
  try { if (thumb) thumb = new URL(thumb, fin).href } catch (e) { thumb = "" }
  if (thumb) thumb = thumb.replace(/^http:/, "https:");
  // el mapa estàtic de Google (signat) també serveix de miniatura i porta el centre
  if (thumb && lat == null) { const c = dec(thumb).match(/center=(-?\d+\.\d+),\s*(-?\d+\.\d+)/); if (c) pos(c[1], c[2]) }
  // sense coordenades: es busquen per l'adreça o el nom a OpenStreetMap (Nominatim), així almenys hi ha el mapa
  if (lat == null && (adreca || nom)) try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(net(adreca || nom)), { headers: { "user-agent": "PABLO-hub/1.0 (pablo.anarte.film@gmail.com)", "accept-language": "es,ca,en" } });
    const o = r.ok ? await r.json() : []; if (o[0]) pos(o[0].lat, o[0].lon);
  } catch (e) { }
  return j({ plat, url: u.href, fin, nom: net(nom), adreca: net(adreca), lat, lng, thumb: thumb && /^https:/.test(thumb) ? thumb : "" });
}
// Buscador de llocs per a Localitzacions (sense clau): Photon (OpenStreetMap, també bars, hotels, botigues…),
// amb preferència per Barcelona; si no, Nominatim. /api/maps/cerca?q= → {l:[{nom, adreca, lat, lng, tipus}]}
async function mapsCerca(request, j) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 200); if (q.length < 2) return j({ l: [] });
  const UA = { "user-agent": "PABLO-hub/1.0 (pablo.anarte.film@gmail.com)", "accept-language": "es,ca,en" };
  const uneix = a => [...new Set(a.filter(Boolean).map(x => String(x).trim()).filter(Boolean))].join(", ");
  let l = [];
  try {
    const r = await fetch("https://photon.komoot.io/api/?limit=8&lat=41.39&lon=2.17&q=" + encodeURIComponent(q), { headers: UA });
    const o = r.ok ? await r.json() : {};
    l = (o.features || []).map(f => { const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
      const carrer = uneix([p.street && (p.street + (p.housenumber ? " " + p.housenumber : ""))]);
      return { nom: p.name || carrer || p.city || "", adreca: uneix([carrer !== p.name && carrer, p.postcode, p.city || p.town || p.village, p.city ? "" : p.county, p.country]), lat: +c[1], lng: +c[0], tipus: p.osm_value && p.osm_value !== "yes" ? p.osm_value : "" } });
  } catch (e) { }
  if (!l.length) try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&q=" + encodeURIComponent(q), { headers: UA });
    const o = r.ok ? await r.json() : [];
    l = o.map(x => { const t = String(x.display_name || "").split(", "); return { nom: x.name || t[0] || "", adreca: (x.name && t[0] === x.name ? t.slice(1) : t).join(", "), lat: +x.lat, lng: +x.lon, tipus: x.type && x.type !== "yes" ? x.type : "" } });
  } catch (e) { }
  l = l.filter(x => isFinite(x.lat) && isFinite(x.lng) && x.nom);
  const vist = new Set(); l = l.filter(x => { const k = x.nom + "|" + x.lat.toFixed(4) + "," + x.lng.toFixed(4); if (vist.has(k)) return false; vist.add(k); return true });
  return j({ l });
}
async function paginaMeta(u, j) {
  const h = u.hostname.replace(/^www\./, ""), drv = /^(drive|docs)\.google\.com$/.test(h) && (u.href.match(/\/d\/([\w-]{20,})/) || [])[1] || (h === "drive.google.com" && u.searchParams.get("id")) || "";
  const net = t => String(t || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim().slice(0, 200);
  let titol = "", thumb = drv ? `https://drive.google.com/thumbnail?id=${drv}&sz=w1600` : "";
  try {
    const r = await fetch(u.href, { redirect: "follow", headers: { "user-agent": /(instagram|tiktok|facebook)\.com$/.test(h) ? "facebookexternalhit/1.1" : "Mozilla/5.0 (compatible; pablo-hub)", "accept-language": "ca,es;q=0.9,en;q=0.8" } });
    const ct = r.headers.get("content-type") || "";
    if (r.ok && /^image\//i.test(ct)) return j({ titol: "", thumb: u.href, imatge: 1, plat: drv ? "Drive" : "" });
    if (r.ok && /html/i.test(ct)) {
      const t = (await r.text()).slice(0, 400000), meta = k => { const m = t.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*>`, "i")); return m ? net((m[0].match(/content=["']([^"']*)["']/i) || [])[1]) : "" };
      titol = meta("og:title") || meta("twitter:title") || net((t.match(/<title[^>]*>([^<]*)/i) || [])[1]);
      const im = meta("og:image") || meta("og:image:url") || meta("twitter:image");
      if (!thumb && im) try { thumb = new URL(im, r.url).href } catch (e) { }
    }
  } catch (e) { }
  if (/^(instagram|tiktok|log ?in\b.*|iniciar sesi[oó]n.*|inicia la sessi[oó].*)$/i.test(titol.replace(/\s*[•·|-]\s*(instagram|tiktok)$/i, ""))) titol = "";
  if (drv) titol = titol.replace(/\s*[-–]\s*Google (Drive|Docs|Sheets|Slides)$/i, "");
  return j({ titol, thumb: /^https:\/\//.test(thumb) ? thumb : "", plat: drv ? "Drive" : "" });
}
// Arxius: R2 (variable FITXERS, fins a ~95 MB per arxiu) i, si no hi és, el KV antic (ARCHIVOS, 25 MB).
// Els arxius antics del KV es passen a R2 la primera vegada que s'obren i s'esborren del KV.
const MAXR2 = 95 * 1024 * 1024, MAXKV = 25 * 1024 * 1024;
async function desaArxiu(env, id, buf, meta) {
  if (env.FITXERS) return env.FITXERS.put("f:" + id, buf, { httpMetadata: { contentType: meta.tipo }, customMetadata: { nombre: meta.nombre, tipo: meta.tipo, size: String(meta.size) } });
  if (buf.byteLength > MAXKV) throw new Error("massa gran");
  return env.ARCHIVOS.put("f:" + id, buf, { metadata: meta });
}
async function archivo(p, m, request, env, j) {
  const r2 = env.FITXERS, kv = env.ARCHIVOS; if (!r2 && !kv) return j({ error: "sin-archivos" }, 503);
  const max = r2 ? MAXR2 : MAXKV, mb = Math.round(max / 1048576);
  if (p === "archivo" && m === "POST") { // ?nombre=cancion.mp3 (cuerpo = el archivo)
    const u = new URL(request.url), nombre = (u.searchParams.get("nombre") || "archivo").slice(0, 120);
    const tipo = request.headers.get("content-type") || "application/octet-stream";
    if (+request.headers.get("content-length") > max) return j({ error: "L'arxiu passa de " + mb + " MB" }, 413);
    const buf = await request.arrayBuffer();
    if (buf.byteLength > max) return j({ error: "L'arxiu passa de " + mb + " MB" }, 413);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await desaArxiu(env, id, buf, { nombre, tipo, size: buf.byteLength });
    return j({ id, nombre, tipo, size: buf.byteLength });
  }
  const id = p.slice(8), key = "f:" + id;
  if (m === "DELETE") { if (r2) await r2.delete(key); if (kv) await kv.delete(key); return j({ ok: 1 }) }
  if (m !== "GET") return j({ error: "not found" }, 404);
  const capc = md => ({ "content-type": md.tipo || "application/octet-stream", "accept-ranges": "bytes", "cache-control": "private, max-age=31536000", "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(md.nombre || "arxiu")}` });
  if (r2) {
    const rg = request.headers.get("range"), o = await r2.get(key, rg ? { range: request.headers } : {});
    if (o) {
      const md = o.customMetadata || {}, h = capc(md), n = o.size;
      if (rg && o.range) { const a = o.range.offset ?? (n - o.range.suffix), l = o.range.length ?? (n - a); return new Response(o.body, { status: 206, headers: { ...h, "content-range": `bytes ${a}-${a + l - 1}/${n}`, "content-length": String(l) } }) }
      return new Response(o.body, { headers: { ...h, "content-length": String(n) } });
    }
  }
  if (!kv) return new Response("No encontrado", { status: 404 });
  const { value, metadata } = await kv.getWithMetadata(key, "arrayBuffer");
  if (!value) return new Response("No encontrado", { status: 404 });
  if (r2) { try { await desaArxiu(env, id, value, { nombre: metadata.nombre, tipo: metadata.tipo, size: value.byteLength }); await kv.delete(key) } catch (e) { } }
  const h = capc(metadata), r = (request.headers.get("range") || "").match(/bytes=(\d*)-(\d*)/), n = value.byteLength;
  if (r) { const a = r[1] ? +r[1] : n - +r[2], b = r[1] && r[2] ? Math.min(+r[2], n - 1) : n - 1; return new Response(value.slice(a, b + 1), { status: 206, headers: { ...h, "content-range": `bytes ${a}-${b}/${n}`, "content-length": String(b - a + 1) } }) }
  return new Response(value, { headers: { ...h, "content-length": String(n) } });
}

// ---------- Importar un full de Google Sheets (compartit amb enllaç) com a CSV ----------
async function importar(request) {
  const q = new URL(request.url).searchParams;
  // imatge d'una cel·la =IMAGE("url"): es passa pel servidor perquè el navegador no la pot baixar d'un altre domini
  if (q.get("img")) {
    const iu = q.get("img"); if (!/^https:\/\//i.test(iu)) return new Response("no", { status: 400 });
    let r; try { r = await fetch(iu, { redirect: "follow" }) } catch (e) { return new Response("no", { status: 502 }) }
    const ct = r.headers.get("content-type") || ""; if (!r.ok || !/^image\//i.test(ct)) return new Response("no", { status: 400 });
    const b = await r.arrayBuffer(); if (b.byteLength > 15e6) return new Response("massa gran", { status: 413 });
    return new Response(b, { headers: { "content-type": ct } });
  }
  const u = q.get("url") || "", id = (u.match(/\/spreadsheets\/d\/([\w-]+)/) || [])[1], gid = (u.match(/[#&?]gid=(\d+)/) || [])[1] || "0";
  if (!id) return new Response("Aquest enllaç no és d'un full de Google Sheets", { status: 400 });
  if (q.get("format") === "xlsx") { // tot el llibre, amb les imatges
    let r; try { r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { redirect: "follow" }) } catch (e) { return new Response("no", { status: 502 }) }
    const ct = r.headers.get("content-type") || ""; if (!r.ok || /html/i.test(ct)) return new Response("No puc llegir el full. Comparteix-lo com a «Qualsevol persona amb l'enllaç» (lector).", { status: 400 });
    return new Response(r.body, { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } });
  }
  let r; try { r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`, { redirect: "follow" }) } catch (e) { return new Response("No puc connectar amb Google Sheets ara mateix. Torna-ho a provar d'aquí a una estona.", { status: 502 }) }
  const t = await r.text();
  if (!r.ok || /^\s*<!DOCTYPE html|<html/i.test(t)) return new Response("No puc llegir el full. Comparteix-lo com a «Qualsevol persona amb l'enllaç» (lector).", { status: 400 });
  return new Response(t, { headers: { "content-type": "text/csv; charset=utf-8" } });
}

// ---------- Dossiers compartits (sense contrasenya del hub) ----------
async function publica(p, request, env, db, j) {
  const [, tipus, token, fid] = p.split("/"), pw = new URL(request.url).searchParams.get("pw") || "";
  if (!/^[a-z0-9]{8,24}$/.test(token || "")) return j({ error: "no" }, 404);
  const r = await db.prepare("SELECT data FROM docs WHERE id LIKE 'deck:%' AND data LIKE ?1").bind('%"token":"' + token + '"%').first();
  const d = r && JSON.parse(r.data), c = d && d.compartir;
  if (!c || !c.actiu || c.token !== token) return j({ error: "no" }, 404);
  if (c.pw && c.pw !== pw) { await new Promise(r => setTimeout(r, 1200)); return j({ error: "pw" }, 401) } // frena els intents a l'engròs
  const vis = (d.slides || []).filter(s => !s.amaga).map(({ orig, ...s }) => s); // les diapositives amagades no surten mai a l'enllaç públic
  if (tipus === "deck") { const { dades, compartir, proyecto, plantilla, titolMa, mod, ...o } = d; return j({ ...o, slides: vis, baixar: c.baixar !== false }) }
  if (tipus === "arxiu" && fid && JSON.stringify(vis).includes('"' + fid + '"')) {
    const r = await archivo("archivo/" + fid, "GET", request, env, j), h = new Headers(r.headers);
    h.set("cache-control", "private, max-age=600"); // si es desactiva l'enllaç, deixa de veure's aviat
    return new Response(r.body, { status: r.status, headers: h });
  }
  return j({ error: "no" }, 404);
}

// ---------- Pàgina per a l'artista d'un videoclip (/a/<token>) ----------
// p.art = {atok, actiu, pw, inc:{dates, refs, dossier, canco, brief}, deck (id del dossier), vist}. Només surt el que està marcat:
// dates clau (reunions, assajos, proves, rodatge, entrega, estrena), referències (sense notes), el dossier (enllaç /d/ del dossier),
// la cançó i el briefing (sense el pressupost). Mai: pressupost, fee, valoració, passos, notes ni l'equip.
// Missatges de l'artista: doc artmsg:<id projecte> {l:[{id, d, nom, text, ok}]} (només els escriu aquesta API; el hub marca vistos a p.art.vist).
const ART_DATES = ["Reunió", "Assaig", "Proves", "Rodatge", "Entrega", "Estrena"];
async function artista(p, m, request, env, db, j) {
  const [, , token, acc, fid] = p.split("/"), q = new URL(request.url).searchParams, pw = q.get("pw") || "";
  if (!/^[a-z0-9]{12,32}$/.test(token || "")) return j({ error: "no" }, 404);
  const r = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'proyecto:%' AND data LIKE ?1").bind('%"atok":"' + token + '"%').first();
  const pr = r && JSON.parse(r.data), a = pr && pr.art;
  if (!a || !a.actiu || a.atok !== token || pr.categoria !== "Videoclip") return j({ error: "no" }, 404);
  if (a.pw && a.pw !== pw) { if (pw) await new Promise(r => setTimeout(r, 1200)); return j({ error: "pw" }, 401) } // frena els intents (la primera visita, sense contrasenya, va directa)
  const inc = a.inc || {}, pid = r.id, docs = async t => (await db.prepare("SELECT id,data FROM docs WHERE id LIKE ?1").bind(t + ":%").all()).results.map(x => ({ ...JSON.parse(x.data), id: x.id }));
  const refs = async () => inc.refs ? (await docs("ref")).filter(x => (x.proyectos || []).includes(pid)).sort((x, y) => (x.data || "").localeCompare(y.data || "")).map(x => ({ titulo: x.titulo || "", img: x.img || "", url: x.url || "", plat: x.plat || "", tipus: x.tipus || "" })) : [];
  if (acc === "arxiu" && m === "GET") { // només la cançó i les imatges de les referències compartides
    const pos = Array.isArray(pr.poster) && pr.poster[0] && pr.poster[0].id;
    const ok = (inc.canco && pr.canco && pr.canco.id === fid) || (pos && pos === fid) || (await refs()).some(x => x.img === fid);
    if (!fid || !ok) return j({ error: "no" }, 404);
    const rr = await archivo("archivo/" + fid, "GET", request, env, j), h = new Headers(rr.headers); h.set("cache-control", "private, max-age=600");
    return new Response(rr.body, { status: rr.status, headers: h });
  }
  if (acc === "msg" && m === "POST") {
    const b = await request.json().catch(() => ({})), text = String(b.text || "").trim().slice(0, 3000), nom = String(b.nom || "").trim().slice(0, 80);
    if (!text && !b.ok) return j({ error: "buit" }, 400);
    const id = "artmsg:" + pid.slice(9), o = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(), d = o ? JSON.parse(o.data) : { l: [] };
    const l = Array.isArray(d.l) ? d.l : []; if (l.filter(x => Date.now() - Date.parse(x.d) < 3600e3).length >= 30) return j({ error: "massa" }, 429);
    l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d: new Date().toISOString(), nom, text, ok: b.ok ? 1 : 0 }); d.l = l.slice(-300); d.proyecto = pid;
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(id, JSON.stringify(d), Date.now()).run();
    return j({ ok: 1 });
  }
  if (acc || m !== "GET") return j({ error: "no" }, 404);
  const avui = new Date(Date.now() + 36e5).toISOString().slice(0, 10), out = { titol: pr.titulo || "", any: pr.anio || "" };
  if (Array.isArray(pr.poster) && pr.poster[0] && pr.poster[0].id) out.poster = pr.poster[0].id; // cartell del projecte
  if (inc.dates) {
    const l = (Array.isArray(pr.cal) ? pr.cal : []).filter(c => c && c.data && ART_DATES.includes(c.tipus)).map(c => ({ tipus: c.tipus, titol: c.titol || "", data: c.data, fi: c.fi || "", hora: c.fi > c.data ? "" : c.hora || "", lloc: c.lloc || "" }));
    if (inc.reunions !== 0) (await docs("reunion")).filter(x => x.proyecto === pid && x.fecha).forEach(x => l.push({ tipus: "Reunió", titol: "", data: x.fecha, hora: x.hora || "", lloc: x.lugar || "" }));
    (await docs("pdr")).filter(x => x.proyecto === pid).forEach(x => (x.dias || []).forEach((d, i) => d.fecha && l.push({ tipus: "Rodatge", titol: "", jor: i + 1, data: d.fecha, hora: "", lloc: d.lugar || "" })));
    const vist = new Set(); out.dates = l.filter(x => (x.fi || x.data) >= avui).sort((x, y) => x.data.localeCompare(y.data) || (x.hora || "").localeCompare(y.hora || "")).filter(x => { const k = x.tipus + x.data + x.hora; if (vist.has(k)) return false; vist.add(k); return true });
  }
  if (inc.refs) out.refs = await refs();
  if (inc.canco && pr.canco && pr.canco.id) out.canco = { id: pr.canco.id, nom: pr.canco.nom || "", dur: pr.canco.dur || 0, ones: pr.canco.ones || [] };
  if (inc.brief && pr.brief) {
    const aj = await db.prepare("SELECT data FROM docs WHERE id='ajust:brief'").first(), preg = aj && Array.isArray(JSON.parse(aj.data).preg) ? JSON.parse(aj.data).preg : Array.isArray(a.preg) ? a.preg : null; // a.preg: còpia de les preguntes que desa el hub
    const t = Object.fromEntries((preg || []).map(x => [x.id, x.t]));
    out.brief = Object.entries(pr.brief).filter(([k, v]) => k !== "presu" && String(v || "").trim() && (!preg || t[k]) && !/pressupost|presupuesto|budget|\bfee\b|cach[eé]|diners|dinero/i.test(t[k] || "")).map(([k, v]) => ({ id: k, t: t[k] || "", r: String(v) }));
    if (preg) out.brief.sort((x, y) => preg.findIndex(z => z.id === x.id) - preg.findIndex(z => z.id === y.id));
  }
  if (inc.notes) out.notes = (pr.notes || []).filter(n => n && n.art && String(n.text || "").trim()).map(n => ({ titol: String(n.titol || ""), data: n.reunio ? String(n.data || "") : "", text: String(n.text) }));
  { const tr = await db.prepare("SELECT data FROM docs WHERE id=?1").bind("trt:" + pid.slice(9)).first(), tt = tr && JSON.parse(tr.data); if (tt && tt.actiu && tt.tok) out.treatment = { tok: tt.tok, pw: tt.pw ? (tt.pw === a.pw ? 1 : 2) : 0 } } // el treatment publicat (pw: 1 = la mateixa contrasenya, 2 = una altra)
  if (inc.dossier && a.deck) { const d = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(a.deck).first(), c = d && JSON.parse(d.data).compartir; if (c && c.actiu && c.token) out.dossier = { token: c.token, titol: JSON.parse(d.data).titulo || "Dossier", pw: c.pw === a.pw ? 1 : 0 } }
  return j(out);
}

// ---------- Treatment d'un videoclip o d'un espot (/t/<token>) ----------
// Doc trt:<id> amb {tok, actiu, pw, …} (trtd.js). Dades preparades per TRTD.build: els blocs de la cançó surten de les marques i
// els fragments del projecte en aquest moment. Arxius: només els que surten al treatment (TRTD.arxius).
async function treatment(p, m, request, env, db, j) {
  const T = globalThis.TRTD, [, , token, acc, fid] = p.split("/"), pw = new URL(request.url).searchParams.get("pw") || "";
  if (!(m === "GET" || (m === "POST" && acc === "msg")) || !/^[a-z0-9]{12,32}$/.test(token || "")) return j({ error: "no" }, 404);
  const r = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'trt:%' AND data LIKE ?1").bind('%"tok":"' + token + '"%').first();
  const t = r && JSON.parse(r.data);
  if (!t || !t.actiu || t.tok !== token) return j({ error: "no" }, 404);
  const pr = t.proyecto ? await db.prepare("SELECT data FROM docs WHERE id=?1").bind(t.proyecto).first() : null, pd = pr ? JSON.parse(pr.data) : null;
  if (!pd || !["Videoclip", "Publicitat"].includes(pd.categoria)) return j({ error: "no" }, 404); // si s'esborra el projecte (o canvia de tipus), l'enllaç deixa de funcionar
  if (t.pw && t.pw !== pw) { if (pw) await new Promise(r => setTimeout(r, 1200)); return j({ error: "pw", lang: T.LBL[t.lang] ? t.lang : "es" }, 401) } // l'idioma, per a la pantalla de la contrasenya
  const aj = await db.prepare("SELECT data FROM docs WHERE id='ajust:trtestils'").first(), fonts = aj ? (JSON.parse(aj.data).fonts || []) : [];
  if (acc === "arxiu") {
    if (!fid || !T.arxius(t, pd, fonts).has(fid)) return j({ error: "no" }, 404);
    const rr = await archivo("archivo/" + fid, "GET", request, env, j), h = new Headers(rr.headers); h.set("cache-control", "private, max-age=600"); // si es desactiva l'enllaç, deixa de veure's aviat
    return new Response(rr.body, { status: rr.status, headers: h });
  }
  const suf = r.id.slice(4), desa = (id, d) => db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(id, JSON.stringify(d), Date.now()).run();
  // respostes de l'artista o del client (només si Pablo ho ha deixat a «Compartir»): doc trtmsg:<id> {l:[{id, d, nom, tipus vot|com, prop, bloc, text}]}
  if (acc === "msg") {
    if (!t.coment) return j({ error: "no" }, 403);
    const b = await request.json().catch(() => ({})), tipus = b.tipus === "vot" ? "vot" : "com", text = String(b.text || "").trim().slice(0, 3000), nom = String(b.nom || "").trim().slice(0, 80);
    if (tipus === "com" && !text) return j({ error: "buit" }, 400);
    const id = "trtmsg:" + suf, o = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(), d = o ? JSON.parse(o.data) : { l: [] }, l = Array.isArray(d.l) ? d.l : [];
    if (l.filter(x => Date.now() - Date.parse(x.d) < 3600e3).length >= 30) return j({ error: "massa" }, 429);
    l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d: new Date().toISOString(), nom, tipus, prop: String(b.prop || "").slice(0, 8), bloc: String(b.bloc || "").slice(0, 8), text });
    d.l = l.slice(-300); d.proyecto = t.proyecto; await desa(id, d);
    return j({ ok: 1 });
  }
  if (acc) return j({ error: "no" }, 404);
  // cops que s'ha obert (Pablo, amb la sessió del hub, no compta): doc trtvis:<id> {n, primer, ultim}
  if (!/(?:^|;\s*)hub=/.test(request.headers.get("cookie") || "")) { const id = "trtvis:" + suf, o = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(), v = o ? JSON.parse(o.data) : { n: 0 }, ara = new Date().toISOString(); v.n = (v.n || 0) + 1; v.primer = v.primer || ara; v.ultim = ara; v.proyecto = t.proyecto; await desa(id, v) }
  const q = pw ? "?pw=" + encodeURIComponent(pw) : "", url = id => "/api/public/trt/" + token + "/arxiu/" + encodeURIComponent(id) + q;
  return new Response(JSON.stringify(T.build(t, pd, { url, fonts })), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

// ---------- Correu (Gmail, a través del pont d'Apps Script de pablo.anarte.film@gmail.com) ----------
// L'adreça del pont i la clau es guarden a D1 (id "secret:correu"), que mai surt cap al navegador.
async function correu(accio, m, request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:correu'").first(), cfg = r ? JSON.parse(r.data) : null;
  if (accio === "config") {
    if (m === "GET") return j({ connectat: !!(cfg && cfg.url && cfg.clau) });
    if (m === "DELETE") { await db.prepare("DELETE FROM docs WHERE id='secret:correu'").run(); return j({ ok: 1 }) }
    const { url, clau } = await request.json();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || "")) return j({ error: "L'adreça ha de ser la de l'aplicació web d'Apps Script (acaba en /exec)." }, 400);
    const prova = await pont({ url, clau }, { accio: "programats" });
    if (prova.error) return j({ error: prova.error === "clau" ? "La clau no coincideix amb la del pont." : "El pont no respon: " + prova.error }, 400);
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:correu',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify({ url, clau }), Date.now()).run();
    return j({ ok: 1 });
  }
  if (!cfg) return j({ error: "config" }, 503);
  if (!["llista", "fil", "programats", "envia", "cancela", "resum", "copia", "festivals", "calendari", "vigila", "diari", "full", "agenda"].includes(accio)) return j({ error: "no" }, 404);
  // el que envia o cancel·la només per POST amb JSON (un enllaç o un formulari d'una altra web no ho pot fer)
  if (["envia", "cancela", "resum", "copia", "calendari", "vigila", "diari", "full"].includes(accio) && (m !== "POST" || (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() !== "application/json")) return j({ error: "no" }, 405);
  const q = m === "GET" ? Object.fromEntries(new URL(request.url).searchParams) : await request.json();
  const { clau, ...o } = await pont(cfg, { ...q, accio }); // la clau no surt mai cap al navegador
  return j(o, o.error ? (o.error === "clau" ? 409 : 502) : 200); // 401 faria tornar a demanar la contrasenya del hub
}
async function pont(cfg, q) {
  try {
    const r = await fetch(cfg.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...q, clau: cfg.clau }), redirect: "follow" });
    const t = await r.text();
    try { return JSON.parse(t) } catch (e) { return { error: /<html|<!DOCTYPE/i.test(t) ? "Google ha tornat una pàgina en lloc de dades: revisa que el pont estigui implementat per a «Qualsevol usuari»." : "resposta estranya" } }
  } catch (e) { return { error: "no puc connectar amb Google" } }
}

// ---------- Còpia de seguretat ----------
// GET: totes les dades (sense secrets) en un JSON. POST: restaura una còpia (afegeix o substitueix documents; no esborra res).
async function totesDades(db) {
  const { results } = await db.prepare("SELECT id,data,updated FROM docs WHERE id NOT LIKE 'secret:%'").all();
  // les contrasenyes dels enllaços públics dels dossiers no surten de la base de dades
  const net = (id, o) => { if (id.startsWith("deck:") && o.compartir) { const { pw, ...c } = o.compartir; o.compartir = { ...c, pw: pw ? "(oculta)" : "" } } return o };
  return { hub: "pablo-hub", versio: 1, data: new Date().toISOString(), docs: results.map(r => ({ id: r.id, data: net(r.id, JSON.parse(r.data)), updated: r.updated })) };
}
async function marcaCopia(db, on) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='ajust:copia'").first(), o = r ? JSON.parse(r.data) : {};
  o.ultima = new Date().toISOString(); o.on = on;
  await db.prepare("INSERT INTO docs(id,data,updated) VALUES('ajust:copia',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(o), Date.now()).run();
}
async function copia(m, request, db, j) {
  if (m === "GET") { const c = await totesDades(db); await marcaCopia(db, "descarregada"); return new Response(JSON.stringify(c), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="pablo-hub-${c.data.slice(0, 10)}.json"` } }) }
  if (m === "POST") {
    if ((request.headers.get("content-type") || "").split(";")[0].trim() !== "application/json") return j({ error: "no" }, 405);
    const c = await request.json();
    if (c.hub !== "pablo-hub" || !Array.isArray(c.docs)) return j({ error: "Aquest arxiu no és una còpia del hub." }, 400);
    const ok = c.docs.filter(d => d && typeof d.id === "string" && /^[\w:-]+$/.test(d.id) && !d.id.toLowerCase().startsWith("secret:") && d.data && typeof d.data === "object" && !Array.isArray(d.data) && formaBona(d.id, d.data));
    // l'estat de compartir dels dossiers no es recupera de la còpia: es manté l'actual (o queda desactivat)
    for (const d of ok.filter(d => d.id.startsWith("deck:"))) { const r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(d.id).first(); const ara = r ? JSON.parse(r.data).compartir : null; if (ara) d.data.compartir = ara; else if (d.data.compartir) d.data.compartir = { ...d.data.compartir, actiu: false, pw: "" } }
    for (let i = 0; i < ok.length; i += 50) await db.batch(ok.slice(i, i + 50).map(d => db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(d.id, JSON.stringify(d.data), Date.now())));
    return j({ ok: 1, n: ok.length, descartats: c.docs.length - ok.length });
  }
  return j({ error: "no" }, 405);
}
// Comprova que els documents amb llistes internes (plans, guions, dossiers) tinguin la forma que el hub espera
function formaBona(id, o) {
  const obj = x => x && typeof x === "object" && !Array.isArray(x), llista = (l, f) => Array.isArray(l) && l.every(x => obj(x) && (!f || f(x)));
  if (id.startsWith("pdr:")) return llista(o.dias, d => llista(d.filas));
  if (id.startsWith("gt:")) return llista(o.escenas, e => e.planos === undefined || llista(e.planos));
  if (id.startsWith("deck:")) return llista(o.slides);
  if (id.startsWith("desg:")) return llista(o.escenes);
  return true;
}
// El pont de Google (el mateix del correu) demana la còpia cada setmana i la desa al Drive de Pablo.
async function pontCopia(request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:correu'").first(), cfg = r ? JSON.parse(r.data) : null;
  const clau = request.headers.get("x-clau") || "";
  if (!cfg || !cfg.clau || clau.length !== cfg.clau.length || !igual(clau, cfg.clau)) return j({ error: "no" }, 403);
  const c = await totesDades(db); await marcaCopia(db, "drive"); return j(c);
}
// Sincronització amb Google Calendar, feta pel pont de Google cada 10 minuts (o des de Configuració).
// Crida 1 (cos buit): el pont rep els esdeveniments del hub i els uid que ja hi havia a Google l'última vegada.
// Crida 2: el pont envia el que s'ha canviat, creat o esborrat a Google; el hub ho aplica i desa els uid vistos.
async function pontCal(request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:correu'").first(), cfg = r ? JSON.parse(r.data) : null;
  const clau = request.headers.get("x-clau") || "";
  if (!cfg || !cfg.clau || clau.length !== cfg.clau.length || !igual(clau, cfg.clau)) return j({ error: "no" }, 403);
  const b = await request.json().catch(() => ({})) || {};
  const get = async id => { const x = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(); return x ? JSON.parse(x.data) : null };
  const put = (id, o) => db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(id, JSON.stringify(o), Date.now()).run();
  const st = (await get("ajust:gcal")) || {};
  const iso = d => /^\d{8}$/.test(d || "") ? d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6, 8) : "";
  const hm = h => /^\d{2}:\d{2}$/.test(h || "") ? h : "";
  const suma = (h, min) => { if (!hm(h) || !(min > 0)) return ""; const t = (+h.slice(0, 2) * 60 + +h.slice(3, 5) + min) % 1440; return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0") };
  const treu = (t, pre) => String(t || "").replace(pre, "").trim();
  const fets = [], creats = [];
  if (Array.isArray(b.canvis)) for (const c of b.canvis.slice(0, 300)) {
    const u = String(c.uid || ""), d = iso(c.d); if (!d) continue;
    try {
      let m;
      if ((m = u.match(/^(tarea:[\w-]+)$/))) { const o = await get(m[1]); if (!o) continue; o.fecha = d; if (c.titol) o.titulo = treu(c.titol, /^☐\s*/).slice(0, 300); if (c.desc !== undefined) o.notas = String(c.desc).slice(0, 5000); await put(m[1], o) }
      else if ((m = u.match(/^(reunion:[\w-]+)$/))) { const o = await get(m[1]); if (!o) continue; o.fecha = d; o.hora = hm(c.hora); o.durada = c.durada > 0 && c.durada < 1440 ? Math.round(c.durada) : 60; if (c.titol) o.titulo = treu(c.titol, /^Reunió:\s*/).slice(0, 300); if (c.lloc !== undefined) o.lugar = String(c.lloc).slice(0, 300); if (c.desc !== undefined) o.apuntes = String(c.desc).slice(0, 5000); await put(m[1], o) }
      else if ((m = u.match(/^(convocatoria:[\w-]+)-(l|e)$/))) { const o = await get(m[1]); if (!o) continue; o[m[2] === "l" ? "limite" : "evento"] = d; await put(m[1], o) }
      else if ((m = u.match(/^(pdr:[\w-]+)-(\d+)$/))) { const o = await get(m[1]); if (!o || !Array.isArray(o.dias) || !o.dias[+m[2]]) continue; o.dias[+m[2]].fecha = d; await put(m[1], o) }
      else if ((m = u.match(/^(curs:[\w-]+)-([\w-]+)$/))) { const o = await get(m[1]); const x = o && Array.isArray(o.setmanes) && o.setmanes.find((y, i) => y && (y.id || String(i)) === m[2]); if (!x) continue; x.data = d; x.hora = hm(c.hora); x.horafi = suma(c.hora, c.durada); if (c.desc !== undefined) x.notes = String(c.desc).slice(0, 5000); await put(m[1], o) }
      else if ((m = u.match(/^(proyecto:[\w-]+)-c-([\w-]+)$/))) { const o = await get(m[1]); const x = o && Array.isArray(o.cal) && o.cal.find(y => y && y.id === m[2]); if (!x) continue; x.data = d; x.fi = !hm(c.hora) && iso(c.fi) > d ? iso(c.fi) : ""; if (hm(c.hora) || !x.fi) { x.hora = hm(c.hora); x.horafi = suma(c.hora, c.durada) } if (c.lloc !== undefined) x.lloc = String(c.lloc || "").slice(0, 300); if (c.desc !== undefined) x.notes = String(c.desc).slice(0, 5000); await put(m[1], o) }
      else if ((m = u.match(/^(event:[\w-]+)$/))) { const o = await get(m[1]); if (!o) continue; o.data = d; o.fi = !hm(c.hora) && iso(c.fi) > d ? iso(c.fi) : ""; if (hm(c.hora) || !o.fi) { o.hora = hm(c.hora); o.horafi = suma(c.hora, c.durada) } if (c.titol) o.titulo = String(c.titol).replace(new RegExp("^" + String(o.tipus || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\s*"), "").trim().slice(0, 300); if (c.lloc !== undefined) o.lloc = String(c.lloc || "").slice(0, 300); if (c.desc !== undefined) o.notes = String(c.desc).slice(0, 5000); await put(m[1], o) }
      else if ((m = u.match(/^(feina:[\w-]+)$/))) { const o = await get(m[1]); if (!o) continue; o.ini = d; o.fin = iso(c.fi) || ""; await put(m[1], o) }
      else continue;
      fets.push(u);
    } catch (e) { }
  }
  if (Array.isArray(b.esborrats)) for (const u of b.esborrats.slice(0, 100)) {
    if (/^(reunion|event):[\w-]+$/.test(u)) await db.prepare("DELETE FROM docs WHERE id=?1").bind(u).run();
    else if (/^tarea:[\w-]+$/.test(u)) { const o = await get(u); if (o) { o.hecha = true; await put(u, o) } }
  }
  // esdeveniments creats directament al calendari de Google: amb hora → reunió; de dia sencer → tasca
  if (Array.isArray(b.nous)) for (const n of b.nous.slice(0, 50)) {
    const d = iso(n.d); if (!d) { creats.push(""); continue }
    const gid = String(n.gid || "").slice(0, 300);
    // si ja s'havia creat (la resposta anterior es va perdre), es torna el mateix
    if (gid) { const ja = await db.prepare("SELECT id FROM docs WHERE (id LIKE 'reunion:%' OR id LIKE 'tarea:%') AND json_extract(data,'$.gcal')=?1").bind(gid).first(); if (ja) { creats.push(ja.id); continue } }
    const id = (hm(n.hora) ? "reunion:" : "tarea:") + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const titol = String(n.titol || "").slice(0, 300), desc = String(n.desc || "").slice(0, 5000), lloc = String(n.lloc || "").slice(0, 300);
    await put(id, hm(n.hora) ? { titulo: titol, fecha: d, hora: n.hora, durada: n.durada > 0 && n.durada < 1440 ? Math.round(n.durada) : 60, lugar: lloc, apuntes: desc, gcal: gid } : { titulo: titol, fecha: d, notas: [desc, lloc].filter(Boolean).join("\n"), gcal: gid });
    creats.push(id);
  }
  if (Array.isArray(b.vistos)) { st.vistos = b.vistos.filter(x => typeof x === "string" && x.length < 200).slice(0, 3000); st.ultima = Date.now(); await put("ajust:gcal", st) }
  const avui = new Date(), lim = (n) => new Date(avui.getTime() + n * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const ev = (await esdeveniments(db)).filter(e => (/^\d{4}-\d{2}-\d{2}$/.test(e.fi || "") && e.fi.replace(/-/g, "") > e.d ? e.fi.replace(/-/g, "") : e.d) >= lim(-62) && e.d <= lim(1827)).map(e => ({ ...e, esb: /^(tarea|reunion|event):/.test(e.uid) }));
  return j({ ev, vistos: st.vistos || [], fets, creats });
}
// «Referència al hub»: projectes que no estan acabats (els meus primer) i la referència nova (doc ref:).
// Fotos i vídeos arriben tal qual (pot ser HEIC): es desen com a `pend` i el hub els processa en obrir Referències
// (còpia lleugera JPEG, fotograma del vídeo i original al Drive, com si s'haguessin pujat des del hub).
const REF_BIB = "Només a la biblioteca";
async function projRefs(db) {
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'proyecto:%'").all();
  const meu = d => { const r = [].concat(d.rol || []); return !r.length || r.some(x => /direcci|gui/i.test(x)) };
  return results.map(x => { try { const d = JSON.parse(x.data); return { id: x.id, t: String(d.titulo || "").trim(), d } } catch (e) { return null } })
    .filter(p => p && p.t && p.d.estado !== "Acabat").sort((a, b) => (meu(b.d) - meu(a.d)) || ((a.d.ord ?? 1e9) - (b.d.ord ?? 1e9)) || a.t.localeCompare(b.t));
}
async function refDrecera(q, request, db, env, txt, u) {
  let pn = String(q.get("p") || ""), pr = null, proyectos = [], on = "la biblioteca";
  const triaP = async () => { pn = pn.trim().toLowerCase(); pr = pn && pn !== REF_BIB.toLowerCase() ? (await projRefs(db)).find(p => p.t.toLowerCase() === pn) || null : null; proyectos = pr ? [pr.id] : []; on = pr ? pr.t : "la biblioteca" };
  await triaP(); const avui = diaMadrid();
  const nou = async d => { await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind("ref:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify({ data: avui, tags: [], proyectos, ...d }), Date.now()).run() };
  let text = String(u || "");
  if (request.method === "POST") {
    const buf = await request.arrayBuffer(), cap = new Uint8Array(buf, 0, Math.min(16, buf.byteLength)), ascii = String.fromCharCode(...cap);
    let tipo = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!/^(video|image)\//.test(tipo)) tipo = /ftypqt/.test(ascii) ? "video/quicktime" : /ftyp(hei|mif|avif)/.test(ascii) ? "image/heic" : /ftyp/.test(ascii) ? "video/mp4" : cap[0] === 0xff && cap[1] === 0xd8 ? "image/jpeg" : cap[0] === 0x89 && cap[1] === 0x50 ? "image/png" : /^RIFF/.test(ascii) && /WEBP/.test(String.fromCharCode(...new Uint8Array(buf, 0, Math.min(16, buf.byteLength)))) ? "image/webp" : "";
    if (tipo) {
      const mx = env.FITXERS ? MAXR2 : MAXKV; if (buf.byteLength > mx) return txt("L'arxiu fa " + (buf.byteLength / 1048576).toFixed(0) + " MB i el màxim és " + Math.round(mx / 1048576) + ". A la drecera, «Codificar contenido multimedia» a 720p.", 413);
      const video = /^video\//.test(tipo), ext = { "video/quicktime": "mov", "video/mp4": "mp4", "image/heic": "heic", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[tipo] || "bin";
      const hora = new Date().toLocaleTimeString("ca-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }), dm = avuiFmt();
      const nom = (video ? "video-" : "foto-") + dm.replace("/", "-") + "-" + hora.replace(":", "") + "." + ext, aid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await desaArxiu(env, aid, buf, { nombre: nom, tipo, size: buf.byteLength });
      await nou({ titulo: String(q.get("t") || "").trim().slice(0, 140) || (video ? "Vídeo" : "Foto") + " · " + dm, nom, tipus: video ? "Vídeo" : "Foto", pend: { id: aid, tipo, nom, size: buf.byteLength } });
      return txt("✓ Afegida a " + on);
    }
    if (buf.byteLength && buf.byteLength < 20000) { const b = new TextDecoder().decode(buf); try { const o = JSON.parse(b); text = String(o.u || o.url || ""); if (o.p) { pn = String(o.p); await triaP() } } catch (e) { text = b } }
  }
  for (let i = 0; i < 2; i++) { try { const d = decodeURIComponent(text); if (d === text) break; text = d } catch (e) { break } }
  const mu = text.match(/https?:\/\/[^\s<>"]+/); if (!mu) return txt("No ha arribat cap enllaç, foto ni vídeo." + (text ? " He rebut: " + text.slice(0, 160) : ""), 400);
  const url = mu[0].replace(/[).,;»”']+$/, ""), nota = text.replace(mu[0], "").trim().slice(0, 500);
  // ja hi és (mateix enllaç sense paràmetres de seguiment): només s'afegeix al projecte
  const clau = x => String(x || "").replace(/#.*$/, "").replace(/[?&](utm_\w+|usp|igsh|igshid|si|fbclid|img_index)=[^&]*/g, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.|m\.)?/i, "").toLowerCase();
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'ref:%'").all();
  for (const x of results) { let d; try { d = JSON.parse(x.data) } catch (e) { continue } if (clau(d.url || d.font) !== clau(url)) continue;
    if (pr && !(d.proyectos || []).includes(pr.id)) { d.proyectos = (d.proyectos || []).concat(pr.id); await db.prepare("UPDATE docs SET data=?1,updated=?2 WHERE id=?3").bind(JSON.stringify(d), Date.now(), x.id).run(); return txt("Ja era a la biblioteca: afegida a " + on) }
    return txt("Aquesta referència ja hi és.") }
  const h = new URL(url).hostname.replace(/^(www|m)\./, ""), yt = (url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || [])[1], vm = (url.match(/vimeo\.com\/(?:video\/)?(\d+)/) || [])[1];
  const plat = yt ? "YouTube" : vm ? "Vimeo" : /instagram\.com$/.test(h) ? "Instagram" : /tiktok\.com$/.test(h) ? "TikTok" : /pinterest\.|pin\.it$/.test(h) ? "Pinterest" : /^(drive|docs)\.google\.com$/.test(h) ? "Drive" : "Web";
  let meta = {}; try { meta = await paginaMeta(new URL(url), o => o) } catch (e) { }
  const th = meta.thumb || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : ""); let img = "";
  if (th) try { const r = await fetch(th, { headers: { "user-agent": "facebookexternalhit/1.1" } }); const ct = r.headers.get("content-type") || ""; if (r.ok && /^image\//.test(ct)) { const b = await r.arrayBuffer(); if (b.byteLength && b.byteLength < 15 * 1048576) { img = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await desaArxiu(env, img, b, { nombre: "miniatura.jpg", tipo: ct.split(";")[0], size: b.byteLength }) } } } catch (e) { img = "" }
  const titulo = String(meta.titol || "").slice(0, 140) || (plat !== "Web" ? plat : h);
  await nou({ titulo, url, plat, tipus: yt || vm ? "Vídeo" : "Enllaç", ...(img ? { img } : {}), ...(nota ? { nota } : {}) });
  return txt("✓ Afegida a " + on + ": " + titulo);
}
// Drecera de l'iPhone: des d'un perfil d'Instagram, Compartir → «Contactat al hub». Enllaç secret a secret:drecera.
async function dreceraCfg(m, request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:drecera'").first();
  let tok = r ? JSON.parse(r.data).token : "";
  if (!tok || m === "POST") {
    tok = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, "0")).join("");
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:drecera',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify({ token: tok }), Date.now()).run();
  }
  return j({ url: new URL(request.url).origin + "/api/drecera/" + tok + "?u=" });
}
async function drecera(t, request, db, env) {
  // al navegador (drecera amb «Abrir URL»): una pantalla senzilla; a «Obtener contenido de URL»: text per a la notificació
  const html = /text\/html/.test(request.headers.get("accept") || "");
  const txt = (s, st = 200) => html
    ? new Response(`<!doctype html><html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PABLO</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:Helvetica,Arial,sans-serif;background:#fff;color:#000;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:26px;line-height:1.3;margin:0 0 12px}p{color:#8e8e93;font-size:16px;margin:0}</style></head><body><div><h1>${s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</h1><p>${st === 200 ? "Ja pots tornar a Instagram." : ""}</p></div></body></html>`, { status: st, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } })
    : new Response(s, { status: st, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:drecera'").first(); if (!r) return txt("no", 404);
  const tok = JSON.parse(r.data).token; if (!tok || t.length !== tok.length || !igual(t, tok)) return txt("no", 404);
  const q = new URL(request.url).searchParams; let u = q.get("u") || "";
  // «Al Brainstorm» amb un vídeo o foto (Fotos → Compartir): POST ?f=1[&t=títol][&e=etiqueta], cos = l'arxiu → nota amb l'arxiu
  if (q.get("f") !== null && request.method === "POST") {
    const buf = await request.arrayBuffer(); if (!buf.byteLength) return txt("No ha arribat cap arxiu.", 400);
    const mx = env.FITXERS ? MAXR2 : MAXKV; if (buf.byteLength > mx) return txt("L'arxiu fa " + (buf.byteLength / 1048576).toFixed(0) + " MB i el màxim és " + Math.round(mx / 1048576) + ". A la drecera, posa «Codificar contenido multimedia» a 720p o 540p.", 413);
    const cap = new Uint8Array(buf, 0, Math.min(16, buf.byteLength)), ascii = String.fromCharCode(...cap);
    let tipo = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!/^(video|image|audio)\//.test(tipo)) tipo = /ftypqt/.test(ascii) ? "video/quicktime" : /ftyp(hei|mif|avif)/.test(ascii) ? "image/heic" : /ftyp/.test(ascii) ? "video/mp4" : cap[0] === 0xff && cap[1] === 0xd8 ? "image/jpeg" : cap[0] === 0x89 && cap[1] === 0x50 ? "image/png" : "application/octet-stream";
    const video = /^video\//.test(tipo), ext = { "video/quicktime": "mov", "video/mp4": "mp4", "image/heic": "heic", "image/jpeg": "jpg", "image/png": "png" }[tipo] || "bin";
    const hora = new Date().toLocaleTimeString("ca-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }), dm = avuiFmt();
    const nombre = (video ? "gravacio-" : "imatge-") + dm.replace("/", "-") + "-" + hora.replace(":", "") + "." + ext;
    const aid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await desaArxiu(env, aid, buf, { nombre, tipo, size: buf.byteLength });
    const titol = String(q.get("t") || "").trim().slice(0, 140) || (video ? "Gravació" : "Imatge") + " · " + dm + " " + hora;
    const d = { titulo: titol, fecha: diaMadrid(), texto: "", etiqueta: String(q.get("e") || "").slice(0, 40), archivos: [{ id: aid, nombre, tipo, size: buf.byteLength }] };
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind("idea:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify(d), Date.now()).run();
    return txt("✓ Al Brainstorm: " + titol);
  }
  // «Referència al hub» (Instagram, Fotos, Safari…: Compartir): ?rl=1 → projectes (un per línia); ?rf=1&p=<projecte> + enllaç (?u= o el cos) o l'arxiu al cos
  if (q.get("rl") !== null) return txt((await projRefs(db)).map(p => p.t).concat(REF_BIB).join("\n"));
  if (q.get("rf") !== null) return refDrecera(q, request, db, env, txt, u);
  if (request.method === "POST") { const b = await request.text(); try { const o = JSON.parse(b); u = o.u || o.url || u } catch (e) { u = b || u } }
  const avuiM = diaMadrid();
  // «Apunta al hub» (Siri): ?x=text → tasca per avui; si comença per «idea», va a Idees
  if (q.get("x") !== null) {
    let x = String(q.get("x") || "").trim().slice(0, 300); if (!x) return txt("No ha arribat cap text.", 400);
    const idea = /^idea[\s,:.-]+/i.test(x); x = x.replace(/^(idea|tasca)[\s,:.-]+/i, "").trim(); if (!x) return txt("No ha arribat cap text.", 400); x = x[0].toUpperCase() + x.slice(1);
    const id = (idea ? "idea:" : "tarea:") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(id, JSON.stringify(idea ? { titulo: x, fecha: avuiM, texto: "" } : { titulo: x, fecha: avuiM, hecha: false, proyecto: "" }), Date.now()).run();
    return txt(idea ? `✓ Idea apuntada: ${x}` : `✓ Tasca per avui: ${x}`);
  }
  // «Al Brainstorm» (des d'Instagram, TikTok, YouTube o qualsevol app: Compartir): ?b=enllaç (o text amb l'enllaç) [&t=etiqueta]
  if (q.get("b") !== null) {
    let v = String(q.get("b") || u || ""); try { v = decodeURIComponent(v) } catch (e) { }
    const mu = v.match(/https?:\/\/[^\s]+/); if (!mu) return txt("No ha arribat cap enllaç." + (v ? " He rebut: " + v.slice(0, 160) : ""), 400);
    const url = mu[0].replace(/[).,;»”']+$/, ""), nota = v.replace(mu[0], "").trim().slice(0, 500);
    const { results: is } = await db.prepare("SELECT data FROM docs WHERE id LIKE 'idea:%'").all();
    const clau = x => String(x || "").replace(/^https?:\/\/(www\.|m\.)?/i, "").replace(/[?#].*$/, "").replace(/\/$/, "");
    if (is.some(r => { try { const d = JSON.parse(r.data); return String(d.enlaces || "").split("\n").some(l => clau(l) === clau(url)) } catch (e) { return false } })) return txt("Aquest enllaç ja és al Brainstorm.");
    let meta = {}; try { meta = await paginaMeta(new URL(url), o => o) } catch (e) { }
    const h = new URL(url).hostname.replace(/^(www|m)\./, ""), plat = /instagram\.com$/.test(h) ? "Instagram" : /tiktok\.com$/.test(h) ? "TikTok" : /youtu/.test(h) ? "YouTube" : /vimeo\.com$/.test(h) ? "Vimeo" : "";
    const titol = String(meta.titol || "").slice(0, 140) || (plat ? "Enllaç d'" + plat : h);
    const d = { titulo: titol, fecha: avuiM, texto: [nota, url].filter(Boolean).join("\n"), enlaces: url, thumb: meta.thumb || "", plat, etiqueta: String(q.get("t") || "").slice(0, 40) };
    const id = "idea:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(id, JSON.stringify(d), Date.now()).run();
    return txt("✓ Al Brainstorm: " + titol);
  }
  // «Guardar visionat» (des de YouTube o Vimeo): ?v=enllaç
  if (q.get("v") !== null) {
    let v = String(q.get("v") || ""); try { v = decodeURIComponent(v) } catch (e) { }
    const mu = v.match(/https?:\/\/[^\s]+/); if (!mu || !/(youtube\.com|youtu\.be|vimeo\.com)/i.test(mu[0])) return txt("Ha de ser un enllaç de YouTube o Vimeo." + (v ? " He rebut: " + v.slice(0, 160) : ""), 400);
    const url = mu[0];
    const { results: vs } = await db.prepare("SELECT data FROM docs WHERE id LIKE 'visionat:%'").all();
    const idv = s => (s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || s.match(/vimeo\.com\/(?:video\/)?(\d+)/) || [])[1] || s;
    if (vs.some(r => { try { return idv(JSON.parse(r.data).url || "") === idv(url) } catch (e) { return false } })) return txt("Aquest vídeo ja és a Visionats.");
    let meta = {};
    try { const api = /vimeo/i.test(url) ? "https://vimeo.com/api/oembed.json?url=" : "https://www.youtube.com/oembed?format=json&url="; const rr = await fetch(api + encodeURIComponent(url)); if (rr.ok) meta = await rr.json() } catch (e) { }
    const yt = (url.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1];
    const d = { titulo: String(meta.title || "").slice(0, 200), url, autor: String(meta.author_name || "").slice(0, 120), thumb: meta.thumbnail_url || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : ""), durada: +meta.duration || 0, exercici: [], nivell: [], notas: "" };
    const id = "visionat:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(id, JSON.stringify(d), Date.now()).run();
    return txt(`✓ Guardat a Visionats${d.titulo ? ": " + d.titulo : ""}. Tria-li l'exercici al hub.`);
  }
  // el que arribi (també codificat, o enganxat a la resta de l'adreça si no ve dins de «u»)
  let tot = String(u) + " " + new URL(request.url).search;
  for (let i = 0; i < 3; i++) { try { const d = decodeURIComponent(tot); if (d === tot) break; tot = d } catch (e) { break } }
  u = String(u).trim();
  // perfil a partir de l'enllaç compartit (instagram.com/usuari?igsh=…, instagram.com/_u/usuari) o de @usuari
  const m = tot.match(/instagram\.com\/(?:_u\/)?(?!p\/|reel\/|reels\/|stories\/|explore\/|tv\/|share\/)([A-Za-z0-9._]{1,30})/i) || u.match(/^@?([A-Za-z0-9._]{1,30})$/);
  if (!m) return txt("No és un perfil d'Instagram. Comparteix-lo des del perfil (⋯ → «Compartir este perfil»)." + (u ? " He rebut: " + u.slice(0, 160) : " No ha arribat cap enllaç."), 400);
  const usr = m[1].toLowerCase(), norm = s => String(s || "").toLowerCase().replace(/^.*instagram\.com\//, "").replace(/[/?#].*$/, "").replace(/^@/, "").trim();
  const avui = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'c\\_%' ESCAPE '\\'").all();
  const tipus = ["Productora", "Artista", "Mànager"].includes(q.get("t")) ? q.get("t") : "";
  const resp = q.get("r") !== null; // «Ha respost al hub»: ?r=1&u=perfil
  let c = null;
  for (const x of results) { try { const o = JSON.parse(x.data); if (norm(o.ig) === usr) { c = { ...o, id: x.id }; break } } catch (e) { } }
  if (c && resp) {
    const ja = c.estado === "Ha respost"; c.estado = "Ha respost"; if (tipus && !c.tipo) c.tipo = tipus;
    if (!c.resp) c.resp = avui; // no esborrar el que hagi arribat per Instagram
    await db.prepare("UPDATE docs SET data=?1,updated=?2 WHERE id=?3").bind(JSON.stringify(c), Date.now(), c.id).run();
    return txt(ja ? `${c.nombre || "@" + usr} ja estava com a «Ha respost»` : `✓ ${c.nombre || "@" + usr}: ha respost`);
  }
  if (c) {
    const msgs = Array.isArray(c.msgs) ? c.msgs : [];
    if (!msgs.some(x => x && x.d === avui && x.v === "Instagram")) msgs.push({ d: avui, v: "Instagram", t: "" });
    c.msgs = msgs; if ((c.estado || "Pendent") === "Pendent") c.estado = "Contactat"; if (tipus && !c.tipo) c.tipo = tipus;
    await db.prepare("UPDATE docs SET data=?1,updated=?2 WHERE id=?3").bind(JSON.stringify(c), Date.now(), c.id).run();
    return txt(`✓ ${c.nombre || "@" + usr}: contactat avui`);
  }
  const id = "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const n = { id, nombre: "@" + usr, persona: "", tipo: tipus || "Artista", estado: resp ? "Ha respost" : "Contactat", motivos: [], email: "", ig: "@" + usr, tel: "", web: "", dir: "", man: "", manId: "", notas: "Afegit des de la drecera d'Instagram.", msgs: resp ? [] : [{ d: avui, v: "Instagram", t: "" }], ...(resp ? { resp: avui } : {}) };
  await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(id, JSON.stringify(n), Date.now()).run();
  return txt(resp ? `✓ @${usr} afegit a Contactes com a «Ha respost»` : `✓ @${usr} afegit a Contactes com a contactat avui`);
}
// ---------- enllaços públics d'arxius (material per als alumnes, resum diari) ----------
async function signa(db, id) {
  let r = await db.prepare("SELECT data FROM docs WHERE id='secret:arxius'").first(), k = r ? JSON.parse(r.data).k : "";
  if (!k) { k = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join(""); await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:arxius',?1,?2) ON CONFLICT(id) DO NOTHING").bind(JSON.stringify({ k }), Date.now()).run(); r = await db.prepare("SELECT data FROM docs WHERE id='secret:arxius'").first(); k = JSON.parse(r.data).k }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(k), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sg = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("arxiu:" + id));
  return [...new Uint8Array(sg)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}
async function clauPont(request, db) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:correu'").first(), cfg = r ? JSON.parse(r.data) : null, clau = request.headers.get("x-clau") || "";
  return !!(cfg && cfg.clau && clau.length === cfg.clau.length && igual(clau, cfg.clau));
}
const diaMadrid = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const sumaDies = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) };

// ---------- resum diari (el pont l'envia per correu cap a les 8:30): només el que és d'avui ----------
// El pont de Google el crida cada dia a les 8:30. Si hi ha algun aparell amb les notificacions activades, el resum hi va com a
// notificació i es contesta buit (així el pont no envia el correu); si no n'hi ha cap o no n'arriba cap, surt per correu com abans.
async function pontDiari(request, db, j) {
  if (!await clauPont(request, db)) return j({ error: "no" }, 403);
  const b = await request.json().catch(() => ({})) || {};
  const r = await resumAvui(db, new URL(request.url).origin, b.festivals);
  if (!r.buit && !b.correu) { const n = await enviaResum(db, r).catch(() => 0); if (n) return j({ buit: true, push: n }) }
  return j({ buit: r.buit, assumpte: r.assumpte, html: r.html });
}
// Resum d'avui: html (correu) i text curt (notificació)
async function resumAvui(db, base, festivals) {
  const b = { festivals };
  const avui = diaMadrid();
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'tarea:%' OR id LIKE 'reunion:%' OR id LIKE 'curs:%' OR id LIKE 'pdr:%' OR id LIKE 'feina:%' OR id LIKE 'convocatoria:%' OR id LIKE 'proyecto:%' OR id LIKE 'visionat:%' OR id LIKE 'event:%' OR id = 'ajust:vigila' OR id = 'ajust:objectius' OR id = 'fin:subs' OR substr(id,1,2)='c_'").all();
  const D = {}; for (const r of results) { try { const o = JSON.parse(r.data); o.id = r.id; const t = r.id.startsWith("c_") ? "c" : r.id.split(":")[0]; (D[t] = D[t] || []).push(o) } catch (e) { } }
  const L = t => D[t] || [], esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pn = id => (L("proyecto").find(x => x.id === id) || {}).titulo || "";
  const secs = [], txt = [];
  const net = h => String(h).replace(/<br\s*\/?>/gi, " · ").replace(/<\/span>/gi, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const sec = (t, files) => { if (files.length) txt.push([t, files.map(net)]); if (files.length) secs.push(`<h3 style="font-size:15px;margin:22px 0 8px">${esc(t)}</h3>` + files.map(f => `<div style="padding:6px 0;border-bottom:1px solid #eee">${f}</div>`).join("")) };
  // agenda d'avui, per hores
  const ag = [];
  L("reunion").filter(x => x.fecha === avui).forEach(x => ag.push([x.hora || "", `<b>Reunió: ${esc(x.titulo)}</b>${x.lugar ? " · " + esc(x.lugar) : ""}${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""}`]));
  for (const c of L("curs")) for (const s of (Array.isArray(c.setmanes) ? c.setmanes : [])) if (s && s.data === avui) {
    const mats = [];
    for (const a of (s.arxius || [])) mats.push(`<a href="${base}/api/public/arxiu/${a.id}/${await signa(db, a.id)}">${esc(a.nombre)}</a>`);
    for (const vid of (s.vis || [])) { const v = L("visionat").find(x => x.id === vid); if (v) mats.push(`<a href="${esc(v.url)}">${esc(v.titulo || "Visionat")}</a>`) }
    ag.push([s.hora || "", `<b>Classe: ${esc(c.titulo)}</b>${s.horafi ? ` · fins a les ${esc(s.horafi)}` : ""}${c.centre ? " · " + esc(c.centre) : ""}${s.tema ? `<br>${esc(s.tema)}` : ""}${mats.length ? `<br><span style="color:#666">Material:</span> ${mats.join(" · ")}` : ""}`]);
  }
  L("pdr").forEach(x => (x.dias || []).forEach((d, i) => { if (d && d.fecha === avui) ag.push([(String(d.calls || "").match(/\d{1,2}:\d{2}/) || [""])[0], `<b>Rodatge: ${esc(x.titulo || pn(x.proyecto) || "Pla de rodatge")}</b> · jornada ${i + 1}${d.calls ? " · " + esc(d.calls) : ""}`]) }));
  L("feina").filter(x => x.ini === avui && x.estado !== "Pressupostat").forEach(x => ag.push(["", `<b>Comença la feina: ${esc(x.titulo)}</b>${x.productora ? " · " + esc(x.productora) : ""}`]));
  L("convocatoria").filter(x => x.evento === avui && ["Seleccionat", "Premiat", "Presentat"].includes(x.estado)).forEach(x => ag.push(["", `<b>${x.tipo === "Lab / residència" ? "Lab o residència" : "Festival"}: ${esc(x.titulo)}</b>${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""}`]));
  L("proyecto").forEach(p => (Array.isArray(p.cal) ? p.cal : []).forEach(c => { if (c && c.data && (c.data === avui || (c.fi && c.data < avui && c.fi >= avui))) ag.push([c.hora || "", `<b>${esc(c.tipus || "Data")}: ${esc(p.titulo || "")}</b>${c.titol ? " · " + esc(c.titol) : ""}${c.horafi ? ` · fins a les ${esc(c.horafi)}` : ""}${c.lloc ? " · " + esc(c.lloc) : ""}`]) }));
  L("event").forEach(x => { if (x.data && (x.data === avui || (x.fi && x.data < avui && x.fi >= avui))) ag.push([x.fi > x.data ? "" : x.hora || "", `<b>${esc(x.titulo || x.tipus || "Esdeveniment")}</b>${x.personal ? " · Personal" : ""}${x.horafi && !(x.fi > x.data) ? ` · fins a les ${esc(x.horafi)}` : ""}${x.lloc ? " · " + esc(x.lloc) : ""}`]) });
  sec("Agenda", ag.sort((a, b) => (a[0] || "99").localeCompare(b[0] || "99")).map(x => (x[0] ? `<span style="display:inline-block;min-width:52px;color:#666">${esc(x[0])}</span>` : "") + x[1]));
  sec("Tasques per avui", L("tarea").filter(x => !x.hecha && x.fecha === avui).map(x => esc(x.titulo) + (x.proyecto ? ` <span style="color:#666">· ${esc(pn(x.proyecto))}</span>` : "")));
  // terminis: avui, i avisos a 2 i 7 dies
  const ter = [];
  L("convocatoria").filter(x => (!x.estado || x.estado === "Per presentar") && x.limite).forEach(x => {
    const n = x.limite === avui ? 0 : x.limite === sumaDies(avui, 2) ? 2 : x.limite === sumaDies(avui, 7) ? 7 : -1;
    if (n >= 0) ter.push(`<b>${esc(x.titulo)}</b>${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""} · ${n === 0 ? "<b style=\"color:#d70015\">el termini acaba avui</b>" : `falten ${n} dies (${esc(x.limite.split("-").reverse().join("/"))})`}`);
  });
  sec("Terminis", ter);
  // seguiments que toquen avui (7 dies sense resposta)
  const seg = L("c").filter(c => c.estado === "Contactat" && Array.isArray(c.msgs) && c.msgs.length > 0 && c.msgs.length < 3 && c.msgs[c.msgs.length - 1].d === sumaDies(avui, -7));
  sec("Toca fer seguiment", seg.map(c => `<b>${esc(c.nombre)}</b>${c.persona ? " · " + esc(c.persona) : ""} · li vas escriure fa 7 dies per ${esc(c.msgs[c.msgs.length - 1].v || "missatge")}`));
  // cobraments: fa 30 dies de la factura
  sec("Per reclamar", L("feina").filter(x => x.estado === "Facturat" && x.facturat && x.facturat <= sumaDies(avui, -30) && (x.facturat === sumaDies(avui, -30) || new Date(avui).getUTCDay() === 1)).map(x => `<b>${esc(x.titulo)}</b>${x.productora ? " · " + esc(x.productora) : ""} · factura ${esc(x.factura || "")} del ${esc(x.facturat.split("-").reverse().join("/"))}, encara per cobrar`));
  // convocatòries vigilades que han canviat avui
  const vg = (L("ajust").find(x => x.id === "ajust:vigila") || {}).llista || [];
  sec("Convocatòries amb novetats", vg.filter(x => x.canvi === avui).map(x => `<a href="${esc(x.url)}"><b>${esc(x.nom)}</b></a> ha canviat la seva pàgina`));
  // despeses fixes trimestrals o anuals: avís 7 dies abans i el dia abans
  const subs = ((L("fin").find(x => x.id === "fin:subs") || {}).l || []).filter(x => x && x.actiu !== false && /^\d{4}-\d\d-\d\d$/.test(x.data || "") && ["Trimestral", "Anual"].includes(x.per));
  const mesos = (d, m) => { const [a, mm, dd] = d.split("-").map(Number), t = a * 12 + mm - 1 + m, y = Math.floor(t / 12), mo = t % 12 + 1, mx = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return `${y}-${String(mo).padStart(2, "0")}-${String(Math.min(dd, mx)).padStart(2, "0")}` };
  const propera = x => { let d = x.data, k = 0; const pas = x.per === "Anual" ? 12 : 3; while (d < avui && k < 2400) { k += pas; d = mesos(x.data, k) } return d };
  sec("Renovacions", subs.map(x => [x, propera(x)]).filter(([, d]) => d === sumaDies(avui, 7) || d === sumaDies(avui, 1)).map(([x, d]) => `<b>${esc(x.nom)}</b> · ${esc(x.per.toLowerCase())}, ${esc((Math.abs(+String(x.import).replace(",", ".") || 0)).toLocaleString("ca-ES", { maximumFractionDigits: 2 }))} € · es cobra ${d === sumaDies(avui, 1) ? "<b>demà</b>" : "el " + esc(d.split("-").reverse().join("/"))}. Si no la vols, cancel·la-la abans.`));
  // els dilluns, la setmana sencera (de demà a diumenge)
  if (new Date(avui + "T12:00:00Z").getUTCDay() === 1) {
    const fi = sumaDies(avui, 6), dins = d => d && d > avui && d <= fi, dia = d => new Date(d + "T12:00:00Z").toLocaleDateString("ca-ES", { weekday: "short", day: "numeric", timeZone: "UTC" });
    const st = [];
    L("reunion").filter(x => dins(x.fecha)).forEach(x => st.push([x.fecha + (x.hora || ""), `${dia(x.fecha)}${x.hora ? " " + esc(x.hora) : ""} · Reunió: <b>${esc(x.titulo)}</b>${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""}`]));
    L("pdr").forEach(x => (x.dias || []).forEach((d, i) => { const h = (String(d && d.calls || "").match(/\d{1,2}:\d{2}/) || [""])[0]; if (d && dins(d.fecha)) st.push([d.fecha + h, `${dia(d.fecha)}${h ? " " + esc(h) : ""} · Rodatge: <b>${esc(x.titulo || pn(x.proyecto) || "Pla de rodatge")}</b>, jornada ${i + 1}`]) }));
    for (const c of L("curs")) for (const s2 of (Array.isArray(c.setmanes) ? c.setmanes : [])) if (s2 && dins(s2.data)) st.push([s2.data + (s2.hora || ""), `${dia(s2.data)}${s2.hora ? " " + esc(s2.hora) : ""} · Classe: <b>${esc(c.titulo)}</b>${s2.tema ? " · " + esc(s2.tema) : ""}`]);
    L("convocatoria").filter(x => (!x.estado || x.estado === "Per presentar") && dins(x.limite)).forEach(x => st.push([x.limite, `${dia(x.limite)} · Acaba el termini: <b>${esc(x.titulo)}</b>${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""}`]));
    L("feina").filter(x => dins(x.ini) && x.estado !== "Pressupostat").forEach(x => st.push([x.ini, `${dia(x.ini)} · Comença la feina: <b>${esc(x.titulo)}</b>${x.productora ? " · " + esc(x.productora) : ""}`]));
    L("convocatoria").filter(x => ["Seleccionat", "Premiat", "Presentat"].includes(x.estado) && dins(x.evento)).forEach(x => st.push([x.evento, `${dia(x.evento)} · ${x.tipo === "Lab / residència" ? "Lab o residència" : "Festival"}: <b>${esc(x.titulo)}</b>${x.proyecto ? " · " + esc(pn(x.proyecto)) : ""}`]));
    L("tarea").filter(x => !x.hecha && dins(x.fecha)).forEach(x => st.push([x.fecha, `${dia(x.fecha)} · ${esc(x.titulo)}${x.proyecto ? ` <span style="color:#666">· ${esc(pn(x.proyecto))}</span>` : ""}`]));
    L("proyecto").forEach(p => (Array.isArray(p.cal) ? p.cal : []).forEach(c => { if (c && dins(c.data)) st.push([c.data + (c.hora || ""), `${dia(c.data)}${c.hora ? " " + esc(c.hora) : ""} · ${esc(c.tipus || "Data")}: <b>${esc(p.titulo || "")}</b>${c.titol ? " · " + esc(c.titol) : ""}`]) }));
    L("event").forEach(x => { if (x && dins(x.data)) st.push([x.data + (x.hora || ""), `${dia(x.data)}${x.hora && !(x.fi > x.data) ? " " + esc(x.hora) : ""} · <b>${esc(x.titulo || x.tipus || "Esdeveniment")}</b>${x.personal ? " · Personal" : ""}`]) });
    sec("Aquesta setmana", st.sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]));
    const pend = L("c").filter(c => c.estado === "Contactat" && Array.isArray(c.msgs) && c.msgs.length > 0 && c.msgs.length < 3 && c.msgs[c.msgs.length - 1].d <= sumaDies(avui, -7)).length;
    const ret = L("tarea").filter(x => !x.hecha && x.fecha && x.fecha < avui).length;
    sec("Pendent", [pend && `${pend} ${pend === 1 ? "contacte espera" : "contactes esperen"} un seguiment`, ret && `${ret} ${ret === 1 ? "tasca endarrerida" : "tasques endarrerides"}`].filter(Boolean));
  }
  if (b.festivals > 0) sec("Festivals", [`${b.festivals} ${b.festivals === 1 ? "avís nou" : "avisos nous"} de FilmFreeway o Festhome. Obre Avui al hub per confirmar-los.`]);
  const nom = new Date().toLocaleDateString("ca-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;color:#000;max-width:600px;font-size:15px;line-height:1.5"><h2 style="font-size:22px;margin:0 0 4px">${esc(nom[0].toUpperCase() + nom.slice(1))}</h2>${secs.join("")}<p style="margin-top:26px"><a href="${base}" style="color:#000">Obrir el hub</a></p></div>`;
  const titol = nom[0].toUpperCase() + nom.slice(1);
  const cos = txt.map(([t, l]) => t === "Agenda" ? l.join("\n") : ({ "Tasques per avui": "Tasques" }[t] || t) + ": " + l.join(" · ")).join("\n");
  return { buit: !secs.length, assumpte: "Avui · " + nom, html, titol, cos, avui, base };
}
const enviaResum = async (db, r) => (await enviaPush(db, { titol: r.titol, cos: r.cos, url: r.base + "/", tag: "diari-" + r.avui })).n;

// ---------- Notificacions (Web Push) ----------
// Cada aparell (iPhone amb el hub com a app, Mac, ordinador) es dona d'alta des de Configuració → Notificacions.
// Claus VAPID: es creen soles la primera vegada (secret:vapid). Aparells: secret:push {l:[{id, endpoint, keys, nom, creat, ultim, error}]}.
// Per enviar qualsevol avís des del servidor: enviaPush(db, {titol, cos, url, tag}). Res passa per serveis de fora: s'envia directament
// al servei de notificacions d'Apple o Google, xifrat (RFC 8291) i signat (RFC 8292) amb WebCrypto.
async function push(acc, m, request, db, j) {
  const base = new URL(request.url).origin;
  if (acc === "clau" && m === "GET") return j({ clau: (await vapid(db)).pub });
  if (acc === "aparells" && m === "GET") return j({ aparells: (await pushLlegeix(db)).l.map(x => ({ id: x.id, nom: x.nom, creat: x.creat, ultim: x.ultim, error: x.error, fi: x.endpoint.slice(-12) })) });
  if (m !== "POST") return j({ error: "no" }, 405);
  const b = await request.json().catch(() => ({})) || {};
  if (acc === "aparells") { // alta o posada al dia (el mateix endpoint no es duplica)
    const s = b.sub || {}; if (!/^https:\/\//.test(s.endpoint || "") || !s.keys || !s.keys.p256dh || !s.keys.auth) return j({ error: "dades" }, 400);
    const d = await pushLlegeix(db); let x = d.l.find(y => y.endpoint === s.endpoint || (b.id && y.id === b.id) || (b.fi && y.endpoint === b.fi));
    if (!x) { x = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), creat: new Date().toISOString() }; d.l.push(x) }
    Object.assign(x, { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, nom: String(b.nom || x.nom || "Aparell").slice(0, 60) }); delete x.error;
    await pushDesa(db, d); return j({ ok: 1, id: x.id });
  }
  if (acc === "treu") { const d = await pushLlegeix(db); d.l = d.l.filter(y => y.id !== b.id && y.endpoint !== b.endpoint); await pushDesa(db, d); return j({ ok: 1 }) }
  if (acc === "prova") { const r = await enviaPush(db, { titol: "PABLO", cos: "Les notificacions funcionen. Cada matí t'arribarà aquí el resum del dia.", url: base + "/", tag: "prova" }, b.id); return j(r) }
  if (acc === "diari") { const r = await resumAvui(db, base, 0); if (r.buit) return j({ buit: true }); const p = await enviaPush(db, { titol: r.titol, cos: r.cos, url: base + "/", tag: "diari-" + r.avui }); return j(p) }
  return j({ error: "no" }, 404);
}
async function pushLlegeix(db) { const r = await db.prepare("SELECT data FROM docs WHERE id='secret:push'").first(); const d = r ? JSON.parse(r.data) : {}; d.l = Array.isArray(d.l) ? d.l : []; return d }
const pushDesa = (db, d) => db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:push',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(d), Date.now()).run();
const b64u = a => { let t = ""; for (const c of new Uint8Array(a)) t += String.fromCharCode(c); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
const deb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const uneix = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
async function vapid(db) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:vapid'").first(); if (r) return JSON.parse(r.data);
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const v = { pub: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
  await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:vapid',?1,?2) ON CONFLICT(id) DO NOTHING").bind(JSON.stringify(v), Date.now()).run();
  return JSON.parse((await db.prepare("SELECT data FROM docs WHERE id='secret:vapid'").first()).data); // si dues peticions les creen alhora, val la primera
}
async function vapidJwt(v, aud) {
  const te = new TextEncoder(), key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const cap = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))), cl = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 6 * 3600, sub: "mailto:pablo.anarte.film@gmail.com" })));
  return cap + "." + cl + "." + b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(cap + "." + cl)));
}
async function xifraPush(keys, text) { // aes128gcm (RFC 8188 + 8291), un sol registre
  const te = new TextEncoder(), ua = deb64u(keys.p256dh), auth = deb64u(keys.auth);
  const ef = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", ef.publicKey));
  const comu = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []) }, ef.privateKey, 256);
  const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
  const ikm = await hkdf(auth, new Uint8Array(comu), uneix(te.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), uneix(te.encode(text), new Uint8Array([2]))));
  const cap = new Uint8Array(21); cap.set(salt); new DataView(cap.buffer).setUint32(16, 4096); cap[20] = 65;
  return uneix(cap, asPub, ct);
}
// Envia un avís a tots els aparells (o només a «nomes», un id). Treu sols els que el servei diu que ja no existeixen.
async function enviaPush(db, msg, nomes) {
  const d = await pushLlegeix(db), l = d.l.filter(x => !nomes || x.id === nomes); if (!l.length) return { n: 0, total: 0 };
  const v = await vapid(db), te = new TextEncoder();
  let cos = String(msg.cos || ""), dades = "";
  for (;;) { dades = JSON.stringify({ titol: msg.titol || "PABLO", cos, url: msg.url || "/", tag: msg.tag || "" }); if (te.encode(dades).length <= 3000 || cos.length < 20) break; cos = cos.slice(0, Math.floor(cos.length * 0.85)).replace(/\s+\S*$/, "") + "…" } // màxim ~4 KB per notificació
  let n = 0; const morts = [], ara = new Date().toISOString();
  await Promise.all(l.map(async x => {
    try {
      const r = await fetch(x.endpoint, { method: "POST", body: await xifraPush(x.keys, dades), headers: { authorization: `vapid t=${await vapidJwt(v, new URL(x.endpoint).origin)}, k=${v.pub}`, "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(msg.ttl || 86400), urgency: msg.urgencia || "normal" } });
      if (r.status === 404 || r.status === 410) morts.push(x.id);
      else if (r.ok) { n++; x.ultim = ara; delete x.error }
      else x.error = (r.status + " " + (await r.text().catch(() => ""))).slice(0, 120);
    } catch (e) { x.error = String(e && e.message || e).slice(0, 120) }
  }));
  const d2 = await pushLlegeix(db); // es torna a llegir per no perdre un aparell donat d'alta mentrestant
  d2.l = d2.l.filter(y => !morts.includes(y.id)).map(y => { const x = l.find(z => z.id === y.id); return x ? { ...y, ultim: x.ultim, error: x.error } : y });
  await pushDesa(db, d2);
  return { n, total: l.length, treure: morts.length, errors: l.filter(x => x.error).map(x => x.nom + ": " + x.error) };
}

// ---------- vigilant de convocatòries: el pont revisa les pàgines un cop per setmana ----------
async function pontVigila(m, request, db, j) {
  if (!await clauPont(request, db)) return j({ error: "no" }, 403);
  const r = await db.prepare("SELECT data FROM docs WHERE id='ajust:vigila'").first(), v = r ? JSON.parse(r.data) : { llista: [] };
  if (m === "GET") return j({ llista: (v.llista || []).map(x => ({ id: x.id, url: x.url })) });
  const b = await request.json().catch(() => ({})) || {}, avui = diaMadrid();
  for (const x of (b.resultats || [])) {
    const e = (v.llista || []).find(y => y.id === x.id); if (!e) continue;
    e.revisat = avui;
    if (x.err) { e.error = String(x.err).slice(0, 120); continue }
    delete e.error;
    if (x.hash && e.hash && x.hash !== e.hash) { e.canvi = avui; e.vist = false }
    if (x.hash) e.hash = x.hash; if (x.extracte) e.extracte = String(x.extracte).slice(0, 600);
  }
  // es torna a llegir just abans de desar perquè no es perdi una pàgina afegida o treta mentre el pont revisava
  const r2 = await db.prepare("SELECT data FROM docs WHERE id='ajust:vigila'").first(), v2 = r2 ? JSON.parse(r2.data) : { llista: [] };
  v2.llista = (v2.llista || []).map(y => { const e = (v.llista || []).find(z => z.id === y.id && z.url === y.url); return e ? { ...y, revisat: e.revisat, error: e.error, hash: e.hash, canvi: e.canvi, vist: e.vist, extracte: e.extracte } : y });
  v2.id = "ajust:vigila";
  await db.prepare("INSERT INTO docs(id,data,updated) VALUES('ajust:vigila',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(v2), Date.now()).run();
  return j({ ok: 1 });
}
function igual(a, b) { let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0 }

// ---------- Calendari per subscriure's (iPhone, Google Calendar) ----------
async function calCfg(m, request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:ical'").first();
  let tok = r ? JSON.parse(r.data).token : "";
  if (!tok || m === "POST") { // POST = enllaç nou (l'antic deixa de funcionar)
    tok = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join("");
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:ical',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify({ token: tok }), Date.now()).run();
  }
  return j({ url: new URL(request.url).origin + "/api/ical/" + tok + ".ics" });
}
// Esdeveniments del hub per al calendari (iCal i Google Calendar). esb = es pot esborrar des de Google.
async function esdeveniments(db) {
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'tarea:%' OR id LIKE 'reunion:%' OR id LIKE 'convocatoria:%' OR id LIKE 'pdr:%' OR id LIKE 'feina:%' OR id LIKE 'proyecto:%' OR id LIKE 'curs:%' OR id LIKE 'event:%'").all();
  const D = results.map(x => ({ ...JSON.parse(x.data), id: x.id })), T = k => D.filter(x => x.id.startsWith(k + ":"));
  const proj = Object.fromEntries(T("proyecto").map(p => [p.id, p.titulo || ""]));
  const ev = [], dia = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s.replace(/-/g, "") : null;
  const add = (uid, d, titol, o = {}) => { if (!dia(d)) return; ev.push({ uid, d: dia(d), titol, ...o }) };
  T("tarea").filter(x => !x.hecha).forEach(x => add(x.id, x.fecha, "☐ " + (x.titulo || "Tasca"), { hora: x.hora, durada: /^\d\d:\d\d$/.test(x.hora || "") && /^\d\d:\d\d$/.test(x.horafi || "") && x.horafi > x.hora ? (+x.horafi.slice(0, 2) * 60 + +x.horafi.slice(3)) - (+x.hora.slice(0, 2) * 60 + +x.hora.slice(3)) : 30, desc: x.notas }));
  T("reunion").forEach(x => add(x.id, x.fecha, "Reunió: " + (x.titulo || ""), { hora: x.hora, durada: x.durada > 0 && x.durada < 1440 ? x.durada : 60, lloc: x.lugar, desc: x.apuntes }));
  T("convocatoria").forEach(x => { if (x.estado !== "Sense obrir") add(x.id + "-l", x.limite, "Límit: " + (x.titulo || ""), { desc: [x.web, x.notas].filter(Boolean).join("\n") }); if (x.evento) add(x.id + "-e", x.evento, (x.titulo || "Festival") + (x.lugar ? " (" + x.lugar + ")" : ""), {}) });
  T("pdr").forEach(x => (Array.isArray(x.dias) ? x.dias : []).forEach((d, i) => add(x.id + "-" + i, d.fecha, `Rodatge ${proj[x.proyecto] || x.titulo || ""} · jornada ${i + 1}`, { desc: d.calls })));
  T("curs").forEach(x => (Array.isArray(x.setmanes) ? x.setmanes : []).forEach((s, i) => s && add(x.id + "-" + (s.id || i), s.data, `Classe: ${x.titulo || ""}${s.tema ? " · " + s.tema : ""}`, { hora: s.hora, durada: /^\d\d:\d\d$/.test(s.hora || "") && /^\d\d:\d\d$/.test(s.horafi || "") && s.horafi > s.hora ? (+s.horafi.slice(0, 2) * 60 + +s.horafi.slice(3, 5)) - (+s.hora.slice(0, 2) * 60 + +s.hora.slice(3, 5)) : 60, lloc: x.centre, desc: s.notes })));
  T("feina").forEach(x => { add(x.id, x.ini, `${x.rol || "Feina"}: ${x.titulo || ""}`, { fi: x.fin, lloc: x.productora }) });
  // calendari del Resum de cada projecte: p.cal [{id, tipus, titol, data, fi, hora, horafi, lloc, notes}]
  T("proyecto").forEach(p => (Array.isArray(p.cal) ? p.cal : []).forEach(c => c && c.id && add(p.id + "-c-" + c.id, c.data, `${c.titol || c.tipus || "Data"}${p.titulo ? " · " + p.titulo : ""}`, { hora: c.fi > c.data ? "" : c.hora, durada: /^\d\d:\d\d$/.test(c.hora || "") && /^\d\d:\d\d$/.test(c.horafi || "") && c.horafi > c.hora ? (+c.horafi.slice(0, 2) * 60 + +c.horafi.slice(3)) - (+c.hora.slice(0, 2) * 60 + +c.hora.slice(3)) : 60, fi: c.fi, lloc: c.lloc, desc: c.notes })));
  // esdeveniments propis del calendari d'Avui (sense projecte o Personal): event: {titulo, tipus, data, fi, hora, horafi, lloc, notes, personal}
  T("event").forEach(x => add(x.id, x.data, x.personal || !x.tipus || x.tipus === "Altres" ? (x.titulo || "Esdeveniment") : `${x.tipus}: ${x.titulo || ""}`, { hora: x.fi > x.data ? "" : x.hora, durada: /^\d\d:\d\d$/.test(x.hora || "") && /^\d\d:\d\d$/.test(x.horafi || "") && x.horafi > x.hora ? (+x.horafi.slice(0, 2) * 60 + +x.horafi.slice(3)) - (+x.hora.slice(0, 2) * 60 + +x.hora.slice(3)) : 60, fi: x.fi, lloc: x.lloc, desc: x.notes }));
  return ev;
}
async function ical(t, db) {
  const no = () => new Response("not found", { status: 404 });
  const r = await db.prepare("SELECT data FROM docs WHERE id='secret:ical'").first(); if (!r) return no();
  const tok = JSON.parse(r.data).token; t = t.replace(/\.ics$/, "");
  if (!tok || t.length !== tok.length || !igual(t, tok)) return no();
  const ev = await esdeveniments(db);
  const esc = s => String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, m => "\\" + m);
  const ara = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const dia = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s.replace(/-/g, "") : null; // igual que a esdeveniments()
  const seg = d => { const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8) + 1)); return x.toISOString().slice(0, 10).replace(/-/g, "") };
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//pablo-hub//CA", "CALSCALE:GREGORIAN", "X-WR-CALNAME:PABLO hub", "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const e of ev) {
    L.push("BEGIN:VEVENT", "UID:" + e.uid + "@pablo-hub", "DTSTAMP:" + ara, "SUMMARY:" + esc(e.titol));
    if (e.hora && /^\d{1,2}:\d{2}$/.test(e.hora)) { const [h, mi] = e.hora.split(":").map(Number), fi = h * 60 + mi + (e.durada || 60), p2 = n => String(n).padStart(2, "0"); L.push(`DTSTART;TZID=Europe/Madrid:${e.d}T${p2(h)}${p2(mi)}00`, `DTEND;TZID=Europe/Madrid:${fi >= 1440 ? seg(e.d) : e.d}T${p2(Math.floor(fi / 60) % 24)}${p2(fi % 60)}00`) } // si acaba passada la mitjanit, l'endemà
    else L.push("DTSTART;VALUE=DATE:" + e.d, "DTEND;VALUE=DATE:" + seg(dia(e.fi) && dia(e.fi) >= e.d ? dia(e.fi) : e.d));
    if (e.lloc) L.push("LOCATION:" + esc(e.lloc)); if (e.desc) L.push("DESCRIPTION:" + esc(String(e.desc).slice(0, 1500)));
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  const plega = l => { const o = []; let x = l; while (new TextEncoder().encode(x).length > 74) { let n = 70; while (new TextEncoder().encode(x.slice(0, n)).length > 74) n--; o.push(x.slice(0, n)); x = " " + x.slice(n) } o.push(x); return o.join("\r\n") };
  return new Response(L.map(plega).join("\r\n") + "\r\n", { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=600" } });
}

// ---------- Instagram (missatges de feina) ----------
// Connexió amb la API d'Instagram amb inici de sessió unificat (app de Meta «PABLO Hub»). El token es guarda a D1 (secret:instagram) i no surt mai cap al navegador.
// Filtre: només es desa res si el missatge és d'algú que ja és a Contactes (pel seu @ o per l'igsid ja vinculat). La resta es descarta sense guardar-ne res.
// Variables a Cloudflare: IG_APP_SECRET (clau secreta de l'app de Meta). Opcionals: IG_APP_ID, IG_CONFIG_ID.
const IGV = "v26.0", IGG = "https://graph.facebook.com/" + IGV;
async function igS(db) { const r = await db.prepare("SELECT data FROM docs WHERE id='secret:instagram'").first(); return r ? JSON.parse(r.data) : {} }
async function igPut(db, s) { await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:instagram',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(s), Date.now()).run() }
const aleat = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
async function igFetch(url, o = {}, tok) { const r = await fetch(url, tok ? { ...o, headers: { ...(o.headers || {}), authorization: "Bearer " + tok } } : o); let d = {}; try { d = await r.json() } catch (e) { } if (!r.ok || d.error) throw new Error((d.error && (d.error.message || d.error.type)) || "HTTP " + r.status); return d }

async function instagram(p, m, request, env, db, j) {
  const url = new URL(request.url), q = url.searchParams, origen = url.origin;
  const APP = env.IG_APP_ID || "1504064994909783", CONF = env.IG_CONFIG_ID || "2328571327936139", retorn = origen + "/auth/instagram/callback";
  const pagina = (t, ok) => new Response(`<!doctype html><html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PABLO</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,Helvetica,Arial,sans-serif;background:#f5f4f1;color:#1c1c1e;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:24px;line-height:1.3;margin:0 0 12px}p{color:#8e8e93;font-size:15px;margin:0 0 18px}a{display:inline-block;background:#1c1c1e;color:#fff;text-decoration:none;border-radius:12px;padding:11px 18px}</style></head><body><div><h1>${t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</h1><p>${ok ? "Ja pots tancar aquesta pestanya." : "Torna-ho a provar des de Configuració."}</p><a href="/">Tornar al hub</a></div></body></html>`, { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  let s = await igS(db);

  // --- webhook (públic: el middleware el deixa passar; la signatura demostra que ve de Meta) ---
  if (p === "webhook" && m === "GET") {
    if (q.get("hub.mode") === "subscribe" && s.vt && q.get("hub.verify_token") === s.vt) return new Response(q.get("hub.challenge") || "", { headers: { "content-type": "text/plain" } });
    return new Response("no", { status: 403 });
  }
  if (p === "webhook" && m === "POST") {
    const cos = await request.text();
    if (!env.IG_APP_SECRET) return new Response("sense clau", { status: 503 });
    const sig = (request.headers.get("x-hub-signature-256") || "").replace(/^sha256=/, "");
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.IG_APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const bo = [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cos)))].map(b => b.toString(16).padStart(2, "0")).join("");
    if (sig.length !== bo.length || !igual(sig, bo)) return new Response("signatura", { status: 403 });
    // amb la signatura bona es respon sempre «ok», perquè Meta no reintenti sense fi
    try {
      const b = JSON.parse(cos), evs = [], ll = v => Array.isArray(v) ? v : [];
      for (const en of ll(b.entry)) for (const x of ll(en && en.messaging)) {
        const mm = x && x.message; if (!mm || mm.is_deleted || mm.is_unsupported) continue;
        const echo = !!mm.is_echo, peer = String((echo ? (x.recipient || {}).id : (x.sender || {}).id) || "");
        if (!peer || peer === String(s.ig)) continue;
        evs.push({ peer, mid: mm.mid, text: mm.text || igAdjunt(ll(mm.attachments)[0]), ts: +x.timestamp || Date.now(), echo });
      }
      if (evs.length && s.token) { const n = await igProcessa(db, s, evs); if (n) { s = await igS(db); s.ultim = Date.now(); await igPut(db, s) } }
    } catch (e) { }
    return new Response("ok");
  }

  // --- la resta, només amb la contrasenya del hub (ho fa el middleware) ---
  if (p === "estat" && m === "GET") {
    if (!s.vt) { s.vt = aleat(16); await igPut(db, s) }
    return j({ connectat: !!s.token, usuari: s.usuari || "", ig: s.ig || "", subscrit: !!s.subscrit, error: s.error || "", ultim: s.ultim || 0, revisat: s.revisat || 0, webhook: origen + "/api/instagram/webhook", vt: s.vt, clau: !!env.IG_APP_SECRET, retorn });
  }
  if (p === "inici" && m === "GET") {
    if (!env.IG_APP_SECRET) return pagina("Falta la clau secreta de l'app (IG_APP_SECRET) a Cloudflare.", false);
    s.state = aleat(16); s.stateT = Date.now(); await igPut(db, s);
    const u = `https://www.facebook.com/${IGV}/dialog/oauth?client_id=${APP}&config_id=${CONF}&redirect_uri=${encodeURIComponent(retorn)}&response_type=code&override_default_response_type=true&state=${s.state}`;
    return new Response(null, { status: 302, headers: { location: u } });
  }
  if (p === "callback" && m === "GET") {
    if (q.get("error")) return pagina("No s'ha connectat: " + (q.get("error_description") || q.get("error")), false);
    const st = q.get("state") || "", code = q.get("code") || "";
    if (!s.state || st !== s.state || Date.now() - (s.stateT || 0) > 30 * 60e3) return pagina("L'enllaç ha caducat. Torna a prémer «Connectar Instagram».", false);
    if (!code) return pagina("Meta no ha enviat el codi.", false);
    let tk;
    const base = `${IGG}/oauth/access_token?client_id=${APP}&client_secret=${encodeURIComponent(env.IG_APP_SECRET || "")}&code=${encodeURIComponent(code)}`;
    try { tk = await igFetch(base + "&redirect_uri=" + encodeURIComponent(retorn)) } catch (e) { try { tk = await igFetch(base) } catch (e2) { return pagina("Meta no ha donat el token (resposta de Meta: " + e.message + ")", false) } }
    const token = tk.access_token; if (!token) return pagina("Meta no ha donat el token.", false);
    let ig = "", usuari = "";
    try { const a = await igFetch(`${IGG}/me/assigned_instagram_accounts?fields=id,username`, {}, token); const x = (a.data || [])[0] || {}; ig = x.id || ""; usuari = x.username || "" } catch (e) { }
    if (ig && !usuari) { try { usuari = (await igFetch(`${IGG}/${ig}?fields=username`, {}, token)).username || "" } catch (e) { } }
    if (!ig) return pagina("Connectat, però no trobo cap compte d'Instagram compartit. Torna-ho a provar i tria @pabloanarte.", false);
    s = { ...s, token, ig, usuari, connectat: Date.now(), error: "" }; delete s.state; delete s.stateT;
    try { await igFetch(`${IGG}/${ig}/subscribed_apps?subscribed_fields=messages`, { method: "POST" }, token); s.subscrit = 1 } catch (e) { s.subscrit = 0; s.error = "No s'han pogut activar els avisos (resposta de Meta: " + e.message + ")" }
    await igPut(db, s);
    return pagina(`✓ Instagram connectat${usuari ? " (@" + usuari + ")" : ""}`, true);
  }
  if (p === "subscriu" && m === "POST") {
    if (!s.token) return j({ error: "no connectat" }, 400);
    try { await igFetch(`${IGG}/${s.ig}/subscribed_apps?subscribed_fields=messages`, { method: "POST" }, s.token); s.subscrit = 1; s.error = ""; await igPut(db, s); return j({ ok: 1 }) }
    catch (e) { s.subscrit = 0; s.error = "No s'han pogut activar els avisos (resposta de Meta: " + e.message + ")"; await igPut(db, s); return j({ error: e.message }, 502) }
  }
  if (p === "desconnecta" && m === "POST") { await igPut(db, { vt: s.vt }); return j({ ok: 1 }) }
  if (p === "revisa" && m === "POST") {
    if (!s.token) return j({ error: "no connectat" }, 400);
    const b = await request.json().catch(() => ({}));
    if (b.auto && Date.now() - (s.revisat || 0) < 15 * 60e3) return j({ ok: 1, n: 0, saltat: 1 });
    s.revisat = Date.now(); await igPut(db, s);
    try { const n = await igRevisa(db, s); if (s.error) { s = await igS(db); s.error = ""; await igPut(db, s) } return j({ ok: 1, n }) }
    catch (e) { s = await igS(db); s.error = "No s'ha pogut revisar (resposta de Meta: " + e.message + ")"; await igPut(db, s); return j({ error: e.message }, 502) }
  }
  return j({ error: "not found" }, 404);
}

// En desar un contacte des del navegador, es conserva el que el webhook hi ha posat mentrestant (igsid, igmids, respostes i enviaments d'Instagram)
async function igConserva(db, id, b) {
  try {
    const r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(); if (!r) return b;
    const a = JSON.parse(r.data), n = JSON.parse(b); if (!a.igmids && !a.igsid) return b;
    if (a.igsid && !n.igsid) n.igsid = a.igsid;
    const nm = Array.isArray(n.igmids) ? n.igmids : [], am = Array.isArray(a.igmids) ? a.igmids : [];
    const nous = am.some(x => !nm.includes(x)); n.igmids = [...new Set(nm.concat(am))].slice(-100);
    if (!nous) return JSON.stringify(n);
    const linies = String(a.resp || "").split("\n\n").filter(l => / · Instagram: /.test(l) && !String(n.resp || "").includes(l));
    if (linies.length) n.resp = (n.resp ? n.resp + "\n\n" : "") + linies.join("\n\n");
    const ms = Array.isArray(n.msgs) ? n.msgs : [];
    for (const x of Array.isArray(a.msgs) ? a.msgs : []) if (x && x.v === "Instagram" && x.t && !ms.some(y => y && y.d === x.d && y.v === "Instagram" && y.t === x.t)) ms.push(x);
    n.msgs = ms.sort((x, y) => String(x.d).localeCompare(String(y.d)));
    if (a.respIG && a.respIG !== n.respIG) { n.respIG = a.respIG; if (a.estado === "Ha respost" && (!n.estado || n.estado === "Pendent" || n.estado === "Contactat")) n.estado = "Ha respost" }
    return JSON.stringify(n);
  } catch (e) { return b }
}

const igAdjunt = a => "[" + (({ image: "foto", video: "vídeo", audio: "àudio", file: "arxiu", share: "publicació compartida", story_mention: "menció a la història", reel: "reel", ig_reel: "reel", animated_image: "gif" })[a && a.type] || (a ? "adjunt" : "missatge")) + "]";
// Busca el @ d'un remitent (igsid → username) amb el token
async function igUsuari(s, igsid) {
  try { return String((await igFetch(`${IGG}/${igsid}?fields=username`, {}, s.token)).username || "").toLowerCase() } catch (e) { return "" }
}
const igNorm = v => String(v || "").toLowerCase().replace(/^.*instagram\.com\//, "").replace(/[/?#].*$/, "").replace(/^@/, "").trim();

// evs: [{peer (igsid de l'altra persona), usuari?, mid, text, ts, echo (l'he enviat jo)}]. Torna quants contactes han canviat.
async function igProcessa(db, s, evs) {
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'c\\_%' ESCAPE '\\'").all();
  const cs = []; for (const x of results) { try { cs.push({ ...JSON.parse(x.data), id: x.id }) } catch (e) { } }
  const perSid = new Map(cs.filter(c => c.igsid).map(c => [String(c.igsid), c])), perUsr = new Map(cs.filter(c => igNorm(c.ig)).map(c => [igNorm(c.ig), c]));
  if (!perUsr.size && !perSid.size) return 0;
  const usrs = new Map(), canviats = new Set(); let nous = 0;
  evs.sort((a, b) => a.ts - b.ts);
  for (const ev of evs) {
    let c = perSid.get(ev.peer);
    if (!c) {
      let u = ev.usuari ? igNorm(ev.usuari) : usrs.get(ev.peer);
      if (u === undefined) { u = await igUsuari(s, ev.peer); usrs.set(ev.peer, u) }
      c = u ? perUsr.get(u) : null;
      if (!c) continue; // no és a Contactes: no es guarda res
      c.igsid = ev.peer; perSid.set(ev.peer, c); canviats.add(c);
    }
    const mids = Array.isArray(c.igmids) ? c.igmids : [];
    if (ev.mid && mids.includes(ev.mid)) continue;
    if (ev.mid) { mids.push(ev.mid); c.igmids = mids.slice(-100) }
    const d = diaMadrid(new Date(ev.ts)), t = String(ev.text || "").slice(0, 2000);
    if (ev.echo) {
      const msgs = Array.isArray(c.msgs) ? c.msgs : [];
      const dia = msgs.find(x => x && x.d === d && x.v === "Instagram"); // un sol enviament per dia, amb tots els textos
      if (!dia) msgs.push({ d, v: "Instagram", t }); else if (!dia.t) dia.t = t; else if (!dia.t.split(" / ").includes(t)) dia.t = (dia.t + " / " + t).slice(0, 4000);
      c.msgs = msgs.sort((a, b) => String(a.d).localeCompare(String(b.d)));
      if (!c.estado || c.estado === "Pendent") c.estado = "Contactat";
    } else {
      const primer = (Array.isArray(c.msgs) ? c.msgs : []).map(x => x && x.d).filter(Boolean).sort()[0];
      if ((!c.estado || c.estado === "Pendent" || c.estado === "Contactat") && (!primer || d >= primer)) c.estado = "Ha respost";
      c.resp = (c.resp ? c.resp + "\n\n" : "") + `${d} · Instagram: ${t}`;
      if (!c.respIG || d > c.respIG) c.respIG = d;
    }
    canviats.add(c); nous++;
  }
  for (const c of canviats) { const { id, ...o } = c; await db.prepare("UPDATE docs SET data=?1,updated=?2 WHERE id=?3").bind(JSON.stringify({ ...o, id }), Date.now(), id).run() }
  return nous;
}

// Revisió de reserva (per si algun avís del webhook no arriba): converses recents (missatges de l'últim mes), però només les de gent que és a Contactes.
async function igRevisa(db, s) {
  const { results } = await db.prepare("SELECT data FROM docs WHERE id LIKE 'c\\_%' ESCAPE '\\'").all();
  const usrs = new Set(), sids = new Set();
  for (const x of results) { try { const o = JSON.parse(x.data); if (igNorm(o.ig)) usrs.add(igNorm(o.ig)); if (o.igsid) sids.add(String(o.igsid)) } catch (e) { } }
  if (!usrs.size && !sids.size) return 0;
  const jo = String(s.usuari || "").toLowerCase();
  const d = await igFetch(`${IGG}/${s.ig}/conversations?platform=instagram&limit=40&fields=participants,updated_time,messages.limit(15){id,from,to,message,created_time}`, {}, s.token);
  const evs = [];
  for (const cv of d.data || []) {
    const altre = ((cv.participants || {}).data || []).find(x => String(x.id) !== String(s.ig) && String(x.username || "").toLowerCase() !== jo);
    if (!altre || !(sids.has(String(altre.id)) || usrs.has(igNorm(altre.username)))) continue; // només contactes
    for (const mm of (cv.messages || {}).data || []) {
      if (Date.parse(mm.created_time) < Date.now() - 30 * 864e5) continue; // només l'últim mes
      const echo = String((mm.from || {}).id) === String(s.ig) || String((mm.from || {}).username || "").toLowerCase() === jo;
      evs.push({ peer: String(altre.id), usuari: altre.username || "", mid: mm.id, text: mm.message || igAdjunt({}), ts: Date.parse(mm.created_time) || Date.now(), echo });
    }
  }
  return evs.length ? igProcessa(db, s, evs) : 0;
}

// ---------- Drive del compte de mitjans (Recce i Referències), a través de pont-drive.gs ----------
// secret:drive = {url, clau, carpetes:{<id projecte>:{recce, refs}}, biblioteca, compte, ultim}. La clau no surt mai cap al navegador.
async function driveCfg(db) { const r = await db.prepare("SELECT data FROM docs WHERE id='secret:drive'").first(); return r ? JSON.parse(r.data) : null }
async function driveDesa(db, o) { await db.prepare("INSERT INTO docs(id,data,updated) VALUES('secret:drive',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(o), Date.now()).run() }
async function drive(accio, m, request, db, j) {
  const cfg = await driveCfg(db);
  if (accio === "estat" && m === "GET") return j(cfg && cfg.url ? { connectat: true, carpetes: cfg.carpetes || {}, biblioteca: cfg.biblioteca || "", compte: cfg.compte || "", ultim: cfg.ultim || 0, arrel: cfg.arrel || "" } : { connectat: false });
  // tot el que no és llegir l'estat, només per POST amb JSON
  if (m !== "POST" && m !== "DELETE") return j({ error: "no" }, 405);
  if (m === "POST" && (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() !== "application/json") return j({ error: "no" }, 405);
  if (accio === "config") {
    if (m === "DELETE") { await db.prepare("DELETE FROM docs WHERE id='secret:drive'").run(); return j({ ok: 1 }) }
    const { url, clau } = await request.json();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || "")) return j({ error: "L'adreça ha de ser la de l'aplicació web d'Apps Script (acaba en /exec)." }, 400);
    const prova = await pont({ url, clau }, { accio: "prova", hub: new URL(request.url).origin });
    if (prova.error) return j({ error: prova.error === "clau" ? "La clau no coincideix amb la del pont del Drive." : "El pont del Drive no respon: " + prova.error }, 400);
    await driveDesa(db, { ...(cfg || {}), url, clau, compte: prova.compte || "", arrel: prova.arrel || "" });
    return j({ ok: 1, compte: prova.compte || "" });
  }
  if (!cfg || !cfg.url) return j({ error: "Drive no connectat" }, 503);
  if (!["puja", "esborra", "sincronitza"].includes(accio)) return j({ error: "no" }, 404);
  const q = await request.json();
  if (accio === "puja") { const ps = await projectesTots(db); q.titol = (ps.find(x => x.id === q.proj) || {}).titol || "" }
  const { clau, ...o } = await pont(cfg, { ...q, accio, hub: new URL(request.url).origin });
  return j(o, o.error ? (o.error === "clau" ? 409 : 502) : 200);
}
// si un projecte canvia de títol, avisar el pont del Drive perquè canviï el nom de la carpeta (no cal esperar els 10 minuts)
async function reanomenaDrive(db, id, b, waitUntil) {
  try {
    const nou = String(JSON.parse(b).titulo || "").trim(), r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first();
    if (!r || String(JSON.parse(r.data).titulo || "").trim() === nou) return;
    const cfg = await driveCfg(db); if (!cfg || !cfg.url || !waitUntil) return;
    // s'espera 8 s: si mentrestant s'ha seguit escrivint el títol, ho farà el darrer desat (no carpetes amb títols a mig escriure)
    waitUntil((async () => { await new Promise(r => setTimeout(r, 8000)); const a = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(); if (a && String(JSON.parse(a.data).titulo || "").trim() === nou) await pont(cfg, { accio: "sincronitza" }) })());
  } catch (e) { }
}
async function projectesTots(db) {
  const { results } = await db.prepare("SELECT id,data FROM docs WHERE id LIKE 'proyecto:%'").all();
  return results.map(r => ({ ...JSON.parse(r.data), id: r.id })).map(p => ({ id: p.id, titol: String(p.titulo || "Sense títol").replace(/[\/\\]/g, "-").trim() || "Sense títol", acabat: p.estado === "Acabat" }));
}
async function pontDrive(request, env, db, j) {
  const cfg = await driveCfg(db), clau = request.headers.get("x-clau") || "";
  if (!cfg || !cfg.clau || clau.length !== cfg.clau.length || !igual(clau, cfg.clau)) return j({ error: "clau" }, 401);
  const b = await request.json().catch(() => ({}));
  if (b.pas === "projectes") return j({ projectes: await projectesTots(db) });
  if (b.pas === "carpetes") { await driveDesa(db, { ...cfg, carpetes: b.carpetes || {}, biblioteca: b.biblioteca || "", arrel: b.arrel || cfg.arrel || "", ultim: Date.now() }); return j({ ok: 1 }) }
  if (b.pas !== "nou") return j({ error: "pas" }, 400);
  // un arxiu nou al Drive: còpia lleugera (JPEG que envia el pont) al magatzem i fitxa al hub
  if (!/^[\w-]{10,}$/.test(b.id || "")) return j({ error: "id" }, 400);
  const tipusM = /^video\//.test(b.mime || "") ? "Vídeo" : "Foto";
  if (b.tipus === "idea") { // carpeta PABLO hub/Brainstorm (subcarpeta = etiqueta): una nota per arxiu, el vídeo es queda al Drive
    const nid = "idea:drv-" + b.id; if (await db.prepare("SELECT id FROM docs WHERE id=?1").bind(nid).first()) return j({ ok: 1, ja: 1 });
    let img = "";
    if (b.b64 && (env.FITXERS || env.ARCHIVOS)) { const bin = Uint8Array.from(atob(b.b64), c => c.charCodeAt(0)); if (bin.byteLength <= 25 * 1024 * 1024) { img = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await desaArxiu(env, img, bin.buffer, { nombre: String(b.nom || "drive").replace(/\.\w+$/, "") + ".jpg", tipo: /^image\/(jpeg|png|webp|gif)$/.test(b.previewMime || "") ? b.previewMime : "image/jpeg", size: bin.byteLength }) } }
    const nom = String(b.nom || "").replace(/\.\w+$/, ""), data = /^\d{4}-\d\d-\d\d$/.test(b.data || "") ? b.data : diaMadrid();
    const generic = !nom || /^(img|vid|rpreplay|screenrecording|screen recording|grabaci[oó]n de pantalla|pxl|trim|\d)/i.test(nom);
    const titulo = generic ? (tipusM === "Vídeo" ? "Gravació" : "Foto") + " · " + data.split("-").reverse().slice(0, 2).join("/") : nom.slice(0, 140);
    const d = { titulo, fecha: data, texto: "", etiqueta: String(b.lloc || "").split("/")[0].slice(0, 40), enlaces: String(b.url || ""), plat: "Drive", drive: { id: b.id, url: String(b.url || ""), video: tipusM === "Vídeo" ? 1 : 0 }, ...(img ? { thumb: "/api/archivo/" + img } : {}), ...(+b.dur ? { dur: Math.round(+b.dur) } : {}) };
    await db.prepare("INSERT OR IGNORE INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(nid, JSON.stringify(d), Date.now()).run();
    return j({ ok: 1 });
  }
  const ja = async () => {
    if (b.tipus === "recce") { const r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind("recce:" + String(b.proj || "").split(":")[1]).first(); return r && JSON.parse(r.data).llocs.some(l => (l.items || []).some(x => x.drive && x.drive.id === b.id)) }
    const r = await db.prepare("SELECT id FROM docs WHERE id LIKE 'ref:%' AND data LIKE ?1").bind('%"' + b.id + '"%').first(); return !!r;
  };
  if (await ja()) return j({ ok: 1, ja: 1 });
  let img = "";
  if (b.b64 && (env.FITXERS || env.ARCHIVOS)) {
    const bin = Uint8Array.from(atob(b.b64), c => c.charCodeAt(0));
    if (bin.byteLength <= 25 * 1024 * 1024) { img = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); const nom = String(b.nom || "drive").replace(/\.\w+$/, "") + ".jpg"; await desaArxiu(env, img, bin.buffer, { nombre: nom, tipo: /^image\/(jpeg|png|webp|gif)$/.test(b.previewMime || "") ? b.previewMime : "image/jpeg", size: bin.byteLength }) }
  }
  const it = { nom: String(b.nom || "").slice(0, 120), tipus: tipusM, data: /^\d{4}-\d\d-\d\d$/.test(b.data || "") ? b.data : diaMadrid(), drive: { id: b.id, url: String(b.url || "") }, ...(img ? { img } : {}), ...(+b.dur ? { dur: Math.round(+b.dur) } : {}), deDrive: 1 };
  const rid = () => Math.random().toString(36).slice(2, 9);
  if (b.tipus === "recce") {
    if (!/^proyecto:/.test(b.proj || "")) return j({ error: "proj" }, 400);
    const id = "recce:" + b.proj.split(":")[1], r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first();
    const d = r ? JSON.parse(r.data) : { proyecto: b.proj, llocs: [] };
    const parts = String(b.lloc || "").split("/").map(x => x.trim()).filter(Boolean), visor = parts.length > 1 && /^(visor|arri.?cam|artemis|viewfinder)$/i.test(parts.at(-1)), nl = (visor ? parts.slice(0, -1) : parts).join(" / ") || "General";
    if (visor && tipusM === "Foto") it.tipus = "Visor";
    let l = (d.llocs || []).find(x => String(x.carpeta || "").trim().toLowerCase() === nl.toLowerCase()) || (d.llocs || []).find(x => !x.carpeta && String(x.nom || "").trim().toLowerCase() === nl.toLowerCase());
    if (!l) { l = { id: rid(), nom: nl, carpeta: nl, items: [] }; d.llocs = (d.llocs || []).concat(l) } else if (!l.carpeta) l.carpeta = nl;
    if ((d.esborrats || []).includes(b.id)) return j({ ok: 1, ja: 1 });
    l.items = (l.items || []).concat({ id: rid(), ...it });
    await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET data=?2,updated=?3").bind(id, JSON.stringify(d), Date.now()).run();
    return j({ ok: 1 });
  }
  const id = "ref:" + Date.now().toString(36) + rid().slice(0, 4);
  const d = { titulo: it.nom.replace(/\.\w+$/, ""), ...it, tags: b.lloc ? String(b.lloc).split("/").map(x => x.trim()).filter(Boolean) : [], proyectos: /^proyecto:/.test(b.proj || "") ? [b.proj] : [] };
  await db.prepare("INSERT INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind(id, JSON.stringify(d), Date.now()).run();
  return j({ ok: 1 });
}

// En desar un recce des del navegador, hi manté el que el pont del Drive hi hagi afegit mentrestant
// (arxius amb deDrive que el navegador encara no tenia i que no ha esborrat: llista «esborrats» d'ids del Drive).
async function recceConserva(db, id, b) {
  try {
    const nou = JSON.parse(b), r = await db.prepare("SELECT data FROM docs WHERE id=?1").bind(id).first(); if (!r) return b;
    const vell = JSON.parse(r.data), esb = new Set(nou.esborrats || []), tenim = new Set();
    (nou.llocs || []).forEach(l => (l.items || []).forEach(x => x.drive && x.drive.id && tenim.add(x.drive.id)));
    let canvi = false;
    (vell.llocs || []).forEach(lv => (lv.items || []).forEach(x => {
      if (!x.deDrive || !x.drive || tenim.has(x.drive.id) || esb.has(x.drive.id)) return;
      nou.llocs = nou.llocs || [];
      let l = nou.llocs.find(y => y.id === lv.id) || nou.llocs.find(y => String(y.carpeta || y.nom || "").toLowerCase() === String(lv.carpeta || lv.nom || "").toLowerCase());
      if (!l) { l = { id: lv.id, nom: lv.nom, carpeta: lv.carpeta || lv.nom, items: [] }; nou.llocs.push(l) }
      l.items = (l.items || []).concat(x); tenim.add(x.drive.id); canvi = true;
    }));
    return canvi ? JSON.stringify(nou) : b;
  } catch (e) { return b }
}

// Àlbum compartit d'iCloud (Brainstorm, 10 des. 2026): Pablo afegeix gravacions i fotos a un àlbum compartit amb «Lloc web públic»
// i el hub en crea una idea per a cada element nou (`idea:alb-<guid>`, camp `album` {guid, video}). Els vídeos no es copien:
// es veuen des d'iCloud amb un enllaç que es demana cada cop (caduca). Via no oficial (la que fa servir la web dels àlbums).
// ajust:album {url, vistos:[guid], ultim, error}. GET /api/album?guid=… → {src, poster, video}; POST /api/album/sync → {nous}.
const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const albumTok = url => (String(url || "").match(/#([A-Za-z0-9]{10,})/) || String(url || "").match(/\/album\/([A-Za-z0-9]{10,})/) || String(url || "").match(/[?&](?:token|t)=([A-Za-z0-9]{10,})/) || [])[1] || (/^[A-Za-z0-9]{10,}$/.test(String(url || "").trim()) ? String(url).trim() : "");
async function icloudAlbum(tok) {
  const b62 = x => [...x].reduce((n, c) => n * 62 + B62.indexOf(c), 0);
  let host = "p" + String(tok[0] === "A" ? b62(tok[1]) : b62(tok.slice(1, 3))).padStart(2, "0") + "-sharedstreams.icloud.com";
  const post = (path, body) => fetch(`https://${host}/${tok}/sharedstreams/${path}`, { method: "POST", headers: { "content-type": "text/plain", origin: "https://www.icloud.com", "user-agent": "Mozilla/5.0" }, body: JSON.stringify(body) });
  let r = await post("webstream", { streamCtag: null });
  if (r.status === 330) { const o = await r.json().catch(() => ({})); if (o["X-Apple-MMe-Host"]) host = o["X-Apple-MMe-Host"]; r = await post("webstream", { streamCtag: null }) }
  if (!r.ok) throw new Error(r.status === 404 ? "No trobo l'àlbum: revisa que tingui «Lloc web públic» activat i l'enllaç" : "iCloud ha respost " + r.status);
  const s = await r.json();
  const urls = async guids => { if (!guids.length) return {}; const a = await post("webasseturls", { photoGuids: guids }); if (!a.ok) return {}; const o = await a.json(); const m = {}; Object.entries(o.items || {}).forEach(([k, v]) => { m[k] = "https://" + v.url_location + v.url_path }); return m };
  return { nom: s.streamName || "", fotos: s.photos || [], urls };
}
function derivades(p) {
  const d = p.derivatives || {}, video = p.mediaAssetType === "video", l = Object.entries(d).filter(([k]) => k !== "PosterFrame").map(([k, v]) => ({ k, ...v }));
  l.sort((a, b) => (+b.fileSize || 0) - (+a.fileSize || 0));
  const gran = video ? (l.find(x => /720/.test(x.k)) || l[0]) : l[0];
  const petit = video ? d.PosterFrame : l.slice().reverse().find(x => (+x.width || 0) >= 600) || l[l.length - 1];
  return { video, gran, petit };
}
async function album(p, m, request, db, j) {
  const r = await db.prepare("SELECT data FROM docs WHERE id='ajust:album'").first(), cfg = r ? JSON.parse(r.data) : {};
  const tok = albumTok(cfg.url); if (!tok) return j({ error: "Falta l'enllaç de l'àlbum" }, 400);
  const desa = () => db.prepare("INSERT INTO docs(id,data,updated) VALUES('ajust:album',?1,?2) ON CONFLICT(id) DO UPDATE SET data=?1,updated=?2").bind(JSON.stringify(cfg), Date.now()).run();
  let A; try { A = await icloudAlbum(tok) } catch (e) { cfg.error = String(e.message || e); await desa(); return j({ error: cfg.error }, 502) }
  if (p === "" && m === "GET") { // un element: enllaç fresc al vídeo o a la foto
    const g = new URL(request.url).searchParams.get("guid"), f = A.fotos.find(x => x.photoGuid === g); if (!f) return j({ error: "Ja no és a l'àlbum" }, 404);
    const { video, gran, petit } = derivades(f), u = await A.urls([g]);
    return j({ video, src: gran && u[gran.checksum] || "", poster: petit && u[petit.checksum] || "", w: gran && +gran.width || 0, h: gran && +gran.height || 0 });
  }
  if (p === "/sync" && m === "POST") {
    const vistos = new Set(cfg.vistos || []), nous = A.fotos.filter(f => f.photoGuid && !vistos.has(f.photoGuid));
    for (const f of nous) {
      const { video } = derivades(f), dt = f.dateCreated ? new Date(f.dateCreated) : new Date(), dia = diaMadrid(dt);
      const hora = dt.toLocaleTimeString("ca-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" });
      const d = { titulo: String(f.caption || "").trim().slice(0, 140) || (video ? "Gravació" : "Foto") + " · " + dia.split("-").reverse().slice(0, 2).join("/") + " " + hora, fecha: dia, texto: "", etiqueta: "", album: { guid: f.photoGuid, video: video ? 1 : 0 } };
      await db.prepare("INSERT OR IGNORE INTO docs(id,data,updated) VALUES(?1,?2,?3)").bind("idea:alb-" + f.photoGuid.replace(/[^\w-]/g, ""), JSON.stringify(d), Date.now()).run();
      vistos.add(f.photoGuid);
    }
    cfg.vistos = [...vistos].slice(-3000); cfg.ultim = Date.now(); cfg.nom = A.nom; delete cfg.error; await desa();
    return j({ nous: nous.length, nom: A.nom });
  }
  return j({ error: "not found" }, 404);
}

function avuiFmt() { const d = diaMadrid().split("-"); return d[2] + "/" + d[1] }

// Widget de l'iPhone (19 des. 2026): GT i plans de rodatge en JSON compacte, només lectura. Enllaç fix amb WIDGET_TOKEN (el widget no pot portar contrasenya).
const WIDGET_TOKEN = "ec3b12a4a8d5aae8cccefe55";
async function widget(p, db, j) {
  if (p.split("/")[2] !== WIDGET_TOKEN) return j({ error: "no" }, 404);
  const tx = (s, n = 90) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s };
  const aMin = t => { const x = String(t || "").match(/(\d{1,2})[:.h](\d{2})/); return x ? +x[1] * 60 + +x[2] : null };
  const hh = m => m == null ? "" : String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const { results } = await db.prepare("SELECT id,data,updated FROM docs WHERE id LIKE 'gt:%' OR id LIKE 'pdr:%' OR id LIKE 'proyecto:%'").all();
  const proj = {}, docs = [];
  for (const r of results) { let d; try { d = JSON.parse(r.data) } catch { continue } if (r.id.startsWith("proyecto:")) proj[r.id] = d.titulo || ""; else docs.push({ id: r.id, d, up: r.updated || 0 }) }
  // Suport de cada pla del GT, per als plans del PDR (que el porten només dins de les notes): per `ref`, i si no (PDR importat), pel número «esc.pla» al GT del mateix projecte (o al que diu `gt`)
  const out = [], suport = {}, perNum = {}, fpsId = {}, fpsNum = {}, numGT = (e, x) => String(x.num ?? "").includes(".") ? String(x.num) : [e.num, x.num].filter(v => v != null && v !== "").join(".");
  for (const { id, d } of docs.slice().sort((a, b) => a.up - b.up)) if (id.startsWith("gt:")) for (const e of d.escenas || []) for (const x of e.planos || []) {
    if (x.soporte) { if (x.id) suport[x.id] = x.soporte; for (const k of [id, d.proyecto]) if (k) (perNum[k] = perNum[k] || {})[numGT(e, x)] = x.soporte }
    if (x.fps) { if (x.id) fpsId[x.id] = x.fps; for (const k of [id, d.proyecto]) if (k) (fpsNum[k] = fpsNum[k] || {})[numGT(e, x)] = x.fps }
  }
  const SUP_RX = /(?<![\p{L}\p{N}])(?:CAM(?:ERA)?\s+M[AÀ](?:\s+LLIURE)?|(?:CAM(?:ERA)?\s+)?(?:MÀ(?:\s+LLIURE)?|C[AÁ]MARA\s+EN\s+MANO|TR[IÍ]PODE?|SLIDER|STEADY(?:CAM)?|GIMBAL|DRON|DRONE|GRUA|GR[UÚ]A|DOLLY|TRAVELLING|HANDHELD|TRIPOD|STICKS))(?![\p{L}\p{N}])/iu;
  const supDe = (x, d) => { if (x.soporte) return x.soporte; if (x.ref && suport[x.ref]) return suport[x.ref]; const n = String(x.num ?? "").includes(".") ? String(x.num) : [x.esc, x.num].filter(v => v != null && v !== "").join("."); for (const k of [d.gt, d.proyecto]) if (k && perNum[k] && perNum[k][n]) return perNum[k][n]; const m = String(x.notas || "").match(SUP_RX); return m ? m[0] : "" };
  // FPS del pla: de la fila, del GT (per `ref` o pel número) o de les notes («50 fps»)
  const fpsDe = (x, d) => { const net = v => String(v ?? "").replace(/\s*fps\s*$/i, "").trim(); if (x.fps) return net(x.fps); if (x.ref && fpsId[x.ref]) return net(fpsId[x.ref]); const n = String(x.num ?? "").includes(".") ? String(x.num) : [x.esc, x.num].filter(v => v != null && v !== "").join("."); for (const k of [d.gt, d.proyecto]) if (k && fpsNum[k] && fpsNum[k][n]) return net(fpsNum[k][n]); const m = String(x.notas || "").match(/(\d+(?:[.,]\d+)?)\s*fps/i); return m ? m[1] : "" };
  for (const { id, d, up } of docs.sort((a, b) => b.up - a.up)) {
    const pt = proj[d.proyecto] || "", base = { id, k: id.startsWith("gt:") ? "gt" : "pdr", t: tx(d.titulo || pt || "Sense títol", 40), p: tx(pt, 40), up };
    if (base.k === "gt") {
      const esc = (d.escenas || []).slice(0, 80).map(e => ({ n: tx(e.num, 6), c: tx([e.intext, e.lugar, e.momento].filter(Boolean).join(" · "), 60), pl: (e.planos || []).slice(0, 60).map(x => ({ n: tx(x.num, 8), e: tx(x.escala, 8), t: tx(x.desc || x.accion || x.mov), m: tx(x.mov, 30), u: tx(x.soporte, 40), fps: tx(String(x.fps ?? "").replace(/\s*fps\s*$/i, ""), 8), ok: x.ok ? 1 : 0, dur: +x.dur || 0 })) }));
      out.push({ ...base, esc });
    } else {
      const dias = (d.dias || []).slice(0, 20).map(di => {
        let t = aMin(di.ready) ?? 540;
        const f = (di.filas || []).slice(0, 120).map(x => {
          if (x.fija && aMin(x.fija) != null) t = aMin(x.fija);
          const usa = ["plano", "proceso", "comida"].includes(x.tipo), ini = t, fin = usa ? t + (+x.dur || 0) : t; t = fin;
          return x.tipo === "plano" ? { k: "pl", a: hh(ini), b: hh(fin), am: ini, bm: fin, n: tx(String(x.num ?? "").includes(".") ? x.num : [x.esc, x.num].filter(Boolean).join("."), 10), e: tx(x.escala, 8), t: tx(x.desc || x.mov), u: tx(supDe(x, d), 40), fps: tx(fpsDe(x, d), 8), ok: x.rodado ? 1 : 0 }
            : { k: x.tipo || "set", a: hh(ini), b: hh(fin), am: ini, bm: fin, t: tx(x.texto || ({ set: "SET", comida: "DINAR", wrap: "WRAP", proceso: "PROCÉS" })[x.tipo] || "", 90) };
        });
        return { d: di.fecha || "", r: di.ready || "", l: tx(di.lugar, 50), f };
      });
      out.push({ ...base, dias });
    }
  }
  return new Response(JSON.stringify({ v: 1, ara: Date.now(), docs: out.slice(0, 24) }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
