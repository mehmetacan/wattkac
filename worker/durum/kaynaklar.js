// Anlık durum kaynakları. Her okuyucu kaynağın tüm listesini tek seferde alır ve GELİR GELMEZ kimlik başına tek duruma
// indirger: "bos" | "sarj" | "bilinmiyor" ya da soket sayıları {bos, dolu, toplam}. Başka alan (ölçüm, şarj yüzdesi, oturum
// sahibinin adı / plakası vb.) okunmaz, saklanmaz, döndürülmez. Hata iletileri kısa ve bizimdir ("durum 403", "durum boş"…);
// kaynak yanıtından metin taşınmaz.
import { tanitim } from "../ortak.js"

const BASLIK = tanitim("anlik durum")
const EPDK_API = "https://api.wattkac.com"

export const kimlikGecerli = id => /^\d{1,9}$/.test(id)
export const ocpiKimlik = id => /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id)
export const uuidKimlik = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
export const epdkKimlik = id => /^\d{6,10}$/.test(id)

/** Kaynağı ister; yanıt başarısızsa "durum <kod>" hatası fırlatır. */
async function iste(url, init) {
  const r = await fetch(url, init)
  if (!r.ok) throw new Error("durum " + r.status)
  return r
}

function bosDegil(harita) {
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return harita
}

function dizi(v) {
  if (!Array.isArray(v)) throw new Error("durum biçim")
  return v
}

/** Kayıtları haritaya ekler; aynı kimlik ikinci kez gelirse ilki kalır. */
function durumEkle(harita, liste, durumu) {
  for (const x of liste) {
    const id = String(x?.id ?? "")
    if (kimlikGecerli(id) && !(id in harita)) harita[id] = durumu(x)
  }
}

const OCPP_DOLU = new Set(["preparing", "charging", "suspendedev", "suspendedevse", "finishing"])

/**
 * OCPP soket durumu: Available → "bos"; Preparing / Charging / SuspendedEV / SuspendedEVSE / Finishing → "sarj";
 * Closed, Faulted, Unavailable, Reserved ve bilinmeyenler → "bilinmiyor".
 */
function ocppDurumu(v) {
  const st = typeof v === "string" ? v.toLowerCase() : ""
  if (st === "available") return "bos"
  return OCPP_DOLU.has(st) ? "sarj" : "bilinmiyor"
}

const BIG_URL = "https://bsx-reverse.ee-w.workers.dev/api/stations?offset={o}&limit=100"
const BIG_SAYFA = 10
const BAGLI = new Set(["wifionline", "gsmonline"])

/** BIG Station cihazı: bağlı değilse "bilinmiyor"; bağlıysa status active → "sarj", passive → "bos". */
function bigDurumu(x) {
  if (!BAGLI.has(x.liveStatus)) return "bilinmiyor"
  if (x.status === "active") return "sarj"
  return x.status === "passive" ? "bos" : "bilinmiyor"
}

async function bigSayfa(harita, sayfa, signal) {
  if (sayfa >= BIG_SAYFA) throw new Error("durum sayfa")
  const r = await iste(BIG_URL.replace("{o}", String(sayfa * 100)), { headers: BASLIK, signal })
  const liste = dizi((await r.json()).stations)
  durumEkle(harita, liste, bigDurumu)
  return liste.length < 100 ? harita : bigSayfa(harita, sayfa + 1, signal)
}

/**
 * BIG Station: BIG Station'ın sistemini okuyan, giriş gerektirmeyen üçüncü taraf salt okunur servisin halka açık listesi
 * (100'erli sayfalar, yenileme başına ≈4 istek). O servisin başka hiçbir adresi çağrılmaz. Sayfalama sabit sıralı değildir.
 */
export const bigCek = signal => bigSayfa({}, 0, signal)

/**
 * Acropol Şarj: ağın kendi haritasının (acropolsarj.com/evsarjharitasi.aspx) kullandığı, giriş gerektirmeyen tek liste
 * (≈150 KB, tüm istasyonlar tek istekte). Kimlik soket kimliğidir.
 */
export async function acropolCek(signal) {
  const r = await iste("https://ipi8yuvwgw.eu-central-1.awsapprunner.com/api/getAllAndFilteredStations", {
    headers: BASLIK,
    signal,
  })
  const harita = {}
  for (const ist of dizi((await r.json()).data))
    for (const u of Array.isArray(ist?.unites) ? ist.unites : [])
      if (Array.isArray(u?.sockets)) durumEkle(harita, u.sockets, x => ocppDurumu(x.status))
  return bosDegil(harita)
}

const OCPI_DURUM = { AVAILABLE: "bos", CHARGING: "sarj", BLOCKED: "sarj" }
const OCPI_KALIP =
  /\{"id":"([A-Za-z0-9][A-Za-z0-9_-]{0,39})","country_code"|"evse_id":"[^"]{0,80}","status":"([A-Z_]{1,20})"/g

