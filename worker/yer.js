// GET /api/yer?q=…&lat=…&lon=… → {ok, l: [{ad, alt, tur, lat, lon}]} (harita arama kutusu).
// Photon (photon.komoot.io, OpenStreetMap verisi) üzerinden adres, mahalle, sokak, işyeri, okul, hastane… Türkiye sınır
// kutusuyla; konum verilirse yakındakiler öne alınır (0,1°'ye yuvarlanır: önbellek paylaşılır, konum ayrıntısı gitmez).
// Aynı sorgu 1 gün önbellekte; bir alt sorgu düştüyse eksik sonuç 5 dakika.
import { json, onbellegeYaz, onbellekten, tanitim, tr5 } from "./ortak.js"
import { YER_KAT, yerTur } from "./yer-tur.js"

const PHOTON = "https://photon.komoot.io/api/"
const SURE_MS = 3500
const TR = "25.5,35.5,45,42.5"
const EN_COK = 8

const katla = x => x.toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "")
const GENEL_SOZ = /^(en|yakin|yakindaki|otobus|sehirlerarasi|uluslararasi|devlet)$/

/** Koordinat [boylam, enlem] Türkiye'deyse 5 haneye yuvarlanmış [enlem, boylam]. */
function turkiyede(p, c) {
  if (!Array.isArray(c) || (p.countrycode && p.countrycode !== "TR")) return null
  return tr5(c[1], c[0])
}

/** "Sokak No:5" ya da "Sokak"; sokak yoksa boş. */
function sokakAdi(p) {
  if (!p.street) return ""
  return p.housenumber ? `${p.street} No:${p.housenumber}` : p.street
}

/** Photon sonucu → yer kaydı; Türkiye dışında ya da adsızsa null. */
function yerDon(f) {
  const p = f.properties || {}
  const nok = turkiyede(p, f.geometry?.coordinates)
  if (!nok) return null
  const sokak = sokakAdi(p)
  const ad = p.name || sokak || p.district || p.city
  if (!ad) return null
  const alt = [...new Set([p.name ? sokak : "", p.locality, p.district, p.city, p.state])].filter(x => x && x !== ad)
  return {
    ad: String(ad).slice(0, 90),
    alt: alt.slice(-3).join(", ").slice(0, 120),
    tur: yerTur(p),
    lat: nok[0],
    lon: nok[1],
  }
}

async function photonBir(u) {
  try {
    const r = await fetch(u, { headers: tanitim("yer arama"), signal: AbortSignal.timeout(SURE_MS) })
    const j = r.ok ? await r.json() : null
    return Array.isArray(j?.features) ? j.features : null
  } catch {
    return null
  }
}

/** Photon'un açık sunucusu zaman zaman yanıt vermiyor: kısa süre sınırı, gerekirse yeniden deneme. */
async function photon(u, deneme = 2) {
  const l = await photonBir(u)
  return l || deneme <= 1 ? l : photon(u, deneme - 1)
}

const sorgu = (metin, ek) => `${PHOTON}?q=${encodeURIComponent(metin)}&lang=default${ek}`

const kaydir = (v, d) => (v + d).toFixed(1)

/** Yalnızca tür sözcüğü mü yazılmış ("otogar"); başka sözcük de varsa ("bursa otogar") Photon'un sırası korunur. */
const yalin = (q, kat) =>
  !katla(q)
    .split(/\s+/)
    .some(w => w && !kat[0].test(w) && !GENEL_SOZ.test(w))

/**
 * Photon istekleri: genel arama; sorgu genel bir yer sözcüğüyse ("otogar", "hastane"…) ayrıca OSM türüyle tüm Türkiye'de
 * ve (yalnızca tür sözcüğü yazıldıysa) yakın çevrede (~60 km) türün yaygın adlarıyla. Photon adında o sözcük geçeni bulur
 * (Ankara'da "otogar" → Kırıkkale Otogarı; AŞTİ'nin adında "otogar" yok), tür araması bunu düzeltir.
 */
