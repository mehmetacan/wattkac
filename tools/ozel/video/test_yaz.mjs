// 27 Aralık 2026: Google Play kapalı testi için "yoruma TEST yaz" Reels'i (10 sn) ve hikâyesi. Açık tema, sarı maskot araba.
// Kullanım: node tools/ozel/video/test_yaz.mjs <çalışma-klasörü> [kare]   ("kare": yalnızca kontrol kareleri)
import { createRequire } from "node:module"
import { spawn, execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..")
fs.mkdirSync(cikti, { recursive: true })
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    const r = s === "latin" ? "U+0000-00FF,U+2000-206F" : "U+0100-02FF"
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${r}}`
  })
  .join("")
const SURE = 10
const HTML = `<!doctype html><meta charset="utf-8"><style>${FONT}
*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,'Noto Color Emoji',sans-serif;color:#0F1B3D;background:linear-gradient(#fff,#F1F4FD 1500px,#E1E8F3 1500px)}
.k{position:absolute;left:0;top:0;width:1080px;text-align:center}
h1{font-size:104px;font-weight:800;letter-spacing:-4px;line-height:1.12}
.v{display:inline-block;background:#FFCC14;border-radius:26px;padding:4px 44px 14px;margin-top:22px}
.alt{font-size:44px;font-weight:600;color:#475569}
.kol{position:absolute;width:176px;height:176px;border-radius:50%;border:6px dashed #B8C3D6;background:#fff;display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:800;color:#94A3B8}
.kol i{position:absolute;inset:-6px;border-radius:50%;background:#0E7490;color:#fff;font-style:normal;font-size:46px;display:flex;align-items:center;justify-content:center}
.kol.sen{border:8px solid #0F1B3D;background:#FFCC14;color:#0F1B3D;font-size:54px}
.kutu{position:absolute;left:90px;top:830px;width:900px;height:170px;background:#fff;border:3px solid #D5DDEA;border-radius:85px;box-shadow:0 22px 60px rgba(15,27,61,.14);display:flex;align-items:center;padding:0 34px;gap:28px;font-size:64px;font-weight:800;text-align:left}
.kutu .a{width:104px;height:104px;border-radius:50%;background:#E1E8F3;display:flex;align-items:center;justify-content:center;font-size:54px}
.kutu .g{margin-left:auto;font-size:44px;color:#0E7490}
.chip{display:inline-block;background:#0F1B3D;color:#fff;border-radius:99px;font-size:42px;font-weight:700;padding:18px 40px}
</style><body>
<div class="k" id="a" style="top:300px"><h1>Ucuz şarjı bulan<br>uygulama<br><span class="v">12 kişi</span> bekliyor</h1><p class="alt" style="margin-top:44px">WattKaç'ı Android'de ilk deneyenlerden ol</p></div>
<div class="k" id="b" style="top:250px"><h1>Takımda <span class="v">12 koltuk</span></h1><div id="kl"></div></div>
<div class="k" id="c" style="top:0"><h1 style="margin-top:250px"><span id="yer">Yoruma</span><br><span class="v" style="font-size:190px;letter-spacing:-6px;padding:0 60px 20px">TEST</span><br>yaz</h1>
<div class="kutu"><span class="a">🙂</span><span id="yz"></span><span class="g" id="gn">Gönder</span></div>
<p class="alt" style="position:absolute;top:1050px;width:1080px;color:#0F1B3D;font-weight:700" id="oz">Biz sana özelden yazalım 💛</p><p style="position:absolute;top:1135px;width:1080px"><span class="chip">📱 Android telefon yeter</span></p></div>
<svg id="car" style="position:absolute;left:0;top:0" width="1080" height="1920"><g id="cg">
<ellipse cx="0" cy="168" rx="205" ry="17" fill="#C3CBDB"/><rect x="-174" y="80" width="64" height="90" rx="20" fill="#1B2341"/><rect x="110" y="80" width="64" height="90" rx="20" fill="#1B2341"/>
<ellipse cx="-160" cy="-44" rx="26" ry="18" fill="#E0A600"/><ellipse cx="160" cy="-44" rx="26" ry="18" fill="#E0A600"/>
<path d="M-135-50C-120-120-100-170-62-170H62C100-170 120-120 135-50Z" fill="#FFCC14"/><path d="M-108-54C-98-105-84-142-52-142H52C84-142 98-105 108-54Z" fill="#D8ECF4"/><path d="M-55-56L-20-138M-22-56L4-118" stroke="#fff" stroke-opacity=".7" stroke-width="10" stroke-linecap="round"/>
<path d="M-130-56H130C165-56 185-30 185 10V80C185 115 160 134 125 134H-125C-160 134-185 115-185 80V10C-185-30-165-56-130-56Z" fill="#FFCC14"/><path d="M-185 76H185V80C185 115 160 134 125 134H-125C-160 134-185 115-185 80Z" fill="#E0A600"/>
<path d="M8-46L-18-8H-3L-8 20L21-18H4Z" fill="#0F1B3D"/>
<g id="goz"><circle cx="-105" cy="2" r="50" fill="#fff" stroke="#0F1B3D" stroke-width="7"/><circle cx="105" cy="2" r="50" fill="#fff" stroke="#0F1B3D" stroke-width="7"/><g id="bb"><circle cx="-105" cy="2" r="23" fill="#0F1B3D"/><circle cx="105" cy="2" r="23" fill="#0F1B3D"/><circle cx="-97" cy="-7" r="8" fill="#fff"/><circle cx="113" cy="-7" r="8" fill="#fff"/></g></g>
<path id="agiz" fill="none" stroke="#0F1B3D" stroke-width="10" stroke-linecap="round"/>
<rect x="-61" y="104" width="122" height="32" rx="7" fill="#fff" stroke="#0F1B3D" stroke-width="3.5"/><text x="0" y="127" text-anchor="middle" font-size="19" font-weight="800" fill="#0F1B3D" font-family="PJS">WATTKAÇ</text></g></svg>
<script>
const $=i=>document.getElementById(i),kis=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),yay=x=>{x=kis(x);const c=1.70158;return 1+(c+1)*(x-1)**3+c*(x-1)**2},yum=x=>{x=kis(x);return x*x*(3-2*x)}
const K=[];for(let i=0;i<12;i++){const d=document.createElement('div');d.className='kol';d.style.left=(136+(i%4)*211)+'px';d.style.top=(210+Math.floor(i/4)*215)+'px';d.innerHTML=i<11?(i+1)+'<i>TEST</i>':'12';$('kl').append(d);K.push(d)}
const T1=2.7,T2=6
window.kare=(t,hik)=>{
 const s=t<T1?0:t<T2?1:2
 $('a').style.display=s==0?'':'none';$('b').style.display=s==1?'':'none';$('c').style.display=s==2?'':'none'
 if(s==0){$('a').style.transform='scale('+(1+.03*yum(t/T1))+')'}
 if(s==1){const u=t-T1;$('b').style.transform='translateY('+(1-yay(u/.35))*60+'px)'
  K.forEach((d,i)=>{if(i<11){d.children[0].style.transform='scale('+(u<.45+i*.13?0:yay((u-.45-i*.13)/.25))+')'}
   else{const o=u>2.05;d.classList.toggle('sen',o);d.textContent=o?'SEN':'12';d.style.transform='scale('+(o?yay((u-2.05)/.3)*(1.08+.05*Math.sin((u-2.05)*9)):1)+')'}})}
 if(s==2){const u=hik?3:t-T2;$('c').style.transform='scale('+(.9+.1*yay(u/.35))+')'
  const n=kis(Math.floor((u-.6)/.22)+1,0,4),im=!hik&&u<2&&Math.floor(u*3)%2==0?'<span style="color:#0E7490;font-weight:300">|</span>':''
  $('yz').innerHTML='TEST'.slice(0,n)+im;const g=u>1.75&&u<2.05;$('gn').style.transform='scale('+(g?.86:1)+')'
  $('oz').style.opacity=yum((u-1.9)/.3)}
 if(hik){$('yer').textContent='Bu hikâyeye';}
 const zip=s==2?Math.abs(Math.sin(t*5))*16:Math.sin(t*3)*4
 const y=s==0?1420:s==1?1440:1465,o=s==0?1.15:.9
 $('cg').setAttribute('transform','translate(540 '+(y-zip)+') scale('+o+')')
 const gx=s==0?Math.sin(t*2.6)*20:0,gy=s==0?-6:-17;$('bb').setAttribute('transform','translate('+gx+' '+gy+')')
 const kir=(t%2.4)>2.28?.1:1;$('goz').setAttribute('transform','translate(0 '+2*(1-kir)+') scale(1 '+kir+')')
 $('agiz').setAttribute('d',s==0?'M-36 62Q0 40 36 62':'M-44 44Q0 92 44 44')
}
</script>`
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } })
await p.setContent(HTML)
await p.evaluate(() => Promise.all([document.fonts.load("800 90px PJS", "Aığş"), document.fonts.ready]))
const cek = () => p.screenshot({ type: "jpeg", quality: 92 })
if (process.argv[3] === "kare") {
  for (const t of [0, 1.6, 3.6, 5.6, 6.7, 9]) {
    await p.evaluate(t => kare(t), t)
    fs.writeFileSync(path.join(cikti, `k_${t}.jpg`), await cek())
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
await p.evaluate(() => kare(9, true))
fs.writeFileSync(path.join(cikti, "hikaye.jpg"), await p.screenshot({ type: "jpeg", quality: 92 }))
await b.close()
