// Geri bildirim formu ve "çözüldü" haberi.
//   POST /api/geri-bildirim               → geri_bildirim tablosuna kayıt (+ gb_takip)
//   POST /api/geri-bildirim/durum {liste} → kişinin kendi geri bildirimleri çözüldü mü
// Kişiye haber vermek için hesap ya da e-posta gerekmez:
// - Sitede: tarayıcı rastgele bir kod üretip kendi depolamasında saklar, sunucuda yalnızca SHA-256 özeti durur. Site açılınca
//   {id, kod} sorulur; çözüldüyse yanıt metniyle teşekkür kartı gösterilir.
// - Bildirimle: tarayıcının push aboneliği varsa adresi gb_takip'e yazılır; panelde "Çözüldü" yapılınca bir kez içeriksiz push
//   gider, metni service worker /api/bildirim/icerik'ten alır. Android uygulamasına metin bildirimin içinde gider.
// gb_takip.push: null (gönderilmedi) | "gonderildi" (metin bekliyor) | "okundu" (metin alındı) | "yok" (abonelik geçersiz)
import { endpointGecerli, abonelikBitti, kabulEdildi, bildirimTablo } from "./push.js"
import { esit, govdeYaDa, gunTR, json, ozetle, temiz } from "./ortak.js"
import { gonderici } from "./uygulama-push.js"

const TURLER = new Set(["hata", "istasyon", "fiyat", "kampanya", "oneri", "diger"])
const KOD = /^[A-Za-z0-9_-]{20,64}$/
const GB_YANIT = "Geri bildirimin için teşekkürler! Kontrol ettik, sorun çözüldü."
const PUSH_TTL = 7 * 86400

let tabloHazir = false

/** gb_takip tablosunu (yoksa) oluşturur; her yalıtımda bir kez. */
export async function gbTablo(env) {
  if (tabloHazir) return
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS gb_takip (gb_id INTEGER PRIMARY KEY, kod TEXT NOT NULL, endpoint TEXT, yanit TEXT, cozuldu TEXT, push TEXT)",
  ).run()
  tabloHazir = true
}

/** Bot tuzağı: görünmeyen alan doluysa ya da form 3 saniyeden kısa sürede gönderildiyse. */
const bot = b => b.web || (Number(b.sure) > 0 && Number(b.sure) < 3000)

/** Son 10 dakikadaki kayıt sayısı 60'ı geçti mi (toplu gönderime karşı). */
async function yogun(env) {
  const son = await env.DB.prepare("SELECT COUNT(*) AS n FROM geri_bildirim WHERE zaman > ?")
    .bind(new Date(Date.now() - 600e3).toISOString())
    .first()
  return son && son.n > 60
}

async function kaydet(env, b, mesaj) {
  const r = await env.DB.prepare(
    "INSERT INTO geri_bildirim (zaman, tur, mesaj, iletisim, istasyon, sayfa) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(
      new Date().toISOString(),
      TURLER.has(b.tur) ? b.tur : "diger",
      mesaj,
      temiz(b.iletisim, 120) || null,
      temiz(b.istasyon, 300) || null,
      temiz(b.sayfa, 200) || null,
    )
    .run()
  return r.meta && r.meta.last_row_id
}

async function takipYaz(env, id, b) {
  await gbTablo(env)
  const endpoint = endpointGecerli(String(b.endpoint || "")) ? String(b.endpoint) : null
  await env.DB.prepare("INSERT OR REPLACE INTO gb_takip (gb_id, kod, endpoint) VALUES (?, ?, ?)")
    .bind(id, await ozetle(String(b.kod)), endpoint)
    .run()
}

/** POST /api/geri-bildirim: geçerli kodla gelirse takip kaydı da açılır ve kimlik döner. */
export async function geriBildirim(request, url, env) {
  if (request.method !== "POST") return json({ ok: false, hata: "yöntem" }, 405)
  const b = await govdeYaDa(request, 8000)
  if (!b) return json({ ok: false, hata: "geçersiz" }, 400)
  if (bot(b)) return json({ ok: true })
  const mesaj = temiz(b.mesaj, 2000)
  if (mesaj.length < 5) return json({ ok: false, hata: "mesaj kısa" }, 400)
  if (await yogun(env)) return json({ ok: false, hata: "yoğun" }, 429)
  const id = await kaydet(env, b, mesaj)
  if (!id || !KOD.test(String(b.kod || ""))) return json({ ok: true })
  await takipYaz(env, id, b)
  return json({ ok: true, id })
}

