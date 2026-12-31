// Zamanlanmış görev (wrangler.jsonc → triggers.crons): aboneye profiline uyan YENİ kampanyayı bildirir.
// - kampanya başına bir kez, abone başına günde en fazla bir bildirim (aynı gün iki kampanya eklenirse ikincisi ertesi gün gider)
// - yalnızca abonelikten SONRA eklenen kampanyalar (eski kampanyalar için bildirim yağmaz)
// - "kontrol": true (doğrulanmamış) kampanyalar bildirilmez
import tarifeler from "../site/tarifeler.json" with { type: "json" }
import { anahtar } from "./asistan/sozluk.js"
import { ANA, gunTR, temiz } from "./ortak.js"
import { abonelikBitti, bildirimTablo, kabulEdildi } from "./push.js"
import { gonderici } from "./uygulama-push.js"

const ALL = "Tüm şarj istasyonları"
/** Çalışma başına en çok bu kadar abone: ücretsiz planda çağrı başına 50 dış istek sınırı var. */
const TUR_BASI = 35
const PUSH_TTL = 86400

/** Ağ adının anahtarı → tarifedeki ad: kampanyadaki "En Yakıt" ile profildeki "Enyakıt" aynı ağdır (sitede agAdlari). */
const AG_ADI = new Map(
  Object.entries(tarifeler.aglar).flatMap(([ad, t]) => [ad, ...(t.adlar ?? [])].map(x => [anahtar(x), ad])),
)
const agAdi = ad => AG_ADI.get(anahtar(ad)) ?? ad

/** Kurumların kampanyalarını kurum bilgisiyle düz listeye çevirir; st(kampanya, kurum) geçerli ağlardır. */
const duz = (kurumlar, tip, alan, st) =>
  (kurumlar || []).flatMap(k =>
    (k[alan] || []).map(o => Object.assign({}, o, { kid: k.id, kurum: k.name, tip, st: st(o, k) })),
  )

/** Sitedeki kampanyalar.json'u düz listeye çevirir: geçerli, bağlantılı ve doğrulanmış kampanyalar. */
async function kampanyalar(env) {
  const r = await env.ASSETS.fetch(new Request(`https://${ANA}/kampanyalar.json`))
  if (!r.ok) throw new Error("kampanyalar.json " + r.status)
  const d = await r.json()
  const bugun = gunTR()
  return [
    ...duz(d.bankalar, "banka", "offers", o => o.st || []),
    ...duz(d.istasyonlar, "ag", "own", (_, s) => [s.name]),
    ...duz(d.uygulamalar, "uygulama", "offers", o => o.st || []),
  ]
    .filter(c => (!c.bit || c.bit >= bugun) && c.link && !c.kontrol)
    .map(c =>
      Object.assign(c, {
        st: c.st.map(agAdi),
        anahtar: temiz(`${c.kid}|${c.big}|${c.bas || ""}`, 120),
        tarih: c.eklendi || c.bas || "",
      }),
    )
}

const kesisir = (a, b) => a.some(x => b.includes(x))

/** Banka kampanyası: kart seçili ve (ağ seçilmemiş ya da kampanya seçilen bir ağda / her yerde geçerli). */
const bankaUyar = (c, p) => p.banka.includes(c.kid) && (!p.ag.length || c.st.includes(ALL) || kesisir(c.st, p.ag))

/**
 * Uygulama kampanyası: uygulamayı ya da geçerli olduğu ağlardan birini seçen. Kart koşulluysa o bankanın kartı da seçili
 * olmalı; kart seçili ama uygulama/ağ seçilmemişse banka kampanyası gibi bildirilir.
 */
function uygulamaUyar(c, p, aracli) {
  const sec = p.uyg.includes(c.kid) || kesisir(c.st, p.ag)
  if (c.kart) return p.banka.includes(c.kart) && (sec || (!p.ag.length && !p.uyg.length))
  return sec || aracli
}

/** Kampanya bu profile uyuyor mu: yalnızca kişinin açıkça seçtiği kart / ağ / uygulama / araç / ille ilgili olanlar. */
function uyar(c, p) {
  const aracli = Array.isArray(c.arac) && c.arac.length > 0
  if (aracli && !c.arac.includes(p.arac)) return false
  if (Array.isArray(c.iller) && c.iller.length && !c.iller.includes(p.il)) return false
  if (c.tip === "banka") return bankaUyar(c, p)
  if (c.tip === "uygulama") return uygulamaUyar(c, p, aracli)
  return kesisir(c.st, p.ag) || aracli
}

