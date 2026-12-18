// Notificacions (Web Push) d'aquest aparell: activar, desactivar i mantenir l'alta al dia.
// L'iPhone i l'iPad només en reben amb el hub com a app (pantalla d'inici); el Mac, a Safari (millor amb «Añadir al Dock») o Chrome.
// El servidor les envia amb enviaPush() a functions/api/[[path]].js; el service worker (sw.js) les mostra.
window.NOTIF = (() => {
  const sw = navigator.serviceWorker, ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const app = () => !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
  const suport = () => !!(sw && "PushManager" in window && "Notification" in window);
  const deb = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  const b64 = a => { let t = ""; for (const c of new Uint8Array(a)) t += String.fromCharCode(c); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
  const nom = () => (/iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || ios ? "iPad" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Ordinador") + (app() ? "" : /Edg\//.test(ua) ? " · Edge" : /Chrome\//.test(ua) ? " · Chrome" : /Firefox\//.test(ua) ? " · Firefox" : /Safari\//.test(ua) ? " · Safari" : "");
  let REG = null, CLAU = "";
  const llest = () => Promise.race([sw.ready, new Promise((_, ko) => setTimeout(() => ko(new Error("sw")), 5000))]); // sense service worker, no esperar per sempre
  // prepara() abans de mostrar el botó: així, en tocar-lo, subscribe() surt directament del toc (Safari ho exigeix)
  async function prepara() { if (!suport()) return false; try { REG = REG || await llest(); CLAU = CLAU || (await H.api("GET", "push/clau")).clau } catch (e) { } return !!(REG && CLAU) }
  const subs = async () => { try { return await (REG || await llest()).pushManager.getSubscription() } catch (e) { return null } };
  async function estat() {
    if (ios && !app()) return "ios";
    if (!suport()) return "no";
    if (Notification.permission === "denied") return "bloc";
    const s = Notification.permission === "granted" ? await subs() : null;
    return s ? "on" : "off";
  }
  function activa() { // cridar-la directament des del clic
    if (!REG || !CLAU) return Promise.reject({ error: "prepara" });
    return REG.pushManager.getSubscription()
      .then(s => s && s.options && s.options.applicationServerKey && b64(s.options.applicationServerKey) !== CLAU ? s.unsubscribe().then(() => null) : s)
      .then(s => s || REG.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deb(CLAU) }))
      .then(s => H.api("POST", "push/aparells", { sub: s.toJSON(), nom: nom(), id: localStorage.getItem("push-id") || "" }))
      .then(r => { try { localStorage.setItem("push-id", r.id); localStorage.setItem("push-sinc", new Date().toDateString()) } catch (e) { } return r });
  }
  async function desactiva() {
    const s = await subs();
    await H.api("POST", "push/treu", { id: localStorage.getItem("push-id") || "", endpoint: s ? s.endpoint : "" }).catch(() => { });
    if (s) await s.unsubscribe().catch(() => { });
    try { localStorage.removeItem("push-id") } catch (e) { }
  }
  // un cop al dia, en obrir el hub: si aquest aparell té les notificacions, es torna a enviar l'alta (l'adreça pot canviar)
  async function sinc() {
    if (!suport() || Notification.permission !== "granted") return;
    try { if (localStorage.getItem("push-sinc") === new Date().toDateString() || !localStorage.getItem("push-id")) return } catch (e) { return }
    const s = await subs(); if (!s) return;
    H.api("POST", "push/aparells", { sub: s.toJSON(), id: localStorage.getItem("push-id") || "" }).then(r => { localStorage.setItem("push-id", r.id); localStorage.setItem("push-sinc", new Date().toDateString()) }).catch(() => { });
  }
  setTimeout(sinc, 4000);
  return { suport, estat, prepara, activa, desactiva, nom };
})();
