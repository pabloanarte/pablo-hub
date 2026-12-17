"""Prova de fum del hub: entra a cada secció i a cada pestanya de projecte (Llarg, Curt, Videoclip, Publicitat)
en escriptori i en mòbil, i falla si hi ha cap error de JavaScript. No toca el hub de veritat: fa servir el hub local.

  1) npx wrangler pages dev public --d1 DB=local --kv ARCHIVOS --r2 FITXERS --binding HUB_PASSWORD=prueba \
       GITHUB_TOKEN=x IG_APP_SECRET=prova --port 8788 --persist-to /tmp/hubprova
  2) python3 -I tests/prova.py            (opcional: URL i contrasenya com a arguments)

Ignora els errors de xarxa (connexions de Google, Instagram… que en local no hi són)."""
import sys, json, time
from playwright.sync_api import sync_playwright

B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8788"
PW = sys.argv[2] if len(sys.argv) > 2 else "prueba"
IGNORA = ("Failed to load resource", "net::ERR", "favicon")
PROJ = [("proyecto:prova-llarg", "Llarg"), ("proyecto:prova-curt", "Curt"), ("proyecto:prova-vc", "Videoclip"), ("proyecto:prova-pub", "Publicitat"), ("proyecto:prova-equip", "Curt")]

def prova(p, nom, vp, mobil):
    ctx = p.chromium.launch().new_context(viewport=vp, is_mobile=mobil, has_touch=mobil, service_workers="block")
    pg = ctx.new_page(); errs = []; on = ["inici"]; vist = []
    pg.on("pageerror", lambda e: errs.append((on[0], str(e).splitlines()[0])))
    pg.on("console", lambda m: m.type == "error" and not any(x in m.text for x in IGNORA) and errs.append((on[0], m.text[:200])))
    pg.goto(B + "/")
    if pg.locator("input[name=pw]").count(): pg.fill("input[name=pw]", PW); pg.click("form button")
    pg.wait_for_function("window.HUB && window.H && document.querySelectorAll('script[src^=\"sections/\"]').length > 25", timeout=30000)
    pg.wait_for_timeout(2500)
    # dades de prova (només al hub local)
    pg.evaluate("""async P => { for (const [id, cat] of P) await H.put({ id, titulo: 'Prova ' + cat, categoria: cat, estado: cat === 'Llarg' ? 'Desenvolupament' : 'Preproducció', rol: id.includes('equip') ? ['Ajudant de direcció'] : ['Direcció'] }, 1) }""", PROJ)
    secs = pg.evaluate("[...document.querySelectorAll('.w > section')].map(s => s.id.slice(2))")
    for s in secs:
        if s in ("projecte", "factura"): continue
        on[0] = s; vist.append(s); pg.evaluate("s => hubShow(s, { proj: '' })", s); pg.wait_for_timeout(700)
    for pid, cat in PROJ:
        tabs = pg.evaluate("pid => { HUB.obreProjecte(pid, 'resum'); return [...document.querySelectorAll('#subnav .ptabs [data-pt]')].map(b => b.dataset.pt) }", pid)
        pg.wait_for_timeout(900)
        tabs = tabs or pg.evaluate("[...document.querySelectorAll('#subnav .ptabs [data-pt]')].map(b => b.dataset.pt)")
        for t in tabs:
            on[0] = f"{cat} · {t}"; vist.append(on[0]); pg.evaluate("([pid, t]) => HUB.obreProjecte(pid, t)", [pid, t]); pg.wait_for_timeout(800)
            if t == "guio":
                for g in pg.evaluate("[...document.querySelectorAll('#subnav .seg [data-sec]')].map(b => b.dataset.sec)"):
                    on[0] = f"{cat} · guió · {g}"; pg.click(f'#subnav .seg [data-sec="{g}"]'); pg.wait_for_timeout(700)
    on[0] = "+ apuntar ràpid"; pg.evaluate("hubShow('inicio')"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('.fab').click()"); pg.wait_for_timeout(600)
    on[0] = "configuració"; pg.evaluate("hubShow('ajustos')"); pg.wait_for_timeout(1500)
    for c in pg.evaluate("[...document.querySelectorAll('#s-ajustos [data-cfg]')].map(b => b.dataset.cfg)"):
        on[0] = "configuració · " + c; pg.evaluate("c => document.querySelector(`#s-ajustos [data-cfg=\"${c}\"]`)?.click()", c); pg.wait_for_timeout(250)
    # neteja
    pg.evaluate("async P => { for (const [id] of P) await H.api('DELETE', 'doc/' + encodeURIComponent(id)).catch(() => 0) }", PROJ)
    ctx.close()
    print(f"[{nom}] {len(vist)} pantalles revisades")
    return errs

with sync_playwright() as p:
    tot = {}
    for nom, vp, m in [("escriptori", {"width": 1400, "height": 900}, False), ("mòbil", {"width": 402, "height": 874}, True)]:
        tot[nom] = prova(p, nom, vp, m)
    n = sum(len(v) for v in tot.values())
    for nom, errs in tot.items():
        vist = set()
        for on, e in errs:
            if (on, e) in vist: continue
            vist.add((on, e)); print(f"[{nom}] {on}: {e}")
    print("OK: cap error" if not n else f"{n} errors")
    sys.exit(1 if n else 0)
