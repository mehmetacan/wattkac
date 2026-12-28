// Tek kampanya gönderisi üreticisi: girdi JSON'undan gönderi (1080x1350) + hikâye (1080x1920) görselini ve onay kuyruğu dosyasını yazar.
// TASARIM BURADA KİLİTLİDİR: yeni kampanya için bu dosya kopyalanmaz ve değiştirilmez, yalnızca girdi dosyası yazılır.
// Kullanım:
//   node tools/gonderi/uret.mjs tools/gonderi/girdi/<grup>.json --taslak   → yalnızca görseller (kontrol için)
//   node tools/gonderi/uret.mjs tools/gonderi/girdi/<grup>.json            → görseller + queue/<grup>.json
// Alanların açıklaması: tools/gonderi/TASARIM.md. Kural ihlalinde hiçbir şey kuyruğa yazılmaz.
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import fs from "node:fs"
import path from "node:path"

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
function playwright() {
  for (const yer of [import.meta.url, path.join(KOK, "app/package.json")]) {
    try {
      return createRequire(yer)("playwright")
    } catch {}
  }
  console.error("Playwright yok. Depo kökünde: npm install --no-save playwright && npx playwright install chromium")
  process.exit(1)
}

const [girdiYolu, ...bayrak] = process.argv.slice(2)
if (!girdiYolu) {
  console.error("Kullanım: node tools/gonderi/uret.mjs <girdi.json> [--taslak]")
  process.exit(1)
}
const TASLAK = bayrak.includes("--taslak")
const G = JSON.parse(fs.readFileSync(girdiYolu, "utf8"))
const REKLAM = "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."
const DERLEME = /sarjkampanya|sarjharitasi|sarjevi|sarjfirsat|sarj\.kampanya|hangikredi|dolubatarya|prizy|onedio|donanimhaber|webtekno|shiftdelete|kampanyabul/i
const hata = []
const sart = (k, m) => k || hata.push(m)
const metin = (x, ad, enCok) => {
  sart(typeof x === "string" && x.trim(), `${ad} boş`)
  sart(String(x ?? "").replace(/<[^>]+>/g, "").length <= enCok, `${ad} en çok ${enCok} karakter olabilir`)
  sart(!/<(?!\/?b>)/i.test(String(x ?? "")), `${ad}: yalnızca <b> etiketi kullanılabilir`)
}

