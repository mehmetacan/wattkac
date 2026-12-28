// 28 Aralık 2026: "Yarın yılın son salısı" Reels'i (13 sn). Rotawatt %20 + WAT %10, 29 Aralık. Açık tema, çalar saat ve maskot araba.
// Kullanım: node tools/ozel/video/son_sali.mjs <çalışma-klasörü> [kare]   ("kare": yalnızca kontrol kareleri)
import { createRequire } from "node:module"
import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const BURA = path.dirname(new URL(import.meta.url).pathname)
const KOK = path.resolve(BURA, "../../..")
fs.mkdirSync(cikti, { recursive: true })
const LOGO = f => `data:image/svg+xml;base64,${fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")}`
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF" : "U+0100-02FF"}}`
  })
  .join("")
// Maskot araba test_yaz.mjs'deki çizimin aynısı
const ARABA = fs.readFileSync(path.join(BURA, "test_yaz.mjs"), "utf8").match(/<svg id="car"[\s\S]*?<\/svg>/)[0]
const SURE = 13
// DC liste fiyatı → %20 indirimli (Rotawatt kampanya sayfası; liste fiyatları site/tarifeler.json)
const FIYAT = [["Checkpoint", "9,49", "7,59"], ["Zeplin", "12,00", "9,60"], ["Voltgo", "12,40", "9,92"]]
const HTML = `<!doctype html><meta charset="utf-8"><style>${FONT}
*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:linear-gradient(#fff,#F1F4FD 1500px,#E1E8F3 1500px)}
.k{position:absolute;left:0;top:0;width:1080px;height:1920px;text-align:center}
h1{font-size:112px;font-weight:800;letter-spacing:-4px;line-height:1.12}
.v{display:inline-block;background:#FFCC14;border-radius:26px;padding:4px 44px 16px;margin-top:20px}
.chip{display:inline-block;background:#0F1B3D;color:#FFD84A;border-radius:99px;font-size:44px;font-weight:800;padding:16px 44px}
.kart{position:absolute;left:70px;width:940px;top:250px;background:#fff;border-radius:52px;box-shadow:0 26px 70px rgba(15,27,61,.13);border-top:18px solid var(--r);padding:52px 50px 46px}
.y{font-size:290px;font-weight:800;letter-spacing:-14px;line-height:1;color:var(--r);margin-top:18px}
.i{font-size:66px;font-weight:800;letter-spacing:-2px;line-height:1.15}
.s{font-size:42px;font-weight:600;color:#475569;line-height:1.35;margin-top:14px}
.f{display:flex;align-items:center;justify-content:space-between;background:#FFF5EC;border-radius:26px;padding:0 34px;height:104px;margin-top:16px;font-size:46px;font-weight:800}
.f s{color:#64748B;font-weight:600;font-size:40px;margin-right:22px}.f b{color:#C2410C;font-size:56px;letter-spacing:-1.5px}
.saat{position:absolute;left:0;top:0}
</style><body>
<div class="k" id="a"><div style="position:absolute;top:740px;width:1080px"><span class="chip">29 Aralık Salı</span><h1 style="margin-top:34px">Yarın yılın<br><span class="v">son salısı!</span></h1><p class="s" style="font-size:52px;color:#0F1B3D;font-weight:700;margin-top:44px">Şarjda iki indirim birden</p></div></div>
<div class="k" id="b"><div class="kart" style="--r:#F07C22"><img src="${LOGO("rotawatt.svg")}" style="height:120px"><div class="y" id="y1">%20</div><div class="i">indirim</div><div class="s">Şarjı Rotawatt uygulamasından başlat<br><b style="color:#0F1B3D">25 anlaşmalı ağda</b> geçerli</div>
${FIYAT.map(([a, e, y]) => `<div class="f"><span>${a}</span><span><s>${e}</s><b>${y} TL</b></span></div>`).join("")}<div class="s" style="font-size:32px;margin-top:20px">DC şarj, kWh başına</div></div></div>
<div class="k" id="c"><div class="kart" style="--r:#0F9E96;top:330px"><img src="${LOGO("wat.svg")}" style="height:190px"><div class="y" id="y2">%10</div><div class="i">indirim</div><div class="s">WAT istasyonlarında<br><b style="color:#0F1B3D">tüm AC ve DC şarjlarda</b></div><div class="s" style="font-size:36px;margin-top:22px">Uygulamaya kayıtlı kartla öde, kod gerekmez</div></div></div>
<div class="k" id="d"><div style="position:absolute;top:690px;width:1080px"><h1>Alarmını kur,<br><span class="v">salı şarj et!</span></h1><p style="margin-top:44px"><span class="chip">00.00 – 23.59</span></p><p class="s" style="font-size:46px;color:#0F1B3D;font-weight:700;margin-top:34px">Fiyatlar haritada: wattkac.com</p></div></div>
<svg class="saat" width="1080" height="1920"><g id="sg"><g stroke="#0F1B3D" stroke-width="13" stroke-linecap="round" fill="none"><path d="M-72 118L-96 152M72 118L96 152"/><g id="dal"><path d="M-172-128Q-200-88-180-48M172-128Q200-88 180-48"/><path d="M-204-148Q-240-92-212-34M204-148Q240-92 212-34" stroke-width="9"/></g></g>
<circle cx="-86" cy="-112" r="52" fill="#FFCC14" stroke="#0F1B3D" stroke-width="11"/><circle cx="86" cy="-112" r="52" fill="#FFCC14" stroke="#0F1B3D" stroke-width="11"/><circle r="140" fill="#fff" stroke="#0F1B3D" stroke-width="15"/><circle r="112" fill="#FFF6D6"/>
<g stroke="#0F1B3D" stroke-width="10" stroke-linecap="round"><path d="M0-98V-84M0 98V84M-98 0H-84M98 0H84"/><path d="M0 0V-68" stroke-width="14" id="yel"/><path d="M0 0L44 26" stroke-width="14"/></g><circle r="13" fill="#0F9E96"/></g></svg>
${ARABA}
<script>
const $=i=>document.getElementById(i),kis=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),yay=x=>{x=kis(x);const c=1.70158;return 1+(c+1)*(x-1)**3+c*(x-1)**2},yum=x=>{x=kis(x);return x*x*(3-2*x)}
const T=[0,2.7,6.9,9.7,13],F=[...document.querySelectorAll('.f')]
window.kare=t=>{
 let s=3;while(s>0&&t<T[s])s--;const u=t-T[s]
 'abcd'.split('').forEach((k,i)=>{$(k).style.display=i==s?'':'none'})
 const g=s?yay(u/.4):1;$('abcd'[s]).style.transform=s==0?'scale('+(1+.03*yum(u/2.7))+')':s==3?'scale('+(.9+.1*g)+')':'translateX('+(1-g)*(s==1?500:-500)+'px)'
 const say=(e,h)=>{$(e).textContent='%'+Math.round(h*yum((u-.25)/.6))}
 if(s==1){say('y1',20);F.forEach((e,i)=>{const q=(u-1.1-i*.3)/.3;e.style.opacity=yum(q);e.style.transform='translateY('+(1-yay(q))*40+'px)'})}
 if(s==2)say('y2',10)
 // saat: açılış ve kapanışta çalar
 const cal=s==0||s==3;document.querySelector('.saat').style.display=cal?'':'none'
 if(cal){const z=(t%1.2)<.75,r=z?Math.sin(t*62)*7:0;$('sg').setAttribute('transform','translate(540 '+(s==0?500:455)+') scale('+(s==0?1.12:1.0*g)+') rotate('+r+')');$('dal').style.opacity=z?1:.15}
 // araba
 const y=[1480,1590,1440,1480][s],o=[.78,.58,.95,.85][s],zip=s==3?Math.abs(Math.sin(t*5))*16:Math.sin(t*3)*4
 $('car').style.display='';$('cg').setAttribute('transform','translate('+(540+(s==1?(1-yum(u/.6))*-760:0))+' '+(y-zip)+') scale('+o+')')
 const gy=[-19,-19,-19,-19][s],gx=s==0?0:Math.sin(t*2.2)*8;$('bb').setAttribute('transform','translate('+gx+' '+gy+')')
 const kir=(t%2.4)>2.28?.1:1;$('goz').setAttribute('transform','translate(0 '+2*(1-kir)+') scale(1 '+kir+')')
 $('agiz').setAttribute('d',s==0?'M-20 58A20 20 0 1 0 20 58A20 20 0 1 0-20 58':'M-44 44Q0 92 44 44')
}
</script>`
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } })
await p.setContent(HTML)
await p.evaluate(() => Promise.all([document.fonts.load("800 90px PJS", "Aığş"), document.fonts.ready]))
const cek = () => p.screenshot({ type: "jpeg", quality: 92 })
if (process.argv[3] === "kare") {
  for (const t of [0, 1.7, 4, 6.5, 8.6, 11.5]) {
    await p.evaluate(t => kare(t), t)
    fs.writeFileSync(path.join(cikti, `k_${String(t).padStart(4, "0")}.jpg`), await cek())
  }
} else {
  const f = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "30", "-i", "-", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-vf", "scale=out_range=tv,format=yuv420p", "-movflags", "+faststart", path.join(cikti, "sessiz.mp4")], { stdio: ["pipe", "inherit", "inherit"] })
  for (let i = 0; i < SURE * 30; i++) {
    await p.evaluate(t => kare(t), i / 30)
    if (!f.stdin.write(await cek())) await new Promise(r => f.stdin.once("drain", r))
  }
  f.stdin.end()
  await new Promise(r => f.on("close", r))
}
await b.close()
