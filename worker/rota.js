// GET /api/rota?a=enlem,boylam&b=enlem,boylam → iki nokta arasındaki karayolu güzergâhları.
// Kaynak OSRM (OpenStreetMap verisiyle yol bulma). Ziyaretçinin IP'si dış hizmete gitmez (istek Worker'dan çıkar); uçlar
// ~100 m'ye yuvarlanır, sonuç 7 gün önbellekte kalır. Yanıt: {ok, km, dk, p: [[enlem, boylam], …], t?, alt: [aynı biçimde
// en çok 3 güzergâh]}; üst alanlar ilk (en hızlı) güzergâhtır. Çizgi ~40 m hassasiyete sadeleştirilir.
import { json, onbellegeYaz, onbellekten, osrmSiniri, tanitim } from "./ortak.js"

const OSRM = "https://router.project-osrm.org/route/v1/driving/"
export const ROTA_SN = 7 * 86400
export const ROTA_SURE_MS = 9000
const TOL_M = 40
const NOKTA = /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/

/** "enlem,boylam" → Türkiye içindeyse 3 haneye yuvarlanmış [enlem, boylam], değilse null. */
function rotaNokta(v) {
  const m = NOKTA.exec(v || "")
  if (!m) return null
  const a = +m[1]
  const o = +m[2]
  if (a < 35.5 || a > 42.5 || o < 25.5 || o > 45) return null
  return [Math.round(a * 1000) / 1000, Math.round(o * 1000) / 1000]
}

/** [i, j] aralığında i–j doğrusuna en uzak nokta: [sıra, uzaklık²]. */
function enUzak(xy, i, j) {
  const [x1, y1] = xy[i]
  const dx = xy[j][0] - x1
  const dy = xy[j][1] - y1
  const L = dx * dx + dy * dy
  let en = [-1, -1]
  for (let n = i + 1; n < j; n++) {
    const [x, y] = xy[n]
    const t = L ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / L)) : 0
    const ex = x1 + t * dx - x
    const ey = y1 + t * dy - y
    if (ex * ex + ey * ey > en[1]) en = [n, ex * ex + ey * ey]
  }
  return en
}

/** Douglas–Peucker (yinelemesiz); noktalar [enlem, boylam], tolerans metre (yerel düzlem). Tutulan noktaların sıraları. */
function sadele(p, tolM) {
  if (p.length < 3) return p.map((_, i) => i)
  const k = Math.cos((p[0][0] * Math.PI) / 180)
  const M = 111320
  const xy = p.map(([a, o]) => [o * k * M, a * M])
  const tut = new Uint8Array(p.length)
  tut[0] = tut[p.length - 1] = 1
  const yigin = [[0, p.length - 1]]
  while (yigin.length) {
    const [i, j] = yigin.pop()
    const [n, u] = enUzak(xy, i, j)
    if (n > 0 && u > tolM * tolM) {
      tut[n] = 1
      yigin.push([i, n], [n, j])
    }
  }
  return p.flatMap((_, n) => (tut[n] ? [n] : []))
}

const yuvarla = v => Math.round(v * 1e5) / 1e5

/** Tutulan noktalara başlangıçtan OSRM sürüş süresi (sn); süre dizisi noktalarla eşleşmezse undefined. */
function birikmisSure(rt, nokta, tutulan) {
  const sure = (rt.legs || []).flatMap(l => (Array.isArray(l.annotation?.duration) ? l.annotation.duration : []))
  if (sure.length !== nokta - 1) return undefined
  const kum = [0]
  for (const d of sure) kum.push(kum.at(-1) + d)
  return tutulan.map(i => Math.round(kum[i]))
}

/** OSRM güzergâhı → {km, dk, p, t?}. */
function guzergah(rt) {
  const tam = rt.geometry.coordinates.map(([o, e]) => [e, o])
  const k = sadele(tam, TOL_M)
  const o = {
    km: Math.round(rt.distance / 100) / 10,
    dk: Math.round(rt.duration / 60),
    p: k.map(i => [yuvarla(tam[i][0]), yuvarla(tam[i][1])]),
  }
  const t = birikmisSure(rt, tam.length, k)
  if (t) o.t = t
  return o
}

async function osrmRota(a, b) {
  const r = await fetch(
    `${OSRM}${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson&steps=false&alternatives=3&annotations=duration`,
    { headers: tanitim("yol ustu istasyonlar"), signal: AbortSignal.timeout(ROTA_SURE_MS) },
  )
  return r.ok ? r.json() : null
}

/** GET /api/rota */
export async function rotaIstek(request, url, env, ctx) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const a = rotaNokta(url.searchParams.get("a"))
  const b = rotaNokta(url.searchParams.get("b"))
  if (!a || !b) return json({ ok: false, hata: "nokta" }, 400)
  const anahtar = `https://wattkac.com/__rota3/${a.join(",")}/${b.join(",")}`
  const kayit = await onbellekten(anahtar)
  if (kayit) return kayit
  const dolu = await osrmSiniri(request, env, "rota")
  if (dolu) return dolu
  const j = await osrmRota(a, b).catch(() => null)
  if (!j) return json({ ok: false, hata: "yol hizmeti" }, 502)
  const yollar = (j.code === "Ok" && Array.isArray(j.routes) ? j.routes : [])
    .filter(rt => Array.isArray(rt.geometry?.coordinates) && rt.geometry.coordinates.length > 1)
    .slice(0, 3)
    .map(guzergah)
  if (!yollar.length) return json({ ok: false, hata: "yol yok" }, 404)
  const yanit = json({ ok: true, ...yollar[0], alt: yollar }, 200, { "cache-control": `public, max-age=${ROTA_SN}` })
  onbellegeYaz(ctx, anahtar, yanit)
  return yanit
}