/**
 * electroop OCPI 2.2 "locations" listesi (Neva Şarj, Lumicle, Ecojet): ağların haritasının kullandığı, giriş gerektirmeyen
 * liste (50–650 KB; tek lokasyon ucu ve sayfalama yok). CPU sınırı için JSON ayrıştırılmaz: metin yalnızca lokasyon başı
 * ('{"id":"…","country_code"') ve EVSE durumu ('"evse_id":"…","status":"…"') kalıplarıyla taranır; lokasyonun durumu ilk
 * EVSE'ninkidir. AVAILABLE → "bos"; CHARGING, BLOCKED (soketin önü dolu) → "sarj"; diğerleri → "bilinmiyor".
 * Otopriz aynı platformda ama listesi 1,2 MB: taraması ücretsiz planın 10 ms CPU sınırını aşıyor.
 */
export async function ocpiCek(sirket, signal) {
  const r = await iste(`https://${sirket}.mapcontentpartners.service.electroop.io/2.2/locations`, {
    headers: BASLIK,
    signal,
  })
  const harita = Object.create(null)
  let id = null
  for (const [, lokasyon, durum] of (await r.text()).matchAll(OCPI_KALIP)) {
    if (lokasyon !== undefined) id = lokasyon
    else if (id !== null) {
      harita[id] ??= OCPI_DURUM[durum] || "bilinmiyor"
      id = null
    }
  }
  return bosDegil(harita)
}

/**
 * Solinved: ağın haritası olan Doldur CPMS kiracı sayfası (≈55 KB HTML). Sayfadaki chargePointsData dizisinden yalnızca
 * soket kimliği ve lastStatus (OCPP) okunur.
 */
export async function solCek(signal) {
  const r = await iste("https://cpms-api.doldurapp.com/ChargePoint/GetChargePointLocationsMap?tenantCode=SOL", {
    headers: { ...BASLIK, accept: "text/html" },
    signal,
  })
  const m = /const\s+chargePointsData\s*=\s*'(.*?)';/s.exec(await r.text())
  if (!m) throw new Error("durum biçim")
  const soketler = dizi(JSON.parse(m[1])).flatMap(s =>
    (Array.isArray(s?.chargeUnits) ? s.chargeUnits : []).flatMap(u =>
      Array.isArray(u?.connectors) ? u.connectors : [],
    ),
  )
  const harita = {}
  durumEkle(harita, soketler, c => ocppDurumu(c.lastStatus))
  return bosDegil(harita)
}

/** "müsait/toplam" metni → [müsait, toplam]; bozuksa null. */
function oran(t) {
  const m = /^(\d{1,3})\/(\d{1,3})$/.exec(String(t || ""))
  return m && +m[1] <= +m[2] ? [+m[1], +m[2]] : null
}

function ovoltSayilari(s) {
  const ac = oran(s.ac?.text)
  const dc = oran(s.dc?.text)
  if (!ac || !dc || !(ac[1] + dc[1])) return "bilinmiyor"
  const bos = ac[0] + dc[0]
  const toplam = ac[1] + dc[1]
  return { bos, dolu: toplam - bos, toplam }
}

/**
 * Ovolt: ağın haritasının (ovolt.com.tr/istasyon-haritasi) kullandığı, giriş gerektirmeyen tek liste (POST, gövde "[]",
 * ≈110 KB). Yalnızca id ile ac.text / dc.text ("müsait/toplam") okunur; "dolu" müsait olmayan sokettir (şarjda ya da
 * hizmet dışı, kaynak ayırmıyor).
 */
export async function ovoltCek(signal) {
  const r = await iste("https://mobil-api.ovolt.com.tr/api/App/stations/cards", {
    method: "POST",
    headers: { ...BASLIK, "content-type": "application/json" },
    body: "[]",
    signal,
  })
  const j = await r.json()
  const harita = {}
  durumEkle(harita, dizi(j?.result?.stations || j?.stations), ovoltSayilari)
  return bosDegil(harita)
}

const sayi = v => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : null)

/** EPSIS lokasyonu: boş = aa+ad, dolu = bb, toplam = ta+td; bakımda (m), yakında (p) ya da tutarsızsa "bilinmiyor". */
function epsisSayilari(p) {
  const [aa, ad, ta, td, bb] = [p.aa, p.ad, p.ta, p.td, p.bb].map(sayi)
  if (p.st === "m" || p.st === "p" || [aa, ad, ta, td, bb].includes(null)) return "bilinmiyor"
  if (aa > ta || ad > td || aa + ad + bb > ta + td || !(ta + td)) return "bilinmiyor"
  return { bos: aa + ad, dolu: bb, toplam: ta + td }
}

