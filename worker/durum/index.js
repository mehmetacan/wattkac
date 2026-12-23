// Anlık durum uçları. Tek kullanıcısı sitedir: biri haritada listeyi ya da istasyon detayını açınca, sonra bunlar ekranda
// göründükçe yaklaşık 70 sn'de bir çağrılır; zamanlanmış görev ya da arka planda yoklama yoktur.
//   GET /api/durum/<ağ>?c=id1,id2 → {ok, zaman, cihazlar: {id: "bos" | "sarj" | "bilinmiyor" | {bos, dolu, toplam}}}
//                                    (EPSIS ayrıca guncel: kaynağın son yenilemesi)
//   GET /api/durum/epdk?c=14574290 → EPDK Şarj@TR tek istasyonunun müsait / dolu durumu
// İndirgenmiş liste Cache API'de (her Cloudflare konumunda ayrı) TAZE_SN saniye tutulur: kullanıcı sayısından bağımsız olarak
// konum başına dakikada en çok bir yenileme. Workers'ta istekler arası ortak Promise beklemek güvenli olmadığından eşzamanlı
// yenilemeler birleştirilmez. Başarısız yenileme HATA_SN saniye tekrarlanmaz (çöken servisin üstüne istek yağmasın).
import { json, onbellegeYaz, onbellekten } from "../ortak.js"
import {
  acropolCek,
  astorCek,
  bigCek,
  epdkKimlik,
  epdkTekCek,
  epdkTopluCek,
  epsisCek,
  kimlikGecerli,
  ocpiCek,
  ocpiKimlik,
  ovoltCek,
  solCek,
  uuidKimlik,
} from "./kaynaklar.js"

const TAZE_SN = 60
const HATA_SN = 30
const SURE_MS = 6000
const EN_COK = 20
/** EPSIS verisi bu kadar dakikadan eskiyse bayat sayılır ve gösterilmez. */
const EPSIS_TAZE_DK = 15

const ocpiAg = sirket => ({ cek: s => ocpiCek(sirket, s), kimlik: ocpiKimlik, enCok: 40 })

/**
 * İzinli ağlar. cek(signal, env): kimlik → durum haritası. kimlik: kimlik biçimi (yoksa 1–9 haneli sayı); enCok: istek başına
 * en çok kimlik (yoksa EN_COK); guncellik: cek {c, guncel} döndürür ve kaynağın tazeliği denetlenir.
 */
export const DURUM_AGLAR = {
  bigstation: { cek: bigCek },
  acropol: { cek: acropolCek },
  neva: ocpiAg("nevasarj"),
  epsis: { cek: epsisCek, guncellik: true },
  lumicle: ocpiAg("lumicle"),
  ecojet: ocpiAg("ecojet"),
  solinved: { cek: solCek },
  ovolt: { cek: ovoltCek },
  astor: { cek: astorCek, kimlik: uuidKimlik, enCok: 40 },
  epdkt: { cek: epdkTopluCek, kimlik: epdkKimlik, enCok: 40 },
}

/** EPSIS verisi taze mi: guncel son EPSIS_TAZE_DK dakika içinde (saat farkı için 2 dk ileriye izin). */
function epsisTaze(guncel, simdi = Date.now()) {
  const t = typeof guncel === "string" ? Date.parse(guncel) : Number.NaN
  return Number.isFinite(t) && simdi - t <= EPSIS_TAZE_DK * 60000 && t - simdi <= 120000
}

/** Kaynak hatasının yanıta yazılabilecek kısa nedeni; bizim iletimiz değilse "diğer". */
function hataNedeni(e) {
  const m = String(e?.message || e?.name || "")
  return /^(durum [0-9a-zçğıöşü ]{1,12}|AbortError|TimeoutError|TypeError)$/i.test(m) ? m : "diğer"
}

async function yenile(ag, env) {
  const a = DURUM_AGLAR[ag]
  try {
    const c = await a.cek(AbortSignal.timeout(SURE_MS), env)
    const zaman = new Date().toISOString()
    return a.guncellik ? { zaman, c: c.c, guncel: c.guncel } : { zaman, c }
  } catch (e) {
    return { zaman: new Date().toISOString(), hata: 1, neden: hataNedeni(e) }
  }
}