// --- girdi denetimi
sart(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(G.grup ?? ""), "grup biçimi YYYY-AA-GG-kurum olmalı (küçük harf, Türkçe karaktersiz)")
sart(/^[a-z0-9]+$/.test(G.kurum ?? ""), "kurum: küçük harf kimlik (ör. otowatt)")
sart(["banka", "istasyon", "uygulama"].includes(G.tur), "tur: banka | istasyon | uygulama")
metin(G.ad, "ad", 30)
metin(G.chip, "chip", 48)
metin(G.baslik, "baslik", 22)
metin(G.vurgu, "vurgu", 34)
sart(Array.isArray(G.kutular) && G.kutular.length === 3, "kutular tam 3 tane olmalı")
for (const [i, k] of (G.kutular ?? []).entries()) {
  metin(k?.[0], `kutular[${i}] başlık`, 24)
  metin(k?.[1], `kutular[${i}] açıklama`, 48)
}
metin(G.metin, "metin", 210)
metin(G.kaynak_notu, "kaynak_notu", 230)
metin(G.alt, "alt", 600)
metin(G.kuyruk_basligi, "kuyruk_basligi", 90)
const logoYolu = G.logo ? path.join(KOK, "tools/ozel/logolar", path.basename(G.logo)) : null
if (logoYolu) sart(fs.existsSync(logoYolu), `logo bulunamadı: tools/ozel/logolar/${G.logo} (logo yoksa "logo": null yaz, ad yazılır)`)
const K = G.kaynaklar ?? []
sart(K.some(k => k.tur === "resmi"), "kaynaklar içinde en az bir tur: resmi olmalı")
for (const k of K) {
  sart(/^https:\/\//.test(k.url ?? "") && k.ad, "her kaynakta ad ve https:// ile başlayan url olmalı")
  sart(!DERLEME.test(k.url ?? ""), `derleme/haber sitesi kaynak gösterilemez: ${k.url}`)
}
const ac = String(G.aciklama ?? "").trim()
const etk = (G.hashtagler ?? []).map(h => "#" + String(h).replace(/^#/, ""))
sart(ac.length > 80, "aciklama çok kısa")
sart(!/(^|\s)#\S/.test(ac), "hashtag'leri aciklama'ya değil hashtagler listesine yaz")
sart(!/Reklam veya i/.test(ac), "reklam satırını yazma; üretici kendisi ekler")
sart(etk.length >= 4 && etk.length <= 10 && etk.includes("#wattkac"), "hashtagler 4–10 tane olmalı ve wattkac içermeli")
if (G.dogrulandi === false) sart(/kontrol et/i.test(ac), "doğrulanmamış kampanyada açıklamada 'fiyatı uygulamadan kontrol et' uyarısı olmalı")
sart(typeof G.dogrulandi === "boolean", "dogrulandi: true | false yaz")
const aciklama = `${ac}\n\n${REKLAM}\n\n${etk.join(" ")}`
sart(aciklama.length <= 2200, "açıklama Instagram sınırını (2200) aşıyor")
const zp = new Date(G.gonderi_zamani)
const zh = new Date(G.hikaye_zamani)
for (const [z, ad] of [[G.gonderi_zamani, "gonderi_zamani"], [G.hikaye_zamani, "hikaye_zamani"]])
  sart(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+03:00$/.test(z ?? ""), `${ad} biçimi 2026-12-26T10:00:00+03:00 olmalı`)
if (!TASLAK) sart(zp > Date.now(), "gonderi_zamani geçmişte")
sart(zh - zp >= 90 * 60e3, "hikâye gönderiden en az 1,5 saat sonra olmalı")

// --- onaylanmış ya da paylaşılmış işin üstüne yazma
const kuyruk = path.join(KOK, "queue", `${G.grup}.json`)
sart(!fs.existsSync(path.join(KOK, "onaylar", `${G.grup}.json`)), "bu grup panelde karara bağlanmış; üstüne yazılmaz, yeni grup adı kullan")
if (fs.existsSync(kuyruk))
  sart(JSON.parse(fs.readFileSync(kuyruk, "utf8")).every(x => x.durum === "bekliyor"), "bu grup paylaşılmış ya da işlenmiş; üstüne yazılmaz")
const bitir = () => {
  console.error("DURDU, kuyruğa yazılmadı:\n- " + hata.join("\n- "))
  process.exit(1)
}
if (hata.length) bitir()

// --- tasarım (kilitli)
const MIME = { svg: "svg+xml", png: "png", webp: "webp", jpg: "jpeg", jpeg: "jpeg" }
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const f = path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2');font-weight:200 800}`
  })
  .join("")
const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,'Plus Jakarta Sans',sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;overflow:hidden;text-align:center;background:radial-gradient(760px 460px at 50% 0,rgba(255,212,0,.22),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:30px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.lc{background:#fff;border:2px solid #E3E8F0;border-radius:40px;box-shadow:0 18px 50px rgba(15,27,61,.08);display:flex;align-items:center;justify-content:center;gap:36px;margin:0 auto}
.ad{font-size:104px;font-weight:800;letter-spacing:-3px;color:#0F1B3D}
.lc .x{font-size:56px;font-weight:300;color:#94A3B8}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px}
.big{font-weight:800;letter-spacing:-5px;line-height:1}
.alt2{font-weight:800;letter-spacing:-1px}
.vur{background:#FFD400;border-radius:18px;padding:0 16px 6px}
.kutular{display:flex;gap:18px;justify-content:center}
.kutu{flex:1;background:#fff;border:2px solid #E3E8F0;border-radius:26px;padding:20px 16px;box-shadow:0 10px 30px rgba(15,27,61,.05)}
.kutu b{display:block;font-size:31px;font-weight:800;letter-spacing:-.5px}.kutu span{display:block;font-size:20px;color:#5B6680;font-weight:600;margin-top:6px;line-height:1.3}
.katil{font-size:24px;color:#334155;font-weight:600;line-height:1.45}.katil b{color:#0F1B3D}
.alt{position:absolute;left:70px;right:70px;bottom:38px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}`
const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const kutular = k =>
  `<div class="kutular">${k.map(([b, s]) => `<div class="kutu"><b>${b}</b><span>${s}</span></div>`).join("")}</div>`

const post = g => `<div class="s" style="width:1080px;height:1350px;padding:100px 64px 0">${WK}
  <div class="lc" style="margin-top:40px;width:880px;height:270px">${g.logo}</div>
  <div style="margin-top:42px"><span class="chip" style="font-size:27px;padding:9px 26px">${g.chip}</span></div>
  <div class="big" style="font-size:${g.boy}px;margin-top:28px">${g.buyuk}</div>
  <div class="alt2" style="font-size:46px;margin-top:20px">${g.alt2}</div>
  <div style="margin-top:48px">${kutular(g.kutu)}</div>
  <div class="katil" style="margin-top:38px">${g.katil}</div>
  <div class="alt">Kaynak: ${g.kaynak} <b>Reklam veya iş birliği değildir.</b> @wattkac</div></div>`
const hikaye = g => `<div class="s" style="width:1080px;height:1920px;padding:250px 64px 0">${WK}
  <div class="lc" style="margin-top:56px;width:900px;height:290px">${g.logo}</div>
  <div style="margin-top:50px"><span class="chip" style="font-size:30px;padding:10px 30px">${g.chip}</span></div>
  <div class="big" style="font-size:${g.boy}px;margin-top:28px">${g.buyuk}</div>
  <div class="alt2" style="font-size:52px;margin-top:24px">${g.alt2}</div>
  <div style="margin-top:56px">${kutular(g.kutu)}</div>
  <div class="katil" style="margin-top:40px;font-size:27px">${g.katil}</div>
  <div style="position:absolute;left:0;right:0;bottom:250px;font-size:32px;font-weight:800">Detaylar gönderide 👆 <span style="color:#0E7490">@wattkac</span></div></div>`


const logo = logoYolu
  ? `<img src="data:image/${MIME[logoYolu.split(".").pop().toLowerCase()]};base64,${fs.readFileSync(logoYolu).toString("base64")}" style="width:${G.logo_genislik ?? 640}px;max-width:780px;max-height:215px;object-fit:contain">`
  : `<div class="ad">${G.ad}</div>`
const veri = {
  logo,
  chip: G.chip,
  buyuk: `<span style="white-space:nowrap">${G.baslik}</span>`,
  alt2: `<span class="vur">${G.vurgu}</span>`,
  kutu: G.kutular,
  katil: G.metin,
  kaynak: G.kaynak_notu,
  boy: 104,
}
const b = await playwright().chromium.launch()
async function cek(W, H, sablon, dosya) {
  const p = await b.newPage({ viewport: { width: W, height: H } })
  let sorun = []
  // Uzun başlık 104 pikselden 76'ya kadar kendiliğinden küçülür; daha uzunu hata verir.
  for (const boy of [104, 96, 88, 82, 76]) {
    await p.setContent(
      `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${sablon({ ...veri, boy })}</body></html>`,
      { waitUntil: "load" },
    )
    await p.evaluate(() => document.fonts.ready)
    sorun = await p.evaluate(W => {
      const s = []
      const kutu = q => document.querySelector(q)?.getBoundingClientRect()
      if (kutu(".big span").width > W - 100) s.push("başlık sığmıyor, kısalt")
      if (kutu(".alt2 span").height > 90 || kutu(".alt2 span").width > W - 100) s.push("vurgu tek satıra sığmıyor, kısalt")
      if (kutu(".chip").height > 62) s.push("chip tek satıra sığmıyor, kısalt")
      const l = document.querySelector(".lc").firstElementChild.getBoundingClientRect(), c = kutu(".lc")
      if (l.width > c.width - 60 || l.height > c.height - 30) s.push("logo ya da ad logo kutusuna sığmıyor")
      for (const e of document.querySelectorAll(".kutu")) if (e.scrollWidth > e.clientWidth || e.querySelector("b").getBoundingClientRect().height > 85) s.push("kutu metni uzun: " + e.innerText.replace(/\n/g, " / "))
      const alt = kutu(".alt")
      if (alt && kutu(".katil").bottom > alt.top - 8) s.push("metin alt nota taşıyor, metin ya da kaynak_notu kısalt")
      if (!alt && kutu(".katil").bottom > 1580) s.push("hikâyede metin aşağı taşıyor, kısalt")
      return s
    }, W)
    if (!sorun.some(x => x.startsWith("başlık"))) break
  }
  hata.push(...sorun.map(x => `${path.basename(dosya)}: ${x}`))
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
const klasor = `media/${G.grup}/${G.kurum}`
await cek(1080, 1350, post, path.join(KOK, klasor, "post.jpg"))
await cek(1080, 1920, hikaye, path.join(KOK, klasor, "hikaye.jpg"))
await b.close()
console.log(`Görseller: ${klasor}/post.jpg ve hikaye.jpg`)
if (hata.length) bitir()
if (TASLAK) {
  console.log("Taslak: kuyruğa yazılmadı. Görselleri aç, kontrol et, sonra --taslak olmadan çalıştır.")
  process.exit(0)
}

// --- onay kuyruğu
const ortak = { grup: G.grup, tur: G.tur, kaynaklar: K, durum: "bekliyor", deneme: 0, ig_media_id: null, hata: null }
const kok = G.grup.slice(11).replace(/-/g, "_")
const post_ = {
  ...ortak, id: `${kok}_${G.grup.slice(5, 10).replace("-", "")}_post`, tip: "karusel", zaman: G.gonderi_zamani, baslik: G.kuyruk_basligi,
  gorseller: [`${klasor}/post.jpg`], alt: [G.alt],
}
if (G.instagram) post_.etiketler = [{ kullanici: G.instagram.replace(/^@/, ""), x: 0.5, y: 0.23 }]
post_.aciklama = aciklama
const hikaye_ = {
  ...ortak, id: post_.id.replace(/_post$/, "_hikaye"), tip: "hikaye", zaman: G.hikaye_zamani, baslik: `${G.kuyruk_basligi} (hikâye)`,
  gorseller: [`${klasor}/hikaye.jpg`], aciklama,
}
fs.writeFileSync(kuyruk, JSON.stringify([post_, hikaye_], null, 1))
console.log(`Kuyruk: queue/${G.grup}.json yazıldı (durum: bekliyor). Push edince onay panelinde görünür.`)
