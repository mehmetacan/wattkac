// Yol üstü: aranan yere giden karayolu (/api/rota) boyunca, sapması en fazla seçilen sınır kadar olan istasyonlar.
// Liste yol sırasıyla; yoldan 3 km'den fazla bir dakika çıkılırsa yol bulunulan yerden yeniden hesaplanır.
import L from "leaflet"
import { oku, yaz } from "@/lib/depo"
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { an } from "@/lib/olay"
import { E, M, PAGE, YMZ, degisti, kapatHepsi, listeBasi, setMsg, sheetDurum } from "./depo"
import { sigdir, takipBirak, takipMerkez } from "./kamera"
import { konumDinle, konumTaze, locate } from "./konum"
import { refresh } from "./suzme"
import type { Guzergah, Yer, Yol } from "./tipler"
import { YER, yerKapat, yerYukle, yolSonYaz } from "./yer"
import { sapmaTumu } from "./sapma"
import { YOL_KOR, yolHazirla, yolIlerle, yolKalan, yolNokta } from "./yolHesap"

const SAPMA_ANAHTAR = "wk.sapma"
/** Kayıtlı sapma sınırı; artık seçenek olmayan 100 m, 250 m sayılır. */
function kayitliSapma() {
  const m = Number(oku(SAPMA_ANAHTAR) || 0)
  if (YOL_KOR.includes(m)) return m
  return m === 100 ? 250 : 500
}
M.yolKor = kayitliSapma()

export const korAd = (m: number) => (m < 1000 ? `${m} m` : `${m / 1000} km`)
export const yolIleriTxt = (m: number) => (m < 150 ? "Yanında" : uzaklik(m))
export const sureAd = (dk: number) =>
  dk >= 60 ? `${Math.floor(dk / 60)} sa${dk % 60 ? " " + (dk % 60) + " dk" : ""}` : `${dk} dk`

const yol = {
  katman: null as L.LayerGroup | null,
  mzMark: null as L.CircleMarker | null,
  takipT: 0,
  yenT: 0,
  kuruluyor: false,
}

/** Rotayı izle: harita konumu takip eder. */
export function takipBasla(el: boolean) {
  clearTimeout(yol.takipT)
  if (!M.yol) return
  if (!M.me) return locate(false)
  M.takip = true
  if (el) an("filtre", "rotayi izle")
  takipMerkez(true)
  degisti()
}
/** Kişi haritayı kaydırınca izleme ve bekleyen otomatik izleme biter. */
export function takipIptal() {
  clearTimeout(yol.takipT)
  takipBirak()
}

export function yuAc() {
  kapatHepsi()
  if (M.yol) {
    M.yumAcik = true
    degisti()
    return
  }
  void yerYukle()
  E.mq?.focus()
}
export function korSec(m: number, yerden: boolean) {
  M.yolKor = m
  yaz(SAPMA_ANAHTAR, String(m))
  if (yerden) {
    degisti()
    if (M.yer) void yolKur(M.yer)
    return
  }
  if (M.yol) {
    M.yol.kor = m
    M.shown = PAGE
    sapmaTumu()
    refresh()
  }
  kapatHepsi()
}

function yolMsg(t: string, bad = false, sessiz = false) {
  if (M.yer) {
    M.yerMsg = t ? { t, bad } : null
    degisti()
  } else if (!sessiz && t) setMsg(t)
}

type RotaYaniti = {
  ok: boolean
  p: [number, number][]
  km: number
  dk: number
  alt?: Guzergah[]
}
const ROTA_SURE_MS = 12_000
async function rotaAl(a: { lat: number; lon: number }, b: [number, number]): Promise<RotaYaniti | null> {
  const u = `/api/rota?a=${a.lat.toFixed(4)},${a.lon.toFixed(4)}&b=${b[0].toFixed(4)},${b[1].toFixed(4)}`
  const j = (await fetch(u, { signal: AbortSignal.timeout(ROTA_SURE_MS) })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)) as RotaYaniti | null
  return j?.ok && Array.isArray(j.p) && j.p.length > 1 ? j : null
}

type KurSecenek = { yenile?: boolean; oto?: boolean }
type Nokta = { lat: number; lon: number }

/** Karayolu alınamadıysa düz hat (km kuş uçuşu, süre bilinmez). */
function guzergah(r: RotaYaniti | null, bas: Nokta, yer: Yer): Pick<Yol, "duz" | "km" | "dk" | "p"> {
  if (!r)
    return {
      duz: true,
      km: mesafe(bas, yer) / 1000,
      dk: null,
      p: [
        [bas.lat, bas.lon],
        [yer.lat, yer.lon],
      ],
    }
  return { duz: false, km: r.km, dk: r.dk, p: r.p }
}
const altGuzergahlar = (r: RotaYaniti | null) =>
  r?.alt && r.alt.length > 1 ? r.alt.filter(x => Array.isArray(x.p) && x.p.length > 1) : null

