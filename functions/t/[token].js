// Pàgina pública d'un treatment (videoclip o publicitat): /t/<token>. Dades per /api/public/trt/<token> (contrasenya opcional).
// La pàgina la dibuixa /trtv.js (el mateix que la vista prèvia del hub) amb les dades de /trtd.js.
export async function onRequest({ params }) {
  const t = String(params.token || "").replace(/[^a-z0-9]/g, "");
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#000000"><title>pablo anarte</title>
<style>html,body{margin:0;background:#000;color:#ece6de;font-family:Helvetica,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
#ld{min-height:100vh;display:flex;align-items:center;justify-content:center;color:#6f6a64;font-size:13px;letter-spacing:.3em}
form.pw{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center}form.pw small{letter-spacing:.32em;text-transform:uppercase;font-size:11px;color:#8f8780}
form.pw b{font-size:17px;font-weight:600;margin-bottom:6px}form.pw input{width:min(280px,100%);font:inherit;font-size:16px;padding:12px 14px;border-radius:12px;border:1px solid #3a3734;background:#111;color:#ece6de;text-align:center;outline:0}form.pw input:focus{border-color:#8f8780}
form.pw button{width:min(280px,100%);font:inherit;font-size:15px;font-weight:600;border:0;border-radius:12px;padding:12px;background:#ece6de;color:#000;cursor:pointer}form.pw p{color:#ff6b5a;margin:0;font-size:13px}</style>
<script src="/trtd.js"></script><script src="/trtv.js"></script></head><body><div id="b"><div id="ld">· · ·</div></div><script>
const T=${JSON.stringify(t)};let pw="";{const m=location.hash.match(/[#&]pw=([^&]*)/);if(m){pw=decodeURIComponent(m[1]);history.replaceState(null,"",location.pathname+location.search)}}const L0=(navigator.language||"es").slice(0,2);let X=(window.TRTD&&TRTD.lbl(L0==="ca"||L0==="en"?L0:"es"))||{};
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function carrega(){const b=document.getElementById("b");let r;try{r=await fetch("/api/public/trt/"+T+(pw?"?pw="+encodeURIComponent(pw):""),{cache:"no-store"})}catch(e){b.innerHTML='<div id="ld">'+E(X.no||"")+'</div>';return}
 if(r.status===401){const e=await r.json().catch(()=>({}));if(e.lang&&window.TRTD)X=TRTD.lbl(e.lang);b.innerHTML='<form class="pw" onsubmit="pw=this.p.value;carrega();return false"><small>pablo anarte</small><b>'+E(X.pw)+'</b><input name="p" type="password" autocomplete="off" autofocus>'+(pw?'<p>'+E(X.mal)+'</p>':'')+'<button>'+E(X.ent)+'</button></form>';const i=b.querySelector("input");i&&i.focus();return}
 if(!r.ok){b.innerHTML='<div id="ld">'+E(X.no||"")+'</div>';return}
 const d=await r.json();document.documentElement.lang=d.lang||"es";document.documentElement.style.background=d.estil.fons;document.body.style.background=d.estil.fons;const m=document.querySelector('meta[name="theme-color"]');m&&(m.content=d.estil.fons);
 TRTV.render(b,d,{tok:T,pw})}
carrega();
</script></body></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