/** Takip satırının kişiye görünen durumu. */
function gorunenDurum(r) {
  if (r.durum === "cozuldu") return { durum: "cozuldu", yanit: r.yanit || GB_YANIT }
  return { durum: !r.durum || r.durum === "cop" ? "yok" : "acik" }
}

/** POST /api/geri-bildirim/durum {liste: [{id, kod}]}: en çok 10 kayıt; kod özeti tutmayan kayıt "yok" döner. */
export async function gbDurum(request, url, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  const b = await govdeYaDa(request, 3000)
  if (!b) return json({ ok: false }, 400)
  const istek = (Array.isArray(b.liste) ? b.liste : [])
    .slice(0, 10)
    .filter(x => x && Number.isInteger(x.id) && KOD.test(String(x.kod || "")))
  if (!istek.length) return json({ ok: true, sonuc: {} })
  await gbTablo(env)
  const { results } = await env.DB.prepare(
    `SELECT t.gb_id, t.kod, t.yanit, g.durum FROM gb_takip t LEFT JOIN geri_bildirim g ON g.id = t.gb_id WHERE t.gb_id IN (${istek.map(() => "?").join(",")})`,
  )
    .bind(...istek.map(x => x.id))
    .all()
  const ozetler = await Promise.all(istek.map(x => ozetle(String(x.kod))))
  const sonuc = {}
  istek.forEach((x, i) => {
    const r = results.find(s => s.gb_id === x.id)
    sonuc[x.id] = r && esit(r.kod, ozetler[i]) ? gorunenDurum(r) : { durum: "yok" }
  })
  return json({ ok: true, sonuc })
}

/** "Çözüldü" bildiriminin metni; dokununca yanıt kartı açılır. */
const yanitMetni = (id, yanit) => ({
  baslik: "WattKaç: geri bildirimin çözüldü ✅",
  metin: temiz(yanit || GB_YANIT, 140),
  url: "./harita/#gb=" + id,
  tag: "wk-gb",
})

/** Push hizmetinin yanıtından gb_takip.push değeri; geçici hata "hata". */
function pushSonucu(durum) {
  if (kabulEdildi(durum)) return "gonderildi"
  return abonelikBitti(durum) ? "yok" : "hata"
}

/**
 * Panelde "Çözüldü": yanıtı kaydeder; kişinin push aboneliği varsa bir kez bildirim gönderir.
 * Dönen: "gonderildi" | "okundu" | "yok" | "hata" | "takip yok".
 */
export async function gbCozuldu(env, id, yanit) {
  await gbTablo(env)
  const t = await env.DB.prepare("SELECT endpoint, push FROM gb_takip WHERE gb_id = ?").bind(id).first()
  if (!t) return "takip yok"
  await env.DB.prepare("UPDATE gb_takip SET yanit = ?, cozuldu = ? WHERE gb_id = ?")
    .bind(temiz(yanit, 300) || GB_YANIT, gunTR(), id)
    .run()
  if (!t.endpoint) return "yok"
  if (t.push === "gonderildi" || t.push === "okundu") return t.push
  await bildirimTablo(env)
  const gonder = await gonderici(env, [t.endpoint])
  const sonuc = pushSonucu(await gonder(t.endpoint, yanitMetni(id, yanit), PUSH_TTL))
  if (sonuc !== "hata") await env.DB.prepare("UPDATE gb_takip SET push = ? WHERE gb_id = ?").bind(sonuc, id).run()
  return sonuc
}

/** Bu aboneliğe gönderilmiş, henüz okunmamış "çözüldü" bildiriminin metni; okundu olarak işaretlenir. Yoksa null. */
export async function gbBekleyenYanit(env, endpoint) {
  await gbTablo(env)
  const y = await env.DB.prepare(
    "SELECT gb_id, yanit FROM gb_takip WHERE endpoint = ? AND push = 'gonderildi' ORDER BY gb_id LIMIT 1",
  )
    .bind(endpoint)
    .first()
  if (!y) return null
  await env.DB.prepare("UPDATE gb_takip SET push = 'okundu' WHERE gb_id = ?").bind(y.gb_id).run()
  return yanitMetni(y.gb_id, y.yanit)
}
