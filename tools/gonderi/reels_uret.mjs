// WattKaç Reels video üreticisi — açık tema, 1080×1920, 30 fps H.264 + sentezlenmiş stereo ses.
// Kullanım:
//   node tools/gonderi/reels_uret.mjs <girdi.json> --taslak   (media/<grup>/ içine kontrol kareleri + taslak.mp4)
//   node tools/gonderi/reels_uret.mjs <girdi.json>            (docs/reels/<dosya> + queue/<grup>.json)
import { createRequire } from "node:module"
import { execFileSync, spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const BURA = path.dirname(new URL(import.meta.url).pathname)
const KOK = path.resolve(BURA, "../..")
const REKLAM_NOTU =
  "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."

const girdiYol = process.argv[2]
const taslak = process.argv.includes("--taslak")
if (!girdiYol) {
  console.error("Kullanım: node tools/gonderi/reels_uret.mjs <girdi.json> [--taslak]")
  process.exit(1)
}

const veri = JSON.parse(fs.readFileSync(girdiYol, "utf8"))
const hatalar = []
if (!veri.grup || !/^[a-z0-9-]+$/.test(veri.grup)) hatalar.push("grup küçük harf, rakam ve tire olmalı")
if (!veri.dosya || !/^[a-z0-9_-]+\.mp4$/.test(veri.dosya)) hatalar.push("dosya ör. 2026-12-29_ornek.mp4 olmalı")
if (!Array.isArray(veri.sahneler) || veri.sahneler.length < 2 || veri.sahneler.length > 6) {
  hatalar.push("sahneler 2–6 öğe arasında olmalı")
}
if (!Array.isArray(veri.kaynaklar) || !veri.kaynaklar.some(k => k.tur === "resmi")) {
  hatalar.push("kaynaklar içinde en az bir tur:'resmi' kayıt olmalı")
}
if (!taslak) {
  if (!veri.zaman) hatalar.push("zaman eksik")
  if (!veri.kuyruk_basligi) hatalar.push("kuyruk_basligi eksik")
  if (!veri.aciklama) hatalar.push("aciklama eksik")
  if (!Array.isArray(veri.hashtagler) || veri.hashtagler.length < 4) hatalar.push("en az 4 hashtag gerekli")
  const kuyrukDosya = path.join(KOK, "queue", `${veri.grup}.json`)
  if (fs.existsSync(kuyrukDosya)) {
    const mevcut = JSON.parse(fs.readFileSync(kuyrukDosya, "utf8"))
    if (mevcut.some(o => o.durum && o.durum !== "bekliyor")) {
      hatalar.push(`queue/${veri.grup}.json içinde durumu 'bekliyor' olmayan öğe var; değiştirilemez`)
    }
  }
}
if (hatalar.length) {
  console.error("DURDU:\n- " + hatalar.join("\n- "))
  process.exit(1)
}

const esc = s =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

const logoDataUri = f => {
  if (!f) return null
  const p = path.join(KOK, "tools/ozel/logolar", f)
  if (!fs.existsSync(p)) throw new Error(`Logo bulunamadı: tools/ozel/logolar/${f}`)
  const ext = path.extname(f).toLowerCase()
  const mime =
    ext === ".svg" ? "image/svg+xml" : ext === ".webp" ? "image/webp" : ext === ".jpg" ? "image/jpeg" : "image/png"
  return `data:${mime};base64,${fs.readFileSync(p).toString("base64")}`
}

const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${
      s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF" : "U+0100-02FF"
    }}`
  })
  .join("")

const testYazYol = path.join(KOK, "tools/ozel/video/test_yaz.mjs")
const ARABA = fs.existsSync(testYazYol)
  ? (fs.readFileSync(testYazYol, "utf8").match(/<svg id="car"[\s\S]*?<\/svg>/) || [""])[0]
  : ""

const sahneler = veri.sahneler
const zamanlar = [0]
for (const s of sahneler) zamanlar.push(Number((zamanlar[zamanlar.length - 1] + Number(s.sure || 3.5)).toFixed(2)))
const TOPLAM_SURE = zamanlar[zamanlar.length - 1]

const sahneHtml = sahneler
  .map((s, idx) => {
    if (s.tip === "acilis") {
      return `<div class="k" id="s${idx}">
        <div class="marka">⚡ Watt<span>Kaç</span></div>
        <div style="position:absolute;top:520px;width:1080px;padding:0 60px">
          ${s.chip ? `<span class="chip">${esc(s.chip)}</span>` : ""}
          <h1 style="margin-top:34px">${esc(s.baslik).replace(/\n/g, "<br>")}${
        s.vurgu ? `<br><span class="v">${esc(s.vurgu)}</span>` : ""
      }</h1>
          ${s.alt ? `<p class="s" style="font-size:48px;color:#0F1B3D;font-weight:700;margin-top:42px">${esc(s.alt)}</p>` : ""}
        </div>
      </div>`
    }
    if (s.tip === "kapanis") {
      return `<div class="k" id="s${idx}">
        <div class="marka">⚡ Watt<span>Kaç</span></div>
        <div style="position:absolute;top:540px;width:1080px;padding:0 60px">
          <h1>${esc(s.baslik).replace(/\n/g, "<br>")}${
        s.vurgu ? `<br><span class="v">${esc(s.vurgu)}</span>` : ""
      }</h1>
          ${s.chip ? `<p style="margin-top:44px"><span class="chip">${esc(s.chip)}</span></p>` : ""}
          ${
            s.alt
              ? `<p class="s" style="font-size:46px;color:#0F1B3D;font-weight:700;margin-top:34px">${esc(s.alt)}</p>`
              : ""
          }
          ${
            s.kaynak
              ? `<p class="dip" style="margin-top:38px">Kaynak: ${esc(s.kaynak)} · Reklam veya işbirliği değildir.</p>`
              : ""
          }
        </div>
      </div>`
    }
    // tip === "kart"
    const renk = s.renk || "#0E7490"
    const logoUri = logoDataUri(s.logo)
    const logoH = s.logo_yukseklik || 110
    const buyukLen = String(s.buyuk || "").length
    const buyukSize = buyukLen > 12 ? 116 : buyukLen > 8 ? 148 : 210
    const satirlar = (s.satirlar || [])
      .map(
        ([ad, eski, yeni]) =>
          `<div class="f"><span>${esc(ad)}</span><span>${eski ? `<s>${esc(eski)}</s>` : ""}<b>${esc(yeni)}</b></span></div>`
      )
      .join("")
    return `<div class="k" id="s${idx}">
      <div class="marka">⚡ Watt<span>Kaç</span></div>
      <div class="kart" style="--r:${esc(renk)}">
        ${
          logoUri
            ? `<div class="logo-kutu"><img src="${logoUri}" style="max-height:${logoH}px;max-width:680px;object-fit:contain"></div>`
            : `<div class="kurum-ad">${esc(s.ad || "")}</div>`
        }
        ${s.chip ? `<div style="margin-top:16px"><span class="chip-sm">${esc(s.chip)}</span></div>` : ""}
        <div class="y" style="font-size:${buyukSize}px">${esc(s.buyuk || "")}</div>
        ${s.alt_baslik ? `<div class="i">${esc(s.alt_baslik)}</div>` : ""}
        ${s.aciklama ? `<div class="s">${esc(s.aciklama).replace(/\n/g, "<br>")}</div>` : ""}
        ${satirlar}
        ${s.dipnot ? `<div class="s" style="font-size:30px;margin-top:20px">${esc(s.dipnot)}</div>` : ""}
      </div>
    </div>`
  })
  .join("\n")

const HTML = `<!doctype html><meta charset="utf-8"><style>${FONT}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;
  background:radial-gradient(circle at 50% 0%,rgba(255,212,0,.22),transparent 42%),linear-gradient(#fff,#F1F4FD 1500px,#E1E8F3 1500px)}
.marka{position:absolute;top:110px;width:1080px;text-align:center;font-size:44px;font-weight:800;letter-spacing:-1px;color:#0F1B3D}
.marka span{color:#E5A800}
.k{position:absolute;left:0;top:0;width:1080px;height:1920px;text-align:center}
h1{font-size:104px;font-weight:800;letter-spacing:-3.5px;line-height:1.12}
.v{display:inline-block;background:#FFCC14;border-radius:26px;padding:6px 42px 16px;margin-top:18px}
.chip{display:inline-block;background:#0F1B3D;color:#FFD84A;border-radius:99px;font-size:40px;font-weight:800;padding:15px 40px}
.chip-sm{display:inline-block;background:#0F1B3D;color:#FFD84A;border-radius:99px;font-size:32px;font-weight:700;padding:10px 30px}
.kart{position:absolute;left:70px;width:940px;top:240px;background:#fff;border-radius:50px;box-shadow:0 26px 70px rgba(15,27,61,.12);border-top:16px solid var(--r);padding:48px 48px 44px}
.logo-kutu{display:flex;align-items:center;justify-content:center;min-height:120px}
.kurum-ad{font-size:74px;font-weight:800;letter-spacing:-2px;color:#0F1B3D}
.y{font-weight:800;letter-spacing:-5px;line-height:1.05;color:var(--r);margin-top:20px}
.i{font-size:52px;font-weight:800;letter-spacing:-1.5px;line-height:1.2;margin-top:12px}
.s{font-size:38px;font-weight:600;color:#475569;line-height:1.38;margin-top:16px}
.f{display:flex;align-items:center;justify-content:space-between;background:#F8FAFC;border:2px solid #E3E8F0;border-radius:24px;padding:0 32px;height:96px;margin-top:16px;font-size:40px;font-weight:800}
.f s{color:#64748B;font-weight:600;font-size:34px;margin-right:18px}
.f b{color:#0E7490;font-size:48px;letter-spacing:-1px}
.dip{font-size:26px;font-weight:600;color:#64748B;line-height:1.4}
</style><body>
${sahneHtml}
${ARABA}
<script>
const $=i=>document.getElementById(i)
const kis=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const yay=x=>{x=kis(x);const c=1.70158;return 1+(c+1)*(x-1)**3+c*(x-1)**2}
const yum=x=>{x=kis(x);return x*x*(3-2*x)}
const T=${JSON.stringify(zamanlar)}
const N=${sahneler.length}
const TIPLER=${JSON.stringify(sahneler.map(s => s.tip))}
window.kare=t=>{
  let s=N-1;while(s>0&&t<T[s])s--
  const u=t-T[s],dur=T[s+1]-T[s]
  for(let i=0;i<N;i++){$('s'+i).style.display=i===s?'':'none'}
  const el=$('s'+s)
  const g=s?yay(u/0.4):1
  if(TIPLER[s]==='acilis'){
    el.style.transform='scale('+(1+0.03*yum(u/dur))+')'
  }else if(TIPLER[s]==='kapanis'){
    el.style.transform='scale('+(0.92+0.08*g)+')'
  }else{
    el.style.transform='translateX('+(1-g)*(s%2?420:-420)+'px)'
    const rows=[...el.querySelectorAll('.f')]
    rows.forEach((r,i)=>{
      const q=(u-0.55-i*0.25)/0.3
      r.style.opacity=yum(q)
      r.style.transform='translateY('+(1-yay(q))*32+'px)'
    })
  }
  const car=$('car')
  if(car){
    const y=TIPLER[s]==='kart'?1620:1510
    const sc=TIPLER[s]==='kart'?0.62:0.84
    const zip=TIPLER[s]==='kapanis'?Math.abs(Math.sin(t*5))*14:Math.sin(t*3)*4
    car.style.display=''
    $('cg').setAttribute('transform','translate(540 '+(y-zip)+') scale('+sc+')')
    const gx=TIPLER[s]==='acilis'?0:Math.sin(t*2.2)*8
    $('bb').setAttribute('transform','translate('+gx+' -19)')
    const kir=(t%2.4)>2.28?0.1:1
    $('goz').setAttribute('transform','translate(0 '+2*(1-kir)+') scale(1 '+kir+')')
    $('agiz').setAttribute('d',TIPLER[s]==='acilis'?'M-20 58A20 20 0 1 0 20 58A20 20 0 1 0-20 58':'M-44 44Q0 92 44 44')
  }
}
</script>`

const gecici = fs.mkdtempSync(path.join(os.tmpdir(), "wattkac-reels-"))
const sessizMp4 = path.join(gecici, "sessiz.mp4")
const sesWav = path.join(gecici, "ses.wav")

const taslakKlasor = path.join(KOK, "media", veri.grup)
fs.mkdirSync(taslakKlasor, { recursive: true })
const hedefMp4 = taslak ? path.join(taslakKlasor, "taslak.mp4") : path.join(KOK, "docs/reels", veri.dosya)
fs.mkdirSync(path.dirname(hedefMp4), { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
await page.setContent(HTML)
await page.evaluate(() => Promise.all([document.fonts.load("800 90px PJS", "Aığş"), document.fonts.ready]))

const cek = () => page.screenshot({ type: "jpeg", quality: 92 })

// Her sahnenin ortasından kontrol karesi kaydet (görsel doğrulama için)
if (taslak) {
  for (let i = 0; i < sahneler.length; i++) {
    const t = Number(((zamanlar[i] + zamanlar[i + 1]) / 2).toFixed(2))
    await page.evaluate(ts => window.kare(ts), t)
    fs.writeFileSync(path.join(taslakKlasor, `sahne_${i + 1}.jpg`), await cek())
  }
}

// 30 fps video karelerini ffmpeg'e akıt
const fps = 30
const toplamKare = Math.round(TOPLAM_SURE * fps)
const ff = spawn(
  "ffmpeg",
  [
    "-v", "error", "-y",
    "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "-",
    "-c:v", "libx264", "-crf", "18", "-preset", "veryfast",
    "-vf", "scale=out_range=tv,format=yuv420p", "-movflags", "+faststart",
    sessizMp4,
  ],
  { stdio: ["pipe", "inherit", "inherit"] }
)

for (let i = 0; i < toplamKare; i++) {
  await page.evaluate(ts => window.kare(ts), i / fps)
  if (!ff.stdin.write(await cek())) await new Promise(r => ff.stdin.once("drain", r))
}
ff.stdin.end()
const ffCode = await new Promise(r => ff.on("close", r))
await browser.close()
if (ffCode !== 0) {
  console.error(`ffmpeg video kodlama hatası (kod ${ffCode})`)
  process.exit(1)
}

// Sesi üret ve videoyla birleştir
execFileSync("python3", [
  path.join(BURA, "reels_ses.py"),
  sesWav,
  String(TOPLAM_SURE),
  zamanlar.slice(0, -1).join(","),
])
execFileSync("ffmpeg", [
  "-v", "error", "-y",
  "-i", sessizMp4,
  "-i", sesWav,
  "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
  hedefMp4,
])
fs.rmSync(gecici, { recursive: true, force: true })

if (taslak) {
  console.log(`Taslak Reels: media/${veri.grup}/taslak.mp4 (${TOPLAM_SURE} sn)`)
  console.log(`Kontrol kareleri: media/${veri.grup}/sahne_1.jpg .. sahne_${sahneler.length}.jpg`)
  console.log("Kuyruğa yazılmadı. Kontrol karelerini aç, sorun yoksa --taslak olmadan çalıştır.")
  process.exit(0)
}

// Taslak klasörü gereksizse temizle
fs.rmSync(taslakKlasor, { recursive: true, force: true })

const hashtagSatir = veri.hashtagler.map(h => (h.startsWith("#") ? h : `#${h}`)).join(" ")
const tamAciklama = `${veri.aciklama.trim()}\n\n${REKLAM_NOTU}\n\n${hashtagSatir}`
const kuyrukOgesi = [
  {
    grup: veri.grup,
    tur: "reels",
    kaynaklar: veri.kaynaklar,
    durum: "bekliyor",
    deneme: 0,
    ig_media_id: null,
    hata: null,
    id: `${veri.grup.replace(/-/g, "_")}_reels`,
    tip: "reels",
    zaman: veri.zaman,
    baslik: veri.kuyruk_basligi,
    gorseller: [`docs/reels/${veri.dosya}`],
    kapak_ms: veri.kapak_ms ?? 900,
    aciklama: tamAciklama,
  },
]
fs.writeFileSync(path.join(KOK, "queue", `${veri.grup}.json`), JSON.stringify(kuyrukOgesi, null, 1) + "\n", "utf8")
console.log(`Reels hazır: docs/reels/${veri.dosya} (${TOPLAM_SURE} sn)`)
console.log(`Kuyruk: queue/${veri.grup}.json (durum: bekliyor)`)