function istekler(q, yak) {
  const bias = yak ? `&lat=${yak[0]}&lon=${yak[1]}&location_bias_scale=0.3` : ""
  const genel = photon(sorgu(q, `&limit=12&bbox=${TR}${bias}`))
  const kat = YER_KAT.find(k => k[0].test(katla(q)))
  if (!kat) return { genel, tur: [], yakinSirala: false }
  const tur = [photon(sorgu(q, `&limit=8&osm_tag=${kat[1]}&bbox=${TR}${bias}`), 1)]
  const yakinSirala = yalin(q, kat)
  if (yak && yakinSirala) {
    const yerel = `${kaydir(yak[1], -0.8)},${kaydir(yak[0], -0.6)},${kaydir(yak[1], 0.8)},${kaydir(yak[0], 0.6)}`
    for (const ad of kat[2]) tur.push(photon(sorgu(ad, `&limit=8&osm_tag=${kat[1]}&bbox=${yerel}`)))
  }
  return { genel, tur, yakinSirala }
}

/** Aynı ad ~300 m içinde (bir binanın iki kaydı), aynı yolun parçaları ~2 km içinde bir kez. */
function tekillestir(yerler) {
  const l = []
  for (const o of yerler) {
    const [da, do_] = o.tur === "Yol" ? [0.02, 0.025] : [0.003, 0.004]
    if (!l.some(z => z.ad === o.ad && Math.abs(z.lat - o.lat) < da && Math.abs(z.lon - o.lon) < do_)) l.push(o)
    if (l.length >= EN_COK) break
  }
  return l
}

const yerler = l => (l || []).map(yerDon).filter(Boolean)

/** Tür araması sonuçları önce (yakin verilirse yakınlık sırasıyla), sonra genel arama; tekilleştirilmiş. */
function birlestir(genel, tur, yakin) {
  const uz = o => Math.hypot(o.lat - yakin[0], (o.lon - yakin[1]) * 0.77)
  const turlu = tur.flatMap(yerler)
  return tekillestir([...(yakin ? turlu.toSorted((a, b) => uz(a) - uz(b)) : turlu), ...yerler(genel)])
}

/** Aramayı yapar: {l, tam} (tam: tüm alt sorgular yanıt verdi); hiçbiri yanıt vermezse null. */
async function ara(q, yak) {
  const ist = istekler(q, yak)
  const [genel, ...tur] = await Promise.all([ist.genel, ...ist.tur])
  if (!genel && !tur.some(Boolean)) return null
  return { l: birlestir(genel, tur, ist.yakinSirala && yak), tam: Boolean(genel) && tur.every(Boolean) }
}

/** Konum parametreleri Türkiye içindeyse 0,1°'ye yuvarlanmış [enlem, boylam]. */
function yakinlik(url) {
  const la = +url.searchParams.get("lat")
  const lo = +url.searchParams.get("lon")
  return Number.isFinite(la) && Number.isFinite(lo) && tr5(la, lo)
    ? [Math.round(la * 10) / 10, Math.round(lo * 10) / 10]
    : null
}

/** GET /api/yer */
export async function yerIstek(request, url, env, ctx) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const q = String(url.searchParams.get("q") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
  if (q.length < 2) return json({ ok: false, hata: "sorgu" }, 400)
  const yak = yakinlik(url)
  const anahtar = `https://wattkac.com/__yer2/${encodeURIComponent(q.toLocaleLowerCase("tr"))}/${yak ? yak.join(",") : "-"}`
  const kayit = await onbellekten(anahtar)
  if (kayit) return kayit
  const s = await ara(q, yak)
  if (!s) return json({ ok: false, hata: "yer hizmeti" }, 502)
  const yanit = json({ ok: true, l: s.l }, 200, { "cache-control": `public, max-age=${s.tam ? 86400 : 300}` })
  onbellegeYaz(ctx, anahtar, yanit)
  return yanit
}