/** Bugün bildirim almamış ve bugün bakılmamış abonelerden ilk TUR_BASI tanesi (15 dk'da bir sıra kayar). */
async function siradakiAboneler(env, gun) {
  const kayma = Math.floor(Date.now() / (15 * 60_000)) % 97
  const { results } = await env.DB.prepare(
    "SELECT id, endpoint, profil, kayit FROM abone WHERE (son_gun IS NULL OR son_gun < ?1) AND (bakildi IS NULL OR bakildi < ?1) ORDER BY (id % 97 + ?2) % 97, id LIMIT ?3",
  )
    .bind(gun, kayma, TUR_BASI)
    .all()
  return results
}

/** Abone kimliği → daha önce bildirilmiş kampanya anahtarları. */
async function gidenler(env, aboneler) {
  const { results } = await env.DB.prepare(
    `SELECT abone_id, kampanya FROM gonderim WHERE abone_id IN (${aboneler.map(() => "?").join(",")})`,
  )
    .bind(...aboneler.map(a => a.id))
    .all()
  return Map.groupBy(results, x => x.abone_id)
}

function profilOku(metin) {
  try {
    const p = { banka: [], ag: [], uyg: [], arac: "", il: "", ...JSON.parse(metin) }
    return { ...p, ag: p.ag.map(agAdi) }
  } catch {
    return { banka: [], ag: [], uyg: [], arac: "", il: "" }
  }
}

/** Abonelikten sonra eklenmiş, daha önce bildirilmemiş, profile uyan kampanyalardan en eskisi. */
function kampanyaSec(C, a, eski) {
  const p = profilOku(a.profil)
  const bildirildi = new Set(eski.map(x => x.kampanya))
  return C.filter(k => k.tarih && k.tarih >= a.kayit && !bildirildi.has(k.anahtar) && uyar(k, p)).reduce(
    (en, k) => (en && en.tarih.localeCompare(k.tarih) <= 0 ? en : k),
    null,
  )
}

/** Kampanyanın bildirim metni. */
const kampanyaMetni = c => ({
  baslik: temiz(`${c.kurum}: ${c.big}`, 80),
  metin: temiz(c.det, 140),
  url: "./kampanya/#bana=1",
})

/** Tek abonenin sonucu için D1 işlemleri; geçici push hatasında boş (sonraki çalışmada yeniden denenir). */
function aboneIslemleri(env, { a, c, durum }, gun) {
  const db = env.DB
  if (!c) return [db.prepare("UPDATE abone SET bakildi = ? WHERE id = ?").bind(gun, a.id)]
  if (abonelikBitti(durum))
    return [
      db.prepare("DELETE FROM gonderim WHERE abone_id = ?").bind(a.id),
      db.prepare("DELETE FROM abone WHERE id = ?").bind(a.id),
    ]
  if (!kabulEdildi(durum))
    return durum >= 400 && durum < 500 && durum !== 429
      ? [db.prepare("UPDATE abone SET bakildi = ? WHERE id = ?").bind(gun, a.id)]
      : []
  const icerik = JSON.stringify(kampanyaMetni(c))
  return [
    db.prepare("INSERT OR IGNORE INTO gonderim (abone_id, kampanya, gun) VALUES (?, ?, ?)").bind(a.id, c.anahtar, gun),
    db.prepare("UPDATE abone SET son_gun = ?1, bakildi = ?1, bekleyen = ?2 WHERE id = ?3").bind(gun, icerik, a.id),
  ]
}

/** Sıradaki abonelere uyan kampanyayı bildirir. Dönen: {bakilan, giden}. */
export async function bildirimGonder(env) {
  await bildirimTablo(env)
  const gun = gunTR()
  const aboneler = await siradakiAboneler(env, gun)
  if (!aboneler.length) return { bakilan: 0, giden: 0 }
  const [C, gonder, gitmis] = await Promise.all([
    kampanyalar(env),
    gonderici(
      env,
      aboneler.map(a => a.endpoint),
    ),
    gidenler(env, aboneler),
  ])
  const sonuclar = await Promise.all(
    aboneler.map(async a => {
      const c = kampanyaSec(C, a, gitmis.get(a.id) || [])
      return { a, c, durum: c ? await gonder(a.endpoint, kampanyaMetni(c), PUSH_TTL) : 0 }
    }),
  )
  const islemler = sonuclar.flatMap(s => aboneIslemleri(env, s, gun))
  if (islemler.length) await env.DB.batch(islemler)
  return { bakilan: aboneler.length, giden: sonuclar.filter(s => s.c && kabulEdildi(s.durum)).length }
}
