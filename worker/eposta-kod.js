// E-posta ile giriş: adrese 6 haneli, tek kullanımlık kod gönderilir (Resend). Şifre yoktur.
// Anahtar Cloudflare panelinde "RESEND_API_KEY" gizli değişkenidir; yoksa e-posta ile giriş sitede görünmez.
// Kodun yalnızca özeti saklanır; KOD_DK dakika geçerlidir, DENEME yanlış denemede düşer.
import { esit, govdeYaDa, gunTR, json, ozetle } from "./ortak.js"

const KOD_DK = 10
const DENEME = 5
const SAAT = 3600e3
/** Saatte adres ve bağlantı başına, günde toplam gönderim (Resend ücretsiz planı günde 100). */
const SINIR = { adres: 5, baglanti: 15, gun: 95 }
/** Test davetleri günlük toplam bu sayıya gelene kadar gider; kalanı giriş kodlarına ayrılır. */
const DAVET_SINIRI = 60

export const KOD_TABLOLARI = [
  "CREATE TABLE IF NOT EXISTS giris_kodu (adres TEXT PRIMARY KEY, ozet TEXT NOT NULL, bitis INTEGER NOT NULL, deneme INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS kod_sinir (anahtar TEXT PRIMARY KEY, n INTEGER NOT NULL, bitis INTEGER NOT NULL)",
]

/** Küçük harfli e-posta adresi; biçimi geçersizse boş. */
export function adresOku(v) {
  const a = String(v ?? "")
    .trim()
    .toLowerCase()
  return a.length <= 200 && /^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:.]{2,}$/.test(a) ? a : ""
}

/**
 * Uygulamayı deneyenlerin (yapay zekâ araçları, mağaza incelemesi) ortak hesabı: posta kutusu yoktur, ileti gönderilmez.
 * Kodu Cloudflare panelindeki "TEST_KODU" gizli değişkenidir (6 rakam); tanımlı değilse bu hesap açılamaz.
 */
const TEST_ADRES = "test@wattkac.com"
/** Test koduyla saatte en çok deneme (doğru olanlar da sayılır): sabit kod denenerek bulunamasın. */
const TEST_DENEME = 20
async function testKoduDogru(env, kod) {
  if (!/^\d{6}$/.test(env.TEST_KODU ?? "")) return false
  return (await sinirda(env, "test", SAAT, TEST_DENEME)) && esit(String(kod), env.TEST_KODU)
}

/** 000000–999999 arası, eşit olasılıklı kod. */
function kodUret() {
  const s = new Uint32Array(1)
  do crypto.getRandomValues(s)
  while (s[0] >= 4_294_000_000)
  return String(s[0] % 1e6).padStart(6, "0")
}

/** Anahtarın sayacını artırır; süre içinde enCok aşılmadıysa true. */
async function sinirda(env, anahtar, sure, enCok) {
  const t = Date.now()
  const r = await env.DB.prepare(
    "INSERT INTO kod_sinir (anahtar, n, bitis) VALUES (?1, 1, ?2) ON CONFLICT(anahtar) DO UPDATE SET n = CASE WHEN bitis < ?3 THEN 1 ELSE n + 1 END, bitis = CASE WHEN bitis < ?3 THEN ?2 ELSE bitis END RETURNING n",
  )
    .bind(anahtar, t + sure, t)
    .first()
  return r.n <= enCok
}

/** Bugün gönderilebilecek test daveti sayısı. */
export async function davetPayi(env) {
  await env.DB.batch(KOD_TABLOLARI.map(t => env.DB.prepare(t)))
  const r = await env.DB.prepare("SELECT n FROM kod_sinir WHERE anahtar = ?")
    .bind("g" + gunTR())
    .first()
  return Math.max(0, DAVET_SINIRI - (r?.n ?? 0))
}

/** Davetleri giriş kodlarıyla ortak günlük sayaca ekler; sınır aşılacaksa eklemeden false döner. */
export async function davetPayiAl(env, adet) {
  if (adet > (await davetPayi(env))) return false
  const r = await env.DB.prepare(
    "INSERT INTO kod_sinir (anahtar, n, bitis) VALUES (?1, ?2, ?3) ON CONFLICT(anahtar) DO UPDATE SET n = n + ?2 WHERE n + ?2 <= ?4 RETURNING n",
  )
    .bind("g" + gunTR(), adet, Date.now() + 24 * SAAT, DAVET_SINIRI)
    .first()
  return Boolean(r)
}