/** Kaynağın son yenileme zamanı; yenileme aksıyorsa (stale) ya da okunamıyorsa null. */
function epsisGuncel(meta) {
  const t = meta?.stale === false ? meta.updated_at : null
  return typeof t === "string" && t.length <= 40 ? t : null
}

/**
 * EPSIS: ağın kendi haritasının (www.epsis.net/lokasyonlar) kullandığı /api/public/locations (GeoJSON, ≈100 KB). EPSIS
 * telefonla izin verdi (14 Kasım 2026: "siteden alabilirsiniz, kaynaklarımız açık"); robots.txt'teki /api/ yasağı bu izinle
 * aşılır ve yalnızca bu yol çağrılır. Alanlar EPSIS'in map.js'inden: aa/ad müsait AC/DC, ta/td toplam AC/DC, bb dolu soket,
 * st lokasyon durumu. guncel: meta.stale false ise meta.updated_at, değilse null.
 */
export async function epsisCek(signal) {
  const r = await iste("https://www.epsis.net/api/public/locations?lang=tr", { headers: BASLIK, signal })
  const j = await r.json()
  const harita = {}
  durumEkle(
    harita,
    dizi(j?.data?.features).map(f => f?.properties),
    epsisSayilari,
  )
  return { c: bosDegil(harita), guncel: epsisGuncel(j.meta) }
}

function anahtarli(env) {
  if (!env?.EPDK_API_KEY) throw new Error("durum anahtar yok")
  return { accept: "application/json", "X-API-Key": env.EPDK_API_KEY }
}

function astorListe(j) {
  const l = Array.isArray(j) ? j : j && (j.stations || j.items || j.data || j.result?.items)
  return dizi(l)
}

function astorSayilari(soketler) {
  const h = { bos: 0, dolu: 0, ariza: 0, toplam: 0 }
  for (const c of soketler) {
    h.toplam++
    if (c?.maintenance || c?.state === "broked") h.ariza++
    else if (c?.state === "available") h.bos++
    else if (c?.state === "busy") h.dolu++
  }
  return h
}

/**
 * ASTOR Şarj: kendi sunucumuz (api.wattkac.com/api/astor; Astor'un harita listesini aktarır, X-API-Key = EPDK_API_KEY).
 * Lokasyon kimliği (UUID) → {bos, dolu, ariza, toplam}; soket durumu available | busy | broked, maintenance: bakımda.
 */
export async function astorCek(signal, env) {
  const r = await iste(`${EPDK_API}/api/astor/stations`, { headers: anahtarli(env), signal })
  const harita = {}
  for (const s of astorListe(await r.json())) {
    const id = String(s?.location_id || s?.id || "")
    if (!uuidKimlik(id)) continue
    const yeni = astorSayilari(Array.isArray(s.connectors) ? s.connectors : [])
    const h = (harita[id] ??= { bos: 0, dolu: 0, ariza: 0, toplam: 0 })
    for (const k of Object.keys(h)) h[k] += yeni[k]
  }
  return bosDegil(harita)
}

const EPDK_TOPLU_KALIP = /"id":(\d{6,10}),"lat"|"available":(true|false)/g

/**
 * EPDK Şarj@TR toplu listesi (api.wattkac.com/api/stations; sarjtr Worker IP'lerini engellediği için kendi sunucumuzdan).
 * Yanıt ≈2,5 MB: JSON ayrıştırılmaz, yalnızca istasyon kimliği ("id":…,"lat") ve ardından gelen "available" sırayla okunur.
 * 1000'den az istasyon çıkarsa biçim değişmiş sayılır.
 */
export async function epdkTopluCek(signal, env) {
  const r = await iste(`${EPDK_API}/api/stations`, { headers: anahtarli(env), signal })
  const harita = {}
  let id = null
  for (const [, kimlik, musait] of (await r.text()).matchAll(EPDK_TOPLU_KALIP)) {
    if (kimlik) id = kimlik
    else if (id) {
      harita[id] = musait === "true" ? "bos" : "sarj"
      id = null
    }
  }
  if (Object.keys(harita).length < 1000) throw new Error("durum boş")
  return harita
}

/** EPDK tek istasyon müsaitliği: true / false, istasyon yoksa null. */
export async function epdkTekCek(id, signal, env) {
  const r = await fetch(`${EPDK_API}/api/station/${id}/availability`, {
    headers: { "X-API-Key": env.EPDK_API_KEY },
    signal,
  })
  if (r.status === 404) return null
  if (!r.ok) throw new Error("durum " + r.status)
  const j = await r.json().catch(() => null)
  if (typeof j?.available !== "boolean") throw new Error("biçim")
  return j.available
}