function yolOlustur(y: Yer, bas: Nokta, r: RotaYaniti | null, o: KurSecenek): Yol {
  const yer: Yer = { ad: y.ad, alt: y.alt || y.il || "", tur: y.tur || "", lat: y.lat, lon: y.lon }
  const alt = altGuzergahlar(r)
  const yeni: Yol = {
    ad: y.ad,
    yer,
    ...guzergah(r, bas, yer),
    kor: M.yolKor,
    menzil: o.yenile && M.yol ? M.yol.menzil : null,
    alt,
    ai: alt ? 0 : undefined,
    m: new Map(),
    kum: [],
    sap: new Map(),
  }
  if (alt) yolAltAd(alt)
  yolHazirla(yeni)
  return yeni
}

const OTOMATIK_IZLEME_MS = 3500
function yolUygula(yeni: Yol, o: KurSecenek) {
  yerKapat()
  Object.assign(M, {
    yol: yeni,
    sort: "yol",
    sel: null,
    group: null,
    shown: PAGE,
  })
  yolSonYaz(yeni.yer)
  sapmaTumu()
  kapatHepsi()
  if (M.s === "peek") sheetDurum("half")
  if (o.yenile && M.takip) {
    yolCiz(false)
    takipMerkez(false)
  } else {
    yolCiz(true)
    M.takip = false
    clearTimeout(yol.takipT)
    yol.takipT = window.setTimeout(() => takipBasla(false), OTOMATIK_IZLEME_MS)
  }
  refresh()
  if (!o.oto) listeBasi()
  if (yeni.duz) setMsg("Yol bilgisi şu an alınamadı; istasyonlar düz hat boyunca gösteriliyor.")
  else if (o.oto) setMsg("Yoldan çıktığın için yol bulunduğun yerden yeniden hesaplandı.")
}

const COK_YAKIN_M = 3000
const yolOlayi = (o: KurSecenek) => {
  if (o.oto) return "yol ustu oto yenile"
  return o.yenile ? "yol ustu yenile" : "yol ustu"
}
/** Bulunulan yerden seçilen yere yolu kurar; otomatik yenilemede yol alınamazsa eski yol kalır. */
export async function yolKur(y: Yer, o: KurSecenek = {}) {
  if (!y || yol.kuruluyor || !Number.isFinite(y.lat)) return
  yol.kuruluyor = true
  try {
    yolMsg("Konumun alınıyor…", false, true)
    await konumTaze()
    const bas = M.me
    if (!bas) return yolMsg("Rota bulunduğun yerden başlar: konumuna izin vermelisin.", true)
    if (mesafe(bas, y) < COK_YAKIN_M) return yolMsg(`${y.ad} zaten çok yakın (3 km'den az).`, true)
    yolMsg(o.yenile ? "" : "Yol hesaplanıyor…", false, true)
    an("filtre", yolOlayi(o))
    const r = await rotaAl(bas, [y.lat, y.lon])
    if (o.oto && !r) return
    yolUygula(yolOlustur(y, bas, r, o), o)
  } finally {
    yol.kuruluyor = false
  }
}

export function yolYenile(oto = false) {
  if (!M.yol?.yer) return
  kapatHepsi()
  yol.yenT = Date.now()
  void yolKur(M.yol.yer, { yenile: true, oto })
}

const DISARI_BEKLE_MS = 60_000
const YENILEME_ARASI_MS = 120_000
/** Yoldan çıkıldı ve bir dakikadır öyle: yol bulunulan yerden yeniden hesaplanır (en çok 2 dakikada bir). */
function yolDisariKontrol() {
  const y = M.yol
  if (!y?.yer) return
  if (!y.disari) {
    y.disariT = 0
    return
  }
  const simdi = Date.now()
  if (!y.disariT) {
    y.disariT = simdi
    return
  }
  if (simdi - y.disariT > DISARI_BEKLE_MS && simdi - yol.yenT > YENILEME_ARASI_MS && !yol.kuruluyor) yolYenile(true)
}
konumDinle(() => {
  if (!M.yol) return
  yolIlerle(M.yol)
  yolDisariKontrol()
  if (M.takip && M.map) takipMerkez(false)
})

/* ---------- Menzil: yalnızca şarjın yettiği kadar ilerideki istasyonlar ---------- */
const MENZIL_KM = [25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 1000, 1200, 1500]
export const menzilAdim = (y: Yol) => MENZIL_KM.filter(k => k < yolKalan(y) - 10)
/** Seçili menzilin kaydırıcıdaki yeri; en sağ "varışa kadar". */
export function menzilIndeks(y: Yol) {
  const a = menzilAdim(y)
  const i = y.menzil ? a.findIndex(k => k >= (y.menzil ?? 0)) : -1
  if (i >= 0) return i
  y.menzil = null
  return a.length
}
const MENZIL_BEKLE_MS = 180
export function menzilSec(i: number, son: boolean) {
  const y = M.yol
  if (!y) return
  const a = menzilAdim(y)
  y.menzil = i >= a.length ? null : a[i]
  YMZ.surukle = !son
  YMZ.ts = Date.now()
  degisti()
  clearTimeout(YMZ.t)
  YMZ.t = window.setTimeout(
    () => {
      M.shown = PAGE
      refresh()
      menzilOdak()
    },
    son ? 0 : MENZIL_BEKLE_MS,
  )
  if (son) an("filtre", "yol ustu menzil")
}

