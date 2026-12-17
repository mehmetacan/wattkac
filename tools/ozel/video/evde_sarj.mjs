// "Evde şarj etmek ne kadar mantıklı?" Reels videosu (1080x1920, 30 fps, sessiz; seslendirme kullanıcıdan)
// Hesap: Ekim 2026 fiyatları. Ulusal tarife 3,24 / 4,86 TL; SKTT 6,97 TL; ev 200 + araç 200 kWh/ay.
// Kullanım: node tools/ozel/video/evde_sarj.mjs <çıktı-klasörü> [kare]   (kare: yalnızca anahtar kareleri PNG olarak çizer)
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { spawn, execFileSync } from "node:child_process"
const { chromium } = createRequire(import.meta.url)("playwright")

const [cikti, mod] = process.argv.slice(2)
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..")
const b64 = (f, m) => `data:${m};base64,` + fs.readFileSync(path.join(KOK, f)).toString("base64")
const FATURA = b64("tools/ozel/video/varlik/ornek_fatura_2025_2026.png", "image/png")
const LOGO = b64("media/logo/wattkac-yazi-acik-zemin.png", "image/png")
const FONT = ["latin-ext", "latin"]
  .map(
    s =>
      `@font-face{font-family:PJS;src:url(${b64(`site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`, "font/woff2")}) format('woff2');font-weight:200 800}`,
  )
  .join("")

// Sahne süreleri seslendirme metnine göre (≈2,4 kelime/sn + nefes payı)
export const SAHNE = [
  { ad: "soru", d: 6 },
  { ad: "kural", d: 8.5 },
  { ad: "gecis", d: 9.5 },
  { ad: "ortalama", d: 8.5 },
  { ad: "arac", d: 11 },
  { ad: "gercek", d: 9 },
  { ad: "karsilastirma", d: 12 },
  { ad: "akilli", d: 9 },
  { ad: "fatura", d: 10 },
  { ad: "zaten", d: 10.5 },
  { ad: "kapanis", d: 5.5 },
]