/** Toplu gönderim servis tarafından tümden reddedildiyse ayrılan günlük davet payı geri verilir. */
export async function davetPayiIade(env, adet) {
  await env.DB.prepare("UPDATE kod_sinir SET n = MAX(0, n - ?1) WHERE anahtar = ?2")
    .bind(adet, "g" + gunTR())
    .run()
}

/** Kod gönderilmeyecekse nedeni: "sınır" (kişi saatlik sınırda) ya da "günlük" (sitenin günlük e-posta hakkı bitti). */
async function gonderimEngeli(request, env, adres) {
  const ip = request.headers.get("cf-connecting-ip") || ""
  const kisi =
    (await sinirda(env, "b" + (await ozetle(gunTR() + ip)), SAAT, SINIR.baglanti)) &&
    (await sinirda(env, "a" + (await ozetle(adres)), SAAT, SINIR.adres))
  if (!kisi) return "sınır"
  return (await sinirda(env, "g" + gunTR(), 24 * SAAT, SINIR.gun)) ? "" : "günlük"
}

const GONDEREN = { from: "WattKaç <giris@wattkac.com>" }

const metin = kod =>
  `WattKaç giriş kodun: ${kod}\n\nKod ${KOD_DK} dakika geçerlidir. Kimseyle paylaşma.\nBu kodu sen istemediysen bu iletiyi yok sayabilirsin.\n\nwattkac.com`

/** İletiyi (yol "/batch" ise ileti dizisini) WattKaç adresinden Resend'e verir; kabul edildiyse true. */
export const resendeYolla = (env, yol, ileti) =>
  fetch("https://api.resend.com/emails" + yol, {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify(Array.isArray(ileti) ? ileti.map(i => ({ ...GONDEREN, ...i })) : { ...GONDEREN, ...ileti }),
  }).then(
    r => r.ok,
    () => false,
  )

const gonder = (env, adres, kod) =>
  resendeYolla(env, "", { to: [adres], subject: `${kod} · WattKaç giriş kodun`, text: metin(kod) })

/** POST /api/hesap/kod {eposta}: kodu gönderir. Yanıt, adresin kayıtlı olup olmadığını belli etmez. */
export async function kodGonder(request, env) {
  if (!env.RESEND_API_KEY) return json({ ok: false, hata: "kapalı" }, 503)
  const adres = adresOku((await govdeYaDa(request, 1000))?.eposta)
  if (!adres) return json({ ok: false, hata: "adres" }, 400)
  if (adres === TEST_ADRES) return json({ ok: true })
  const hata = await gonderimEngeli(request, env, adres)
  if (hata) return json({ ok: false, hata }, 429)
  const kod = kodUret()
  const t = Date.now()
  await env.DB.batch([
    env.DB.prepare("DELETE FROM giris_kodu WHERE bitis < ?").bind(t),
    env.DB.prepare("DELETE FROM kod_sinir WHERE bitis < ?").bind(t),
    env.DB.prepare(
      "INSERT INTO giris_kodu (adres, ozet, bitis) VALUES (?, ?, ?) ON CONFLICT(adres) DO UPDATE SET ozet = excluded.ozet, bitis = excluded.bitis, deneme = 0",
    ).bind(adres, await ozetle(adres + kod), t + KOD_DK * 60e3),
  ])
  return (await gonder(env, adres, kod)) ? json({ ok: true }) : json({ ok: false, hata: "gönderilemedi" }, 502)
}

/** Kod doğruysa kullanılmış sayılır ve true döner; her deneme sayılır. */
export async function kodDogru(env, adres, kod) {
  if (adres === TEST_ADRES) return testKoduDogru(env, kod)
  const k = await env.DB.prepare(
    "UPDATE giris_kodu SET deneme = deneme + 1 WHERE adres = ? AND bitis > ? AND deneme < ? RETURNING ozet",
  )
    .bind(adres, Date.now(), DENEME)
    .first()
  if (!k || k.ozet !== (await ozetle(adres + String(kod)))) return false
  const r = await env.DB.prepare("DELETE FROM giris_kodu WHERE adres = ? AND ozet = ?").bind(adres, k.ozet).run()
  return r.meta.changes > 0
}
