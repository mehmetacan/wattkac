// Yönetim panelindeki "Kullanıcılar": hesap açanların e-postası, giriş yolu, tarihleri ve kampanya e-postası izni.
//   GET /api/panel/kullanicilar?atla=N&izin=1 → sayılar ve en yeniden eskiye SAYFA kişi (panel oturumu panel.js'te denetlenir)
// Hesap kimliği (Google sub), profil seçimleri ve fotoğraf okunmaz.
import { hesapTablo } from "./hesap.js"
import { json } from "./ortak.js"

const SAYFA = 100
/** E-postayla açılan hesabın kimliği "e:" ile başlar (hesap.js). */
const GOOGLE = "sub NOT LIKE 'e:%'"

const kisi = ({ eposta, google, kayit, son, izin }) => ({
  eposta,
  google: Boolean(google),
  kayit,
  son,
  izin: Boolean(izin),
})

export async function kullanicilar(url, env) {
  if (url.searchParams.has("atla") && !/^\d{1,7}$/.test(url.searchParams.get("atla")))
    return json({ ok: false, hata: "geçersiz" }, 400)
  await hesapTablo(env)
  const atla = Number(url.searchParams.get("atla"))
  const kosul = url.searchParams.get("izin") === "1" ? "WHERE izin = 1" : ""
  const [sayi, l] = await env.DB.batch([
    env.DB.prepare(
      `SELECT COUNT(*) AS toplam, COALESCE(SUM(${GOOGLE}), 0) AS google, COALESCE(SUM(izin), 0) AS izinli FROM hesap`,
    ),
    // Bir fazlası istenir: devamı var mı
    env.DB.prepare(
      `SELECT eposta, ${GOOGLE} AS google, kayit, son_giris AS son, izin FROM hesap ${kosul} ORDER BY kayit DESC, sub LIMIT ? OFFSET ?`,
    ).bind(SAYFA + 1, atla),
  ])
  const liste = l.results.slice(0, SAYFA).map(kisi)
  return json({ ok: true, ...sayi.results[0], liste, devam: l.results.length > SAYFA })
}
