// Yönetim panelindeki "Test daveti": kapalı teste gönüllü olanlara Google Play katılım bağlantısını yollar (Resend).
//   GET  /api/panel/test-daveti                  → ileti metinleri ve bugün gönderilebilecek davet sayısı
//   POST /api/panel/test-daveti {tur, adresler}  → iletiyi adreslere tek tek yollar (kimse başkasının adresini görmez)
// Metinler test-daveti-ileti.js'te sabittir: panel şifresi sızsa bile wattkac.com adına başka ileti yazılamaz. Adresler saklanmaz.
import { adresOku, davetPayi, davetPayiAl, davetPayiIade, resendeYolla } from "./eposta-kod.js"
import { govdeYaDa, json } from "./ortak.js"
import { ILETI } from "./test-daveti-ileti.js"

const EN_COK = 25
/** Yapıştırılan metindeki adresler (virgül, boşluk ya da satırla ayrılmış), yinelenenler bir kez; okunamayanlar ayrı. */
function adresleriAyir(v) {
  const parca = String(v ?? "")
    .split(/[\s,;]+/)
    .filter(Boolean)
  return {
    adresler: [...new Set(parca.map(adresOku).filter(Boolean))],
    hatali: parca.filter(p => !adresOku(p)).slice(0, 10),
  }
}

/** Gönderime engel olan durumun panelde gösterilecek açıklaması; engel yoksa boş. */
function engel({ adresler, hatali }) {
  if (hatali.length) return "Şu adresler hatalı, hiçbir ileti gönderilmedi: " + hatali.join(", ")
  if (!adresler.length) return "En az bir e-posta adresi yaz."
  return adresler.length > EN_COK ? `Tek seferde en çok ${EN_COK} adrese gönderilir.` : ""
}

async function yolla(request, env) {
  const b = await govdeYaDa(request, 10_000)
  if (!b || !Object.hasOwn(ILETI, b.tur)) return json({ ok: false, hata: "İstek okunamadı." }, 400)
  const ayrilan = adresleriAyir(b.adresler)
  const hata = engel(ayrilan)
  if (hata) return json({ ok: false, hata }, 400)
  const { adresler } = ayrilan
  if (!(await davetPayiAl(env, adresler.length)))
    return json({ ok: false, hata: "Bugünkü davet sınırı doldu, yarın tekrar dene." }, 429)
  const { konu, metin, html } = ILETI[b.tur]
  // Toplu uç ya hepsini kabul eder ya hiçbirini: yarım kalan gönderim olmaz
  const tamam = await resendeYolla(
    env,
    "/batch",
    adresler.map(a => ({ to: [a], subject: konu, text: metin, html })),
  )
  if (!tamam) await davetPayiIade(env, adresler.length)
  return tamam
    ? json({ ok: true, gonderilen: adresler })
    : json({ ok: false, hata: "E-posta servisi iletileri kabul etmedi, kimseye gönderilmedi." }, 502)
}

/** /api/panel/test-daveti (panel oturumu panel.js'te denetlenir) */
export async function testDaveti(request, env) {
  if (!env.RESEND_API_KEY) return json({ ok: false, hata: "E-posta servisi kapalı." }, 503)
  if (request.method === "POST") return yolla(request, env)
  return json({ ok: true, ileti: ILETI, enCok: EN_COK, kalan: await davetPayi(env) })
}
