// POST /api/sapma {l: [[sEnlem, sBoylam, aEnlem, aBoylam, aYön, bEnlem, bBoylam, bYön], …]} → {ok, l: [[metre, saniye] | null]}
// Yol üstündeki istasyona uğrayıp aynı yola dönmek yolu ne kadar uzatır. Site her istasyon (S) için yolun üzerinde ~5 km
// önceki (A) ve ~5 km sonraki (B) noktayı yolun yönüyle gönderir. Sapma = (A → S) + (S → B) − (A → B). A ve B yolun yönüne
// kilitlenir (bearings): bölünmüş yolda karşı şeride oturtulmaz, karşı taraftaki istasyon için dönüşe gidip gelmek de hesaba
// girer. Tek OSRM "table" isteğiyle en çok EN_COK istasyon; aynı istek 7 gün önbellekte.
import { govdeYaDa, json, onbellegeYaz, onbellekten, osrmSiniri, ozetle, tanitim, tr5 } from "./ortak.js"
import { ROTA_SN, ROTA_SURE_MS } from "./rota.js"

const OSRM = "https://router.project-osrm.org/table/v1/driving/"
const EN_COK = 40

const yon = d => Math.round(((d % 360) + 360) % 360)
const sayiMi = v => typeof v === "number" && Number.isFinite(v)

/** İstek satırları → {A, S, B} (A ve B yönlü) ya da hata kodu. */
function noktalar(l) {
  const A = []
  const S = []
  const B = []
  for (const x of l) {
    if (!Array.isArray(x) || x.length !== 8 || !x.every(sayiMi)) return "istek"
    const s = tr5(x[0], x[1])
    const a = tr5(x[2], x[3])
    const b = tr5(x[5], x[6])
    if (!s || !a || !b) return "nokta"
    S.push(s)
    A.push([...a, yon(x[4])])
    B.push([...b, yon(x[7])])
  }
  return { A, S, B }
}

/** bas'tan başlayan k ardışık sıra, ";" ile. */
const sira = (bas, k) => Array.from({ length: k }, (_, i) => bas + i).join(";")

/** OSRM table adresi: kaynaklar A ve S, hedefler S ve B. yaricap: yönlü noktalar 100 m içinde aranır. */
function tabloAdresi({ A, S, B }, yaricap) {
  const n = S.length
  const nok = [...A, ...S, ...B]
  const yol = nok.map(p => `${p[1]},${p[0]}`).join(";")
  const yonler = nok.map(p => (p.length > 2 ? `${p[2]},45` : "")).join(";")
  const ek = yaricap ? "&radiuses=" + nok.map(p => (p.length > 2 ? "100" : "unlimited")).join(";") : ""
  return `${OSRM}${yol}?sources=${sira(0, 2 * n)}&destinations=${sira(n, 2 * n)}&annotations=distance,duration&bearings=${yonler}${ek}`
}

async function tablo(u) {
  try {
    const r = await fetch(u, { headers: tanitim("yol ustu sapma"), signal: AbortSignal.timeout(ROTA_SURE_MS) })
    const v = await r.json().catch(() => null)
    return v?.code === "Ok" && Array.isArray(v.distances) && Array.isArray(v.durations) ? v : null
  } catch {
    return null
  }
}

/** Satırlar A0..An-1, S0..Sn-1; sütunlar S0..Sn-1, B0..Bn-1. Eksik hücrede null. */
function sapmalar(D, T, n) {
  return Array.from({ length: n }, (_, i) => {
    const hucre = M => [M[i]?.[i], M[n + i]?.[n + i], M[i]?.[n + i]]
    const v = hucre(D)
    const t = hucre(T)
    if (![...v, ...t].every(x => typeof x === "number")) return null
    return [Math.max(0, Math.round(v[0] + v[1] - v[2])), Math.max(0, Math.round(t[0] + t[1] - t[2]))]
  })
}

/** Noktaların sapma yanıtı: önbellekten, yoksa OSRM'den. */
async function sapmaYaniti(N, request, env, ctx) {
  const yaricapli = tabloAdresi(N, true)
  const anahtar = "https://wattkac.com/__sapma/" + (await ozetle(yaricapli))
  const kayit = await onbellekten(anahtar)
  if (kayit) return kayit
  const dolu = await osrmSiniri(request, env, "sapma")
  if (dolu) return dolu
  // Bir yol noktası 100 m içinde oturmazsa (OSRM NoSegment) tüm grup düşmesin diye yarıçapsız yeniden denenir
  const j = (await tablo(yaricapli)) || (await tablo(tabloAdresi(N, false)))
  if (!j) return json({ ok: false, hata: "yol hizmeti" }, 502)
  const yanit = json({ ok: true, l: sapmalar(j.distances, j.durations, N.S.length) }, 200, {
    "cache-control": `public, max-age=${ROTA_SN}`,
  })
  onbellegeYaz(ctx, anahtar, yanit)
  return yanit
}

/** POST /api/sapma */
export async function sapmaIstek(request, url, env, ctx) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  const l = (await govdeYaDa(request, 8000))?.l
  if (!Array.isArray(l) || !l.length || l.length > EN_COK) return json({ ok: false, hata: "istek" }, 400)
  const N = noktalar(l)
  if (typeof N === "string") return json({ ok: false, hata: N }, 400)
  return sapmaYaniti(N, request, env, ctx)
}