/** Bulunulan noktadan menzilin son noktasına (seçilmemişse varışa) kadar olan yol parçası; isteğe bağlı oraya sığdırılır. */
function menzilOdak(sigsin = true) {
  yol.mzMark?.remove()
  yol.mzMark = null
  const y = M.yol
  if (!y || !M.map) return
  const bas = y.ilk || 0
  const sonM = y.kum[y.kum.length - 1]
  const son = y.menzil ? Math.min(bas + y.menzil * 1000, sonM) : sonM
  const u = yolNokta(y, son)
  const p: number[][] = [yolNokta(y, bas), ...y.p.filter((_, i) => y.kum[i] > bas && y.kum[i] < son), u]
  if (y.menzil)
    yol.mzMark = L.circleMarker([u[0], u[1]], {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#F59E0B",
      fillOpacity: 1,
      interactive: false,
    }).addTo(M.map)
  if (!sigsin) return
  takipBirak()
  sigdir(sinir(p), 175, { maxZoom: 14 })
}
const sinir = (p: number[][]): L.LatLngBoundsExpression => {
  const la = p.map(x => x[0])
  const lo = p.map(x => x[1])
  return [
    [Math.min(...la), Math.min(...lo)],
    [Math.max(...la), Math.max(...lo)],
  ]
}

/* ---------- Alternatif güzergâhlar: adları yalnızca kendilerinin geçtiği illerden ("Konya üzerinden") ---------- */
const IL_YAKIN_M = 15_000
function gecilenIller(a: Guzergah, iller: { ad: string; c: [number, number] }[]) {
  const nok = [...a.p.filter((_, i) => i % 3 === 0), a.p[a.p.length - 1]]
  const out: string[] = []
  for (const q of nok)
    for (const il of iller)
      if (!out.includes(il.ad) && mesafe({ lat: q[0], lon: q[1] }, { lat: il.c[0], lon: il.c[1] }) < IL_YAKIN_M)
        out.push(il.ad)
  return out
}
function yolAltAd(alt: Guzergah[]) {
  const iller = (YER.l || []).filter(y => !y.il).map(y => ({ ad: y.ad, c: y.c }))
  const gecen = alt.map(a => gecilenIller(a, iller))
  alt.forEach((a, k) => {
    const digerleri = gecen.filter((_, n) => n !== k)
    const ayri = gecen[k].filter(ad => digerleri.some(g => !g.includes(ad)))
    a.ad = ayri.length ? ayri.slice(0, 2).join(" · ") + " üzerinden" : `${k + 1}. güzergâh`
  })
}
export function yolAltSec(i: number) {
  const o = M.yol
  if (!o?.alt?.[i] || o.ai === i) return
  an("filtre", "yol ustu alternatif")
  const a = o.alt[i]
  const { ad, yer, kor, alt, menzil } = o
  const yeni: Yol = {
    ad,
    yer,
    kor,
    alt,
    menzil,
    duz: false,
    km: a.km,
    dk: a.dk,
    p: a.p,
    ai: i,
    m: new Map(),
    kum: [],
    sap: new Map(),
  }
  yolHazirla(yeni)
  Object.assign(M, { yol: yeni, sel: null, group: null, shown: PAGE })
  sapmaTumu()
  yolCiz()
  refresh()
  listeBasi()
}

function yolCiz(sigsin = true) {
  yol.katman?.remove()
  yol.katman = null
  const y = M.yol
  if (!y || !M.map) return
  const altlar = (y.alt || []).flatMap((a, i) =>
    i === y.ai
      ? []
      : [
          L.polyline(a.p, { color: "#64748B", weight: 6, opacity: 0.45 }).on("click", e => {
            L.DomEvent.stop(e)
            yolAltSec(i)
          }),
        ],
  )
  yol.katman = L.layerGroup([
    ...altlar,
    L.polyline(y.p, {
      color: "#fff",
      weight: 9,
      opacity: 0.9,
      interactive: false,
    }),
    L.polyline(y.p, {
      color: "#2563EB",
      weight: 5,
      opacity: 0.85,
      dashArray: y.duz ? "8 10" : undefined,
      interactive: false,
    }),
    L.circleMarker(y.p[y.p.length - 1], {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#211E19",
      fillOpacity: 1,
      interactive: false,
    }),
  ]).addTo(M.map)
  menzilOdak(false)
  if (sigsin) sigdir(sinir(y.p), 110)
}

export function yolKaldir(yenile = true) {
  if (!M.yol) return
  M.yol = null
  if (M.sort === "yol") M.sort = "yakin"
  yol.katman?.remove()
  yol.katman = null
  menzilOdak(false)
  takipIptal()
  if (!yenile) return
  M.shown = PAGE
  refresh()
}

/** Konum düğmesi: yol üstündeyse rotayı izler, değilse konuma gider. */
export function konumDugme() {
  if (M.yol && M.me) takipBasla(true)
  else locate(false)
}
