// Yol üstü: aranan yere giden karayolu (/api/rota) boyunca, sapması en fazla seçilen sınır kadar olan istasyonlar.
// Liste yol sırasıyla; yoldan 3 km'den fazla bir dakika çıkılırsa yol bulunulan yerden yeniden hesaplanır.
import L from "leaflet"
import { oku, yaz } from "@/lib/depo"
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { balonYerleri } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon, yakinGuzergah } from "@/lib/guzergahBalon"
import { an } from "@/lib/olay"
import { E, M, PAGE, degisti, genis, kapatHepsi, listeBasi, setMsg, sheetDurum } from "./depo"
import { sigdir, takipBirak, takipMerkez } from "./kamera"
import { konumDinle, konumTaze, locate } from "./konum"
import { refresh } from "./suzme"
import type { Guzergah, Yer, Yol } from "./tipler"
import { YER, yerKapat, yerYukle, yolSonYaz } from "./yer"
import { sapmaTumu } from "./sapma"
import { YOL_KOR, menzilAktar, menzilKoy, yolHazirla, yolIlerle } from "./yolHesap"
import { menzilOdak, sinir } from "./yolMenzil"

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
const yol = {
  katman: null as L.LayerGroup | null,
  takipT: 0,
  yenT: 0,
  kuruluyor: false,
}

/** Rotayı izle: harita konumu takip eder. */
function takipBasla(el: boolean) {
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
  yolSapma(m)
  kapatHepsi()
}
/** Yalnızca açık yolun sapma sınırı; tercih olarak kaydedilmez. */
export function yolSapma(m: number) {
  if (!M.yol) return
  M.yol.kor = m
  M.shown = PAGE
  sapmaTumu()
  refresh()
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

/** bas: bulunulan yer yerine başlangıç; kor: bu yolun sapma sınırı, m. */
type KurSecenek = { yenile?: boolean; oto?: boolean; menzil?: number | null; bas?: Yer; kor?: number }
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
  const yer: Yer = {
    ad: y.ad,
    alt: y.alt || y.il || "",
    tur: y.tur || "",
    lat: y.lat,
    lon: y.lon,
  }
  const alt = altGuzergahlar(r)
  const yeni: Yol = {
    ad: y.ad,
    yer,
    bas: o.bas,
    ...guzergah(r, bas, yer),
    kor: o.kor ?? M.yolKor,
    menzilSon: null,
    alt,
    ai: alt ? 0 : undefined,
    m: new Map(),
    kum: [],
    sap: new Map(),
  }
  if (alt) yolAltAd(alt)
  yolHazirla(yeni)
  if (o.yenile && M.yol) menzilAktar(M.yol, yeni)
  else menzilKoy(yeni, o.menzil ?? null)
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
  // Telefonda yalnızca başlık ve menzil çubuğu görünür; yukarı çekince önce süzgeçler, "Listele" ile liste açılır (yenilemede konum korunur)
  if (!o.yenile && !genis()) sheetDurum("peek")
  if (o.yenile && M.takip) {
    yolCiz(false)
    takipMerkez(false)
  } else {
    yolCiz(true)
    M.takip = false
    clearTimeout(yol.takipT)
    // Alternatif güzergâh varsa harita hepsini göstermeye devam eder (seçim yapılabilsin); izleme konum düğmesiyle başlar
    if (!yeni.alt && !yeni.bas) yol.takipT = window.setTimeout(() => takipBasla(false), OTOMATIK_IZLEME_MS)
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
async function baslangicYeri(o: KurSecenek) {
  if (o.bas) return o.bas
  yolMsg("Konumun alınıyor…", false, true)
  await konumTaze()
  return M.me
}
/** Bulunulan (ya da söylenen) yerden seçilen yere yolu kurar; otomatik yenilemede yol alınamazsa eski yol kalır. */
export async function yolKur(y: Yer, o: KurSecenek = {}) {
  if (!y || yol.kuruluyor || !Number.isFinite(y.lat)) return
  yol.kuruluyor = true
  try {
    const bas = await baslangicYeri(o)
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
  void yolKur(M.yol.yer, { yenile: true, oto, kor: M.yol.kor })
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
function yolAltSec(i: number) {
  const o = M.yol
  if (!o?.alt?.[i] || o.ai === i) return
  an("filtre", "yol ustu alternatif")
  clearTimeout(yol.takipT)
  const a = o.alt[i]
  const { ad, yer, bas, kor, alt } = o
  const yeni: Yol = {
    ad,
    yer,
    bas,
    kor,
    alt,
    menzilSon: null,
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
  menzilAktar(o, yeni)
  Object.assign(M, { yol: yeni, sel: null, group: null, shown: PAGE })
  sapmaTumu()
  yolCiz(false)
  refresh()
  listeBasi()
}

/** Haritaya dokunuş: seçili olmayan bir güzergâhın üstünde ya da yakınındaysa o güzergâh seçilir. */
export function yolTik(yer: L.LatLng) {
  const i = M.yol && M.map ? yakinGuzergah(M.map, M.yol.alt, M.yol.ai, yer) : -1
  if (i >= 0) yolAltSec(i)
  return i >= 0
}

/** Seçili olmayan güzergâhlar: beyaz kenarlı gri çizgi (dokunuş: yolTik). */
const altCizgiler = (y: Yol) =>
  (y.alt || []).flatMap((a, i) => (i === y.ai ? [] : [L.polyline(a.p, GUZ_KENAR), L.polyline(a.p, GUZ_ALT)]))

/** Seçili olmayan güzergâhların süresini ve uzunluğunu yazan balon; dokununca o güzergâh seçilir. */
function balonlar(y: Yol) {
  const alt = y.alt || []
  const yerler = balonYerleri(alt)
  return alt.flatMap((a, i) =>
    i === y.ai
      ? []
      : [
          L.marker(yerler[i], { icon: balonIkon(a), title: balonAdi(a), zIndexOffset: 2500 }).on("click", e => {
            L.DomEvent.stop(e)
            yolAltSec(i)
          }),
        ],
  )
}

function yolCiz(sigsin = true) {
  yol.katman?.remove()
  yol.katman = null
  const y = M.yol
  if (!y || !M.map) return
  yol.katman = L.layerGroup([
    ...altCizgiler(y),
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
    ...balonlar(y),
  ]).addTo(M.map)
  menzilOdak(false)
  // Alternatif güzergâhlar da görünsün diye hepsine birden sığdırılır
  if (sigsin) sigdir(sinir([...y.p, ...(y.alt || []).flatMap(a => a.p)]), 110)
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