const I = {
  ev: c =>
    `<svg viewBox="0 0 64 64" width="${c}" height="${c}"><path d="M8 30 32 10l24 20v26H8z" fill="#E8F1FF" stroke="#0F1B3D" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 56V40h12v16" fill="#fff" stroke="#0F1B3D" stroke-width="3.5"/><path d="M33 20l-6 9h5l-2 7 7-10h-5z" fill="#E5A800"/></svg>`,
  arac: c =>
    `<svg viewBox="0 0 80 48" width="${c}" height="${c * 0.6}"><path d="M8 30l6-14c1.5-3 4-5 8-5h30c4 0 6.5 2 8.5 5l7 14h4a4 4 0 0 1 4 4v6H4v-6a4 4 0 0 1 4-4z" fill="#0E7490"/><path d="M20 16h14v12H15zM39 16h13l5 12H39z" fill="#CFFAFE"/><circle cx="20" cy="40" r="7" fill="#0F1B3D"/><circle cx="60" cy="40" r="7" fill="#0F1B3D"/><circle cx="20" cy="40" r="3" fill="#fff"/><circle cx="60" cy="40" r="3" fill="#fff"/></svg>`,
}

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D}
body{background:radial-gradient(900px 600px at 50% -5%,rgba(255,212,0,.25),transparent 70%),radial-gradient(800px 700px at 0% 100%,rgba(14,116,144,.09),transparent 70%),radial-gradient(700px 600px at 100% 85%,rgba(16,185,129,.07),transparent 70%),#fff}
.sc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:300px 70px 420px;text-align:center;opacity:0}
.top{position:absolute;top:150px;left:0;right:0;display:flex;justify-content:center}.top img{height:64px}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px;font-size:34px;padding:12px 34px}
.y{background:#FFD400;border-radius:20px;padding:0 18px 8px}
.h1{font-size:96px;font-weight:800;letter-spacing:-3px;line-height:1.05}
.h2{font-size:58px;font-weight:800;letter-spacing:-1.5px;line-height:1.15}
.p{font-size:40px;font-weight:600;color:#334155;line-height:1.4}
.dev{font-size:220px;font-weight:800;letter-spacing:-8px;line-height:1}
.kart{background:#fff;border:3px solid #E3E8F0;border-radius:36px;box-shadow:0 20px 50px rgba(15,27,61,.08);padding:34px 40px}
.kirmizi{color:#DC2626}.yesil{color:#059669}
.kaynak{position:absolute;left:80px;right:80px;bottom:330px;font-size:24px;color:#7A869C;font-weight:600}
.cub{position:relative;width:860px;height:64px;border-radius:32px;background:#EEF2F7;overflow:visible}
.cub .dol{position:absolute;left:0;top:0;bottom:0;border-radius:32px;width:0}
.cub .lim{position:absolute;top:-22px;bottom:-22px;width:6px;border-radius:3px;background:#0F1B3D}
.cub .liml{position:absolute;top:-66px;font-size:28px;font-weight:800;transform:translateX(-50%);white-space:nowrap}
.sut{display:flex;gap:46px;align-items:flex-end;height:640px}
.sut>div{display:flex;flex-direction:column;align-items:center;gap:16px}
.sut .s{width:190px;border-radius:26px 26px 12px 12px;background:#CBD5E1;height:0}
.sut b{font-size:44px;font-weight:800}.sut span{font-size:34px;font-weight:700;color:#5B6680}
.akis{display:flex;flex-direction:column;align-items:center;gap:22px}
.ok{font-size:60px;color:#94A3B8;font-weight:800;line-height:1}
.yb{display:flex;flex-direction:column;gap:30px;width:940px;text-align:left}
.yb .r{display:flex;flex-direction:column;gap:10px}
.yb .l{font-size:32px;font-weight:700;color:#334155;display:flex;justify-content:space-between}
.yb .l b{font-size:40px;color:#0F1B3D}
.yb .t{height:54px;border-radius:27px;background:#EEF2F7}
.yb .f{height:100%;border-radius:27px;width:0}
.iki{display:flex;gap:28px;width:940px}.iki .kart{flex:1;padding:34px 24px}
.iki .kart small{display:block;font-size:28px;font-weight:700;color:#5B6680;line-height:1.3}.iki .kart b{display:block;font-size:64px;font-weight:800;letter-spacing:-2px;margin-top:12px}`

// Öğeler: class "a" + data-at (sn) + data-fx (up|pop|fade|left). Sayaç: .cnt data-at data-dur data-from data-to data-dec data-suf. Çubuk: data-w / data-h (+data-at, data-dur)
const S = []
S.push(`<div class="sc" id="s0">
  <div class="a" data-at="0.2" data-fx="pop" style="display:flex;align-items:flex-end;gap:30px">${I.ev(230)}<span class="a" data-at="0.6" data-fx="left">${I.arac(250)}</span></div>
  <div class="h1 a" data-at="0.9" data-fx="up" style="margin-top:60px">Evde şarj etmek<br>gerçekten <span class="y">ucuz mu?</span></div>
  <div class="h2 a" data-at="2.6" data-fx="up" style="margin-top:56px;color:#0E7490">2027'de cevap değişiyor</div></div>`)
S.push(`<div class="sc" id="s1">
  <div class="a" data-at="0.1" data-fx="fade"><span class="chip">EPDK · yeni kural</span></div>
  <div class="sut a" data-at="0.3" data-fx="fade" style="margin-top:40px">
    <div><b class="a" data-at="1.0" data-fx="fade">5.000</b><div class="s" data-h="480" data-at="0.4" data-dur="0.8"></div><span>2025</span></div>
    <div><b class="a" data-at="1.4" data-fx="fade">4.000</b><div class="s" data-h="384" data-at="0.8" data-dur="0.8"></div><span>2026</span></div>
    <div><b class="a kirmizi" data-at="1.9" data-fx="pop">3.000</b><div class="s" data-h="288" data-at="1.2" data-dur="0.8" style="background:#DC2626"></div><span style="color:#0F1B3D">2027</span></div></div>
  <div class="h1 a" data-at="3.0" data-fx="up" style="margin-top:56px">Yılda <span class="y">3.000 kWh</span></div>
  <div class="p a" data-at="4.6" data-fx="up" style="margin-top:26px">Ayda ortalama <b>250 kWh</b> · indirimli tarifenin sınırı</div></div>`)
S.push(`<div class="sc" id="s2">
  <div class="akis">
    <div class="kart a" data-at="0.2" data-fx="up"><div class="h2">Sınırı aştın</div></div>
    <div class="ok a" data-at="1.0" data-fx="fade">↓</div>
    <div class="kart a" data-at="1.4" data-fx="up"><div class="h2">Aştığın ayı izleyen<br><span class="y">3. aydan</span> itibaren</div></div>
    <div class="ok a" data-at="2.4" data-fx="fade">↓</div>
    <div class="kart a" data-at="2.8" data-fx="pop" style="border-color:#DC2626"><div class="h2">Evdeki elektriğin <span class="kirmizi">tamamı</span><br>SKTT'den faturalanır</div></div></div>
  <div class="p a" data-at="5.6" data-fx="up" style="margin-top:56px">⚠️ 2026 tüketimin de sayılıyor</div></div>`)
S.push(`<div class="sc" id="s3">
  <div class="a" data-at="0.2" data-fx="pop">${I.ev(200)}</div>
  <div class="h2 a" data-at="0.5" data-fx="up" style="margin-top:30px">Ortalama bir ev</div>
  <div class="h1 a" data-at="0.9" data-fx="up" style="margin-top:16px">200 kWh <span style="font-size:56px;letter-spacing:0">/ ay</span></div>
  <div class="a" data-at="2.2" data-fx="fade" style="margin-top:120px">
    <div class="cub"><div class="dol" data-w="573" data-at="2.4" data-dur="1.4" style="background:#10B981"></div><div class="lim" style="left:716px"></div><div class="liml" style="left:719px">3.000 sınırı</div></div>
    <div class="p" style="margin-top:22px;display:flex;justify-content:space-between;width:860px"><span>Yılda <b class="cnt" data-at="2.4" data-dur="1.4" data-from="0" data-to="2400" data-dec="0" data-suf=" kWh">0</b></span><b class="yesil a" data-at="3.9" data-fx="pop">Sınırın altında ✓</b></div></div>
  <div class="kart a" data-at="4.8" data-fx="up" style="margin-top:56px"><div class="p">Aylık fatura</div><div class="h1"><span class="cnt" data-at="5.0" data-dur="1.2" data-from="0" data-to="648" data-dec="0" data-suf=" TL">0</span></div></div>
  <div class="kaynak">Tek zamanlı mesken tarifesi, vergiler dahil 3,24 TL/kWh (ilk 240 kWh)</div></div>`)
S.push(`<div class="sc" id="s4">
  <div class="a" data-at="0.2" data-fx="fade" style="display:flex;align-items:center;gap:26px">${I.ev(150)}<span class="h1">+</span><span class="a" data-at="0.5" data-fx="left">${I.arac(190)}</span></div>
  <div class="h2 a" data-at="0.9" data-fx="up" style="margin-top:26px">200 + 200 = <span class="y">400 kWh / ay</span></div>
  <div class="a" data-at="2.3" data-fx="fade" style="margin-top:110px">
    <div class="cub"><div class="dol" data-w="860" data-at="2.5" data-dur="1.6" style="background:linear-gradient(90deg,#10B981 0%,#10B981 58%,#DC2626 63%,#DC2626)"></div><div class="lim" style="left:537px"></div><div class="liml" style="left:540px">3.000 sınırı</div></div>
    <div class="p" style="margin-top:22px;display:flex;justify-content:space-between;width:860px"><span>Yılda <b class="cnt" data-at="2.5" data-dur="1.6" data-from="0" data-to="4800" data-dec="0" data-suf=" kWh">0</b></span><b class="kirmizi a" data-at="4.2" data-fx="pop">Sınır aşıldı</b></div></div>
  <div class="p a" data-at="5.2" data-fx="up" style="margin-top:50px">SKTT · Ekim 2026: <b>6,97 TL/kWh</b></div>
  <div class="kart a" data-at="6.4" data-fx="up" style="margin-top:34px;border-color:#DC2626"><div class="p">Aylık fatura</div><div class="h1 kirmizi"><span class="cnt" data-at="6.6" data-dur="1.8" data-from="648" data-to="2788" data-dec="0" data-suf=" TL">648 TL</span></div></div>
  <div class="kaynak">SKTT = (PTF + YEKDEM) × 1,05 + dağıtım + vergiler · Ekim 2026 piyasa fiyatı; her ay değişir</div></div>`)
S.push(`<div class="sc" id="s5">
  <div class="h2 a" data-at="0.2" data-fx="up">Aracın her kWh'i evde</div>
  <div class="dev kirmizi" style="margin-top:30px"><span class="cnt" data-at="0.7" data-dur="1.8" data-from="0" data-to="10.70" data-dec="2" data-suf="">0</span></div>
  <div class="h2 a" data-at="2.4" data-fx="fade" style="margin-top:6px">TL'ye geliyor</div>
  <div class="kart a" data-at="3.6" data-fx="up" style="margin-top:70px;width:900px"><div class="p">Çünkü evin kendi elektriği de<br><b>3,24 → 6,97 TL</b>'ye çıkıyor</div></div>
  <div class="p a" data-at="5.4" data-fx="fade" style="margin-top:40px;font-size:32px;color:#5B6680">(2.788 − 648) ÷ 200 kWh = 10,70 TL</div></div>`)
const yb = ([ad, v, renk], at, vur) =>
  `<div class="r a" data-at="${at}" data-fx="fade"><div class="l"><span${vur ? ' style="color:#0F1B3D;font-weight:800"' : ""}>${ad}</span><b style="color:${renk}"><span class="cnt" data-at="${at + 0.1}" data-dur="1" data-from="0" data-to="${v}" data-dec="2" data-suf=" TL">0</span></b></div><div class="t"><div class="f" data-w="${Math.round((v / 15) * 940)}" data-at="${at + 0.1}" data-dur="1" style="background:${renk}"></div></div></div>`
S.push(`<div class="sc" id="s6">
  <div class="h2 a" data-at="0.1" data-fx="up" style="margin-bottom:56px">1 kWh şarj kaç TL?</div>
  <div class="yb">
    ${yb(["Evde · SKTT'ye geçince", 10.7, "#DC2626"], 0.5)}
    ${yb(["Dışarıda AC · kampanyasız", 9.9, "#94A3B8"], 2.2)}
    ${yb(["Dışarıda AC · WattKaç kampanyalı", 7.9, "#059669"], 3.6, true)}
    ${yb(["Dışarıda DC · WattKaç kampanyalı", 11.0, "#0E7490"], 4.8, true)}
    ${yb(["Dışarıda DC · kampanyasız", 15.0, "#94A3B8"], 6.0)}</div>
  <div class="kart a" data-at="8.0" data-fx="pop" style="margin-top:56px;border-color:#059669"><div class="h2">Kampanyalı AC, evden <span class="yesil">%26 ucuz</span></div></div>
  <div class="kaynak">Dışarıdaki fiyatlar ortalama değerlerdir; istasyona göre değişir</div></div>`)
S.push(`<div class="sc" id="s7">
  <div class="a" data-at="0.1" data-fx="fade"><span class="chip" style="background:#059669">Akıllı karışım</span></div>
  <div class="h2 a" data-at="0.5" data-fx="up" style="margin-top:40px">Evde yılda 3.000'in altında kal,<br>gerisini <span class="y">kampanyalı istasyonda</span> şarj et</div>
  <div class="iki" style="margin-top:60px">
    <div class="kart a" data-at="2.4" data-fx="up"><small>Hepsi evde<br>(SKTT)</small><b class="kirmizi">2.788 TL</b><small>/ ay</small></div>
    <div class="kart a" data-at="3.2" data-fx="up" style="border-color:#059669"><small>Ev limit altı +<br>kampanyalı AC</small><b class="yesil">2.026 TL</b><small>/ ay</small></div></div>
  <div class="h2 a" data-at="4.6" data-fx="fade" style="margin-top:60px">Yılda yaklaşık</div>
  <div class="dev yesil" style="font-size:180px"><span class="cnt" data-at="4.8" data-dur="1.6" data-from="0" data-to="9100" data-dec="0" data-suf=" TL">0</span></div>
  <div class="h2 a" data-at="6.0" data-fx="fade">cebinde kalır</div></div>`)
S.push(`<div class="sc" id="s8">
  <div class="a" data-at="0.1" data-fx="fade"><span class="chip">Faturana bak</span></div>
  <div class="h2 a" data-at="0.4" data-fx="up" style="margin-top:34px">2026 tüketimin<br><span class="y">3.000 kWh</span>'yi geçmesin</div>
  <div class="a" data-at="0.8" data-fx="fade" style="position:relative;margin-top:44px;width:920px;height:700px;border-radius:32px;overflow:hidden;border:3px solid #E3E8F0;background:#fff;box-shadow:0 20px 50px rgba(15,27,61,.10)">
    <img class="zoom" data-at="3.0" data-dur="2.0" src="${FATURA}" style="position:absolute;left:0;top:0;width:400px;transform-origin:0 0">
    <div class="a" data-at="5.2" data-fx="fade" style="position:absolute;left:12px;right:12px;top:356px;height:58px;border:6px solid #DC2626;border-radius:16px;background:rgba(255,212,0,.18)"></div>
    <div class="a" data-at="0.8" data-fx="fade" style="position:absolute;right:18px;top:16px;background:#0F1B3D;color:#fff;font-size:24px;font-weight:800;border-radius:999px;padding:6px 18px">Örnek fatura</div></div>
  <div class="p a" data-at="6.0" data-fx="up" style="margin-top:36px">Dönem tablosunda <b>2026</b> satırının<br><b>Toplam (kWh)</b> değerine bak</div></div>`)
S.push(`<div class="sc" id="s9">
  <div class="a" data-at="0.1" data-fx="fade"><span class="chip">Peki ev zaten 3.000'i geçiyorsa?</span></div>
  <div class="a" data-at="1.6" data-fx="pop" style="margin-top:50px;font-size:150px;line-height:1">😎</div>
  <div class="h1 a" data-at="2.0" data-fx="pop" style="margin-top:20px">Salla <span class="y">gitsin!</span></div>
  <div class="kart a" data-at="4.0" data-fx="up" style="margin-top:56px;width:920px"><div class="p">Fatura zaten SKTT'den geliyor,<br>aracın her kWh'i sadece</div><div class="h1 yesil" style="margin-top:10px"><span class="cnt" data-at="4.3" data-dur="1.2" data-from="0" data-to="6.97" data-dec="2" data-suf=" TL">0</span></div><div class="p a" data-at="5.6" data-fx="fade" style="font-size:32px;margin-top:8px">Kampanyalı AC'den (7,90) bile ucuz</div></div>
  <div class="h2 a" data-at="7.0" data-fx="up" style="margin-top:46px">Evde şarjın keyfini çıkar 🔌</div></div>`)
S.push(`<div class="sc" id="s10">
  <img class="a" data-at="0.2" data-fx="pop" src="${LOGO}" style="width:760px">
  <div class="h2 a" data-at="0.9" data-fx="up" style="margin-top:50px">Güncel şarj kampanyaları</div>
  <div class="h2 a" data-at="1.4" data-fx="up" style="margin-top:20px;color:#0E7490">@wattkac · wattkac.com</div>
  <div class="kaynak" style="bottom:300px">Ekim 2026 fiyatlarıyla örnek hesap: ev 200 + araç 200 kWh/ay. SKTT her ay piyasaya göre değişir. Reklam veya iş birliği değildir.</div></div>`)

const JS = `
const SA=${JSON.stringify(SAHNE)};
const eo=x=>1-Math.pow(1-Math.min(Math.max(x,0),1),3);
const bt=x=>{x=Math.min(Math.max(x,0),1);const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const fmt=(v,d)=>{const s=v.toFixed(d).split('.');s[0]=s[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.');return s.join(',')};
window.setT=function(i,t){
  document.querySelectorAll('.sc').forEach((el,k)=>{el.style.opacity=0}); document.querySelector('.top').style.opacity=i===SA.length-1?0:1;
  const sc=document.getElementById('s'+i), d=SA[i].d;
  sc.style.opacity=Math.min(eo(t/0.35), i===SA.length-1?1:eo((d-t)/0.3));
  sc.querySelectorAll('.a').forEach(e=>{const p=(t-+e.dataset.at)/0.55, fx=e.dataset.fx;
    const q=eo(p); e.style.opacity=q;
    e.style.transform= fx==='up'?'translateY('+(1-q)*50+'px)': fx==='left'?'translateX('+(1-q)*-140+'px)': fx==='pop'?'scale('+(p<=0?0.6:0.6+0.4*bt(p))+')':'none';});
  sc.querySelectorAll('[data-w]').forEach(e=>{e.style.width=(+e.dataset.w*eo((t-+e.dataset.at)/+e.dataset.dur))+'px'});
  sc.querySelectorAll('[data-h]').forEach(e=>{e.style.height=(+e.dataset.h*eo((t-+e.dataset.at)/+e.dataset.dur))+'px'});
  sc.querySelectorAll('.zoom').forEach(e=>{const q=eo((t-+e.dataset.at)/+e.dataset.dur);
    const sA=700/1309, xA=(920-400*sA)/2, yA=0, sB=2.2, xB=8, yB=385-1021*2.2;
    const sc_=sA+(sB-sA)*q, x=xA+(xB-xA)*q, y=yA+(yB-yA)*q;
    e.style.transform='translate('+x+'px,'+y+'px) scale('+sc_+')';});
  sc.querySelectorAll('.cnt').forEach(e=>{const q=eo((t-+e.dataset.at)/+e.dataset.dur);const f=+e.dataset.from,to=+e.dataset.to;
    e.textContent=fmt(f+(to-f)*q,+e.dataset.dec)+e.dataset.suf});
};`
const HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="top"><img src="${LOGO}"></div>${S.join("")}<script>${JS}</script></body></html>`

const FPS = 30
const b = await chromium.launch()
fs.mkdirSync(cikti, { recursive: true })
async function sayfa() {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } })
  await p.setContent(HTML, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  return p
}

if (mod === "kare") {
  const p = await sayfa()
  for (const [i, s] of SAHNE.entries()) {
    await p.evaluate(([no, t]) => setT(no, t), [i, s.d - 0.4])
    await p.screenshot({ path: path.join(cikti, `kare_${i}_${s.ad}.png`) })
  }
  await b.close()
  process.exit(0)
}

async function sahne(i) {
  const p = await sayfa(),
    s = SAHNE[i],
    n = Math.round(s.d * FPS)
  const gec = path.join(cikti, `.s${i}.tmp.mp4`),
    son = path.join(cikti, `s${i}.mp4`)
  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(FPS),
      "-c:v",
      "mjpeg",
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(FPS),
      gec,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  )
  for (let f = 0; f < n; f++) {
    await p.evaluate(([no, t]) => setT(no, t), [i, f / FPS])
    const buf = await p.screenshot({ type: "jpeg", quality: 92 })
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r))
  }
  ff.stdin.end()
  await new Promise((r, j) => ff.on("close", c => (c === 0 ? r() : j(new Error("ffmpeg " + c)))))
  fs.renameSync(gec, son)
  await p.close()
  console.log("sahne", i, s.ad, "tamam")
}
const sira = SAHNE.map((_, i) => i)
const ISCI = 3
await Promise.all(
  Array.from({ length: ISCI }, async () => {
    while (sira.length) await sahne(sira.shift())
  }),
)
await b.close()
fs.writeFileSync(path.join(cikti, "liste.txt"), SAHNE.map((_, i) => `file 's${i}.mp4'`).join("\n"))
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  path.join(cikti, "liste.txt"),
  "-c",
  "copy",
  path.join(cikti, "evde_sarj.mp4"),
])
console.log("bitti", path.join(cikti, "evde_sarj.mp4"))