/** Önbellekteki kayıt hâlâ geçerliyse onu, değilse null. */
async function gecerliKayit(anahtar) {
  const h = await onbellekten(anahtar)
  const d = h && (await h.json().catch(() => null))
  if (!d) return null
  const yas = Date.now() - Date.parse(d.zaman)
  return yas >= 0 && yas < (d.hata ? HATA_SN : TAZE_SN) * 1000 ? d : null
}

/** Ağın indirgenmiş durum listesi: önbellekten ya da kaynaktan (sonuç ve hata önbelleğe yazılır). */
async function durumAnlik(ag, ctx, env) {
  const anahtar = `https://wattkac.com/__durum/${ag}`
  const kayit = await gecerliKayit(anahtar)
  if (kayit) return kayit
  const d = await yenile(ag, env)
  const sn = d.hata ? HATA_SN : TAZE_SN
  onbellegeYaz(ctx, anahtar, Response.json(d, { headers: { "cache-control": `max-age=${sn}` } }))
  return d
}

/** c parametresindeki tekil kimlikler; biçim ya da sayı sınırı tutmazsa null. */
function kimlikler(a, ham) {
  const enCok = a.enCok || EN_COK
  const gecerli = a.kimlik || kimlikGecerli
  const ids = [...new Set(ham.split(","))]
  if (!ham || ham.length > (a.kimlik ? enCok * 41 : 220) || ids.length > enCok || !ids.every(gecerli)) return null
  return ids
}

/** GET /api/durum/<ağ>?c=… (ağ DURUM_AGLAR'da olmalı) */
export async function durumIstek(request, url, env, ctx) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const ag = url.pathname.slice("/api/durum/".length)
  const a = DURUM_AGLAR[ag]
  const ids = kimlikler(a, String(url.searchParams.get("c") || ""))
  if (!ids) return json({ ok: false, hata: "c" }, 400)
  const d = await durumAnlik(ag, ctx, env)
  if (d.hata || !d.c) return json({ ok: false, neden: d.neden || "diğer" }, 503)
  const bayat = a.guncellik && !epsisTaze(d.guncel)
  const cihazlar = Object.fromEntries(ids.map(id => [id, !bayat && Object.hasOwn(d.c, id) ? d.c[id] : "bilinmiyor"]))
  const o = a.guncellik
    ? { ok: true, zaman: d.zaman, guncel: d.guncel || null, cihazlar }
    : { ok: true, zaman: d.zaman, cihazlar }
  return json(o, 200, { "cache-control": "public, max-age=60" })
}

const tekYanit = (id, durum) =>
  json({ ok: true, zaman: new Date().toISOString(), cihazlar: { [id]: durum } }, 200, {
    "cache-control": "public, max-age=60",
  })

/** Kaynağa sorar: {yanit, sakla}; yalnızca bilinen müsaitlik önbelleğe yazılır. */
async function epdkSor(id, env) {
  try {
    const musait = await epdkTekCek(id, AbortSignal.timeout(SURE_MS), env)
    if (musait === null) return { yanit: tekYanit(id, "bilinmiyor"), sakla: false }
    return { yanit: tekYanit(id, musait ? "bos" : "sarj"), sakla: true }
  } catch (e) {
    const neden = e instanceof TypeError || e?.name === "TimeoutError" ? "erişilemedi" : e.message
    return { yanit: json({ ok: false, neden }, 503), sakla: false }
  }
}

/** GET /api/durum/epdk?c=14621635: tek istasyon; 60 sn önbellek. */
export async function epdkIstek(request, url, env, ctx) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const id = String(url.searchParams.get("c") || "")
  if (!epdkKimlik(id)) return json({ ok: false, hata: "c" }, 400)
  if (!env.EPDK_API_KEY) return json({ ok: false, neden: "anahtar yok" }, 503)
  const anahtar = `https://wattkac.com/__durum/epdk/${id}`
  const kayit = await onbellekten(anahtar)
  if (kayit) return kayit
  const { yanit, sakla } = await epdkSor(id, env)
  if (sakla) onbellegeYaz(ctx, anahtar, yanit)
  return yanit
}
