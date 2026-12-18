// Kasım 2026 şarj ağı kampanya şampiyonu: Astor Şarj → astor_sampiyon/post.jpg, hikaye.jpg
// Fotoğraf: kullanıcının kendi çekimi (kırpım, parlamalar bastırılmış: tools/ozel/foto/astor_kasim_post.jpg / astor_kasim_hikaye.jpg, ilk argümandaki klasörde)
// Kullanım: node tools/ozel/kasim_2026_sampiyon_astor.mjs tools/ozel/foto <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const [FOTO, cikti] = process.argv.slice(2)
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const d64 = (f, m) => `data:${m};base64,` + fs.readFileSync(f).toString("base64")
const LOGO = d64(path.join(KOK, "tools/ozel/logolar/astor.webp"), "image/webp")
const FP = d64(path.join(FOTO, "astor_kasim_post.jpg"), "image/jpeg"),
  FH = d64(path.join(FOTO, "astor_kasim_hikaye.jpg"), "image/jpeg")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const f = path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)
    return fs.existsSync(f)
      ? `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2');font-weight:200 800}`
      : ""
  })
  .join("")
const YESIL = "#0B7A55"

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,'Plus Jakarta Sans',sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;overflow:hidden;text-align:center;background:radial-gradient(760px 460px at 50% 0,rgba(255,212,0,.20),transparent 70%),radial-gradient(700px 500px at 0 100%,rgba(16,185,129,.10),transparent 70%),radial-gradient(700px 500px at 100% 100%,rgba(14,116,144,.08),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:30px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.kupa{display:inline-flex;align-items:center;gap:12px;font-weight:800;letter-spacing:1.5px;background:linear-gradient(135deg,#FFE15C,#FFC400 55%,#F0A500);color:#0F1B3D;border-radius:999px;box-shadow:0 10px 30px rgba(240,165,0,.35)}
.logo{display:flex;align-items:center;justify-content:center;gap:22px}
.logo span{font-weight:800;letter-spacing:-1px;color:${YESIL}}
.foto{position:relative;margin:0 auto;border-radius:36px;overflow:hidden;border:6px solid #fff;box-shadow:0 30px 70px rgba(15,27,61,.25),0 0 0 2px #E3E8F0}
.foto img{width:100%;height:100%;object-fit:cover;display:block}
.fiyat{position:absolute;left:50%;transform:translateX(-50%);display:flex;gap:14px;background:#fff;border-radius:26px;padding:14px 18px;box-shadow:0 16px 40px rgba(15,27,61,.25);white-space:nowrap}
.fiyat div{border-radius:18px;padding:8px 22px;text-align:center}
.fiyat small{display:block;font-size:18px;font-weight:800;letter-spacing:1px;color:#5B6680}
.fiyat b{font-size:46px;font-weight:800;letter-spacing:-1.5px}.fiyat b i{font-style:normal;font-size:20px;letter-spacing:0;color:#5B6680;margin-left:4px}
.dc{background:#E8F7F0}.dc b{color:${YESIL}}
.alt{position:absolute;left:70px;right:70px;bottom:38px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}
.sb{display:flex;align-items:flex-start;gap:22px;text-align:left;background:#fff;border:2px solid #E3E8F0;border-radius:28px;padding:28px 30px;margin-top:20px;box-shadow:0 8px 24px rgba(15,27,61,.05)}
.sb i{flex:none;width:58px;height:58px;border-radius:18px;background:#E8F7F0;font-style:normal;display:flex;align-items:center;justify-content:center;font-size:30px}
.sb h3{font-size:33px;font-weight:800;letter-spacing:-.5px}.sb p{font-size:24.5px;color:#475569;line-height:1.4;margin-top:4px}`

const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const LG = (ik, yz) =>
  `<div class="logo"><img src="${LOGO}" style="height:${ik}px"><span style="font-size:${yz}px">ASTOR ŞARJ</span></div>`
const FIYAT = top =>
  `<div class="fiyat" style="${top}"><div class="dc"><small>DC</small><b>10,90<i>TL/kWh</i></b></div><div><small>AC</small><b>8,99<i>TL/kWh</i></b></div></div>`
const ALT = `<div class="alt">Fiyat: Astor Şarj resmi duyurusu, güncel Astor uygulamasıyla başlatılan şarjda, 31 Aralık 2026'ya kadar (liste fiyatı DC 13,99 / AC 9,89). Fotoğraf ve seçim WattKaç'ın; <b>reklam veya iş birliği değildir.</b> @wattkac</div>`

const kapak = `<div class="s" style="width:1080px;height:1350px;padding:0">
  <div style="position:relative;height:780px;overflow:hidden"><img src="${FP}" style="width:100%;height:100%;object-fit:cover;display:block">
   <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,0) 62%,rgba(255,255,255,.85) 90%,#fff)"></div></div>
  <div style="margin-top:-92px;position:relative"><span class="kupa" style="font-size:25px;padding:12px 30px">🏆 KASIM 2026 ŞAMPİYONU</span></div>
  <div style="margin-top:24px">${LG(104, 74)}</div>
  <div style="font-size:46px;font-weight:800;letter-spacing:-1.4px;line-height:1.1;margin-top:16px">Kasım'ın şarj ağı kampanya şampiyonu</div>
  <div style="position:relative;height:160px">${FIYAT("top:26px")}</div>
  <div style="font-size:28px;font-weight:800;color:#334155;margin-top:12px">Şart yok · kupon yok · seçili istasyon yok</div>
  <div style="font-size:24px;color:#5B6680;font-weight:600;margin-top:8px">31 Aralık'a kadar · güncel Astor uygulamasıyla</div>
  ${ALT}</div>`

const neden = `<div class="s" style="width:1080px;height:1350px;padding:56px 70px 0">
  ${LG(88, 62)}
  <div style="font-size:52px;font-weight:800;letter-spacing:-1.6px;margin-top:22px">Neden <span style="background:#FFD400;border-radius:18px;padding:0 14px 4px">Astor Şarj</span>?</div>
  <div style="font-size:25px;color:#5B6680;font-weight:600;margin-top:10px">Kasım'da en çok biz de Astor Şarj'ı seçtik</div>
  <div style="margin-top:22px">
   <div class="sb"><i>✅</i><div><h3>Şart yok</h3><p>Kod, kupon, banka kartı ya da seçili istasyon şartı yok. Güncel Astor uygulamasıyla şarjı başlatman yeterli.</p></div></div>
   <div class="sb"><i>💰</i><div><h3>Sabit fiyat: DC 10,90 · AC 8,99</h3><p>Liste fiyatı DC 13,99 / AC 9,89 TL/kWh. Gün, saat ya da istasyon fark etmiyor; 31 Aralık'a kadar her şarjda aynı.</p></div></div>
   <div class="sb"><i>⚡</i><div><h3>Yeni istasyonlar, tam güç</h3><p>Şarj ettiğimiz Astor istasyonları yeniydi ve beklediğimiz güçte şarj etti.</p></div></div>
   <div class="sb"><i>📍</i><div><h3>Her zaman ulaşılabilir</h3><p>İndirimi yakalamak için belli bir günü ya da istasyonu beklemene gerek yok.</p></div></div>
  </div>
  <div style="margin-top:26px;background:linear-gradient(135deg,#FFF6CC,#FFE98A);border-radius:28px;padding:24px 30px;font-size:29px;font-weight:800">Senin Kasım şampiyonun hangisiydi? Yorumlara yaz 👇</div>
  ${ALT}</div>`

const hikaye = `<div class="s" style="width:1080px;height:1920px;padding:0">
  <div style="position:relative;height:1040px;overflow:hidden"><img src="${FH}" style="width:100%;height:100%;object-fit:cover;display:block">
   <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,0) 55%,rgba(255,255,255,.85) 88%,#fff)"></div></div>
  <div style="margin-top:-110px;position:relative"><span class="kupa" style="font-size:28px;padding:14px 34px">🏆 KASIM 2026 ŞAMPİYONU</span></div>
  <div style="margin-top:34px;position:relative">${LG(130, 92)}</div>
  <div style="font-size:56px;font-weight:800;letter-spacing:-1.8px;line-height:1.12;margin-top:26px">Kasım'ın şarj ağı<br>kampanya şampiyonu</div>
  <div style="position:relative;height:150px">${FIYAT("top:34px")}</div>
  <div style="font-size:30px;font-weight:800;color:#334155;margin-top:26px">Şart yok · kupon yok · seçili istasyon yok</div>
  <div style="font-size:27px;color:#5B6680;font-weight:600;margin-top:12px">31 Aralık'a kadar · güncel Astor uygulamasıyla</div>
  <div style="position:absolute;left:0;right:0;bottom:250px;font-size:32px;font-weight:800">Senin Kasım şampiyonun hangisi? <span style="color:#0E7490">@wattkac</span></div></div>`

const b = await chromium.launch()
async function cek(W, H, govde, dosya) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  await p.setContent(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`,
    { waitUntil: "load" },
  )
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, kapak, path.join(cikti, "astor_sampiyon/post.jpg"))
await cek(1080, 1920, hikaye, path.join(cikti, "astor_sampiyon/hikaye.jpg"))
await b.close()
console.log("bitti")
