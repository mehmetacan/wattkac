// Yol üstü: aranan yere giden karayolu (/api/rota) boyunca, sapması en fazla seçilen sınır kadar olan istasyonlar.
// Liste yol sırasıyla; yoldan 3 km'den fazla bir dakika çıkılırsa yol bulunulan yerden yeniden hesaplanır.
import { fazIzle } from "@/lib/asistanAc"
import { oku, yaz } from "@/lib/depo"
import { izdusum, mesafe } from "@/lib/konum"
import { KatmanGrubu, type EnBoy, type VektorHarita } from "@/lib/vektorHarita"
import { balonYerleri } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon, yakinGuzergah } from "@/lib/guzergahBalon"
import { an } from "@/lib/olay"
import { E, M, PAGE, degisti, genis, kapatHepsi, listeBasi, setMsg, sheetDurum } from "./depo"
import { sigdir, takipBirak, takipMerkez } from "./kamera"
import { konumDinle, konumElde, konumTaze, konumYenile, locate } from "./konum"
import { refresh } from "./suzme"
import type { Guzergah, Yer, Yol } from "./tipler"
import { YER, yerKapat, yerYukle, yolSonYaz } from "./yer"
import { sapmaBirak, sapmaTumu } from "./sapma"
import { YOL_KOR, menzilAktar, menzilKalan, menzilKoy, yolHazirla, yolIlerle, yolOnayla } from "./yolHesap"
import { menzilOdak, sinir } from "./yolMenzil"

const SAPMA_ANAHTAR = "wk.sapma"
/** Kayıtlı sapma sınırı; artık seçenek olmayan 100 m, 250 m sayılır. */
function kayitliSapma() {
  const m = Number(oku(SAPMA_ANAHTAR) || 0)
  if (YOL_KOR.includes(m)) return m
  return m === 100 ? 250 : 500
}
M.yolKor = kayitliSapma()

export const korAd = (m: number) => (m < 1000 ? `${m} m` : `${String(m / 1000).replace(".", ",")} km`)
const yol = {
  katman: null as KatmanGrubu | null,
  takipT: 0,
  /** Yol eldeki konumla kurulurken beklenen taze konum. */
  taze: null as Promise<boolean> | null,
  yenT: 0,
  onayT: 0,
  /** Son istek: gecikmiş yanıt yeni durumu ezmez. ne: hesaplanan yol (boşsa istek yok). */
  sira: 0,
  ne: "",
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

/** bas: bulunulan yer yerine başlangıç; kor: bu yolun sapma sınırı, m; takip: önizlemeden canlı takibe geçiş. */
type KurSecenek = {
  yenile?: boolean
  oto?: boolean
  takip?: boolean
  menzil?: number | null
  bas?: Yer
  kor?: number
}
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
  if (alt) yolAltAd(alt)
  const yeni = yolHazirla({
    ad: y.ad,
    yer,
    bas: o.bas,
    ...guzergah(r, bas, yer),
    kor: o.kor ?? M.yolKor,
    alt,
    ai: alt ? 0 : undefined,
  })
  if (o.yenile && M.yol) menzilAktar(M.yol, yeni)
  else menzilKoy(yeni, o.menzil ?? null)
  return yeni
}

const OTOMATIK_IZLEME_MS = 3500
/** Yeni yolda harita: takip sürüyorsa kişide kalır, değilse yola sığar ve izleme biraz sonra başlar. */
function yolGoster(yeni: Yol, o: KurSecenek) {
  clearTimeout(yol.takipT)
  M.takip = !!o.takip || (!!o.yenile && M.takip)
  yolCiz(!M.takip)
  if (M.takip) takipMerkez(!!o.takip)
  // Alternatif güzergâh varsa harita hepsini göstermeye devam eder (seçim yapılabilsin); izleme konum düğmesiyle başlar
  else if (!yeni.alt && !yeni.bas) yol.takipT = window.setTimeout(() => takipBasla(false), OTOMATIK_IZLEME_MS)
}
function yolIletisi(yeni: Yol, o: KurSecenek) {
  if (yeni.duz) return "Yol bilgisi şu an alınamadı; istasyonlar düz hat boyunca gösteriliyor."
  return o.oto ? "Yol, bulunduğun yerden yeniden hesaplandı." : ""
}
function yolUygula(yeni: Yol, o: KurSecenek) {
  yerKapat()
  Object.assign(M, {
    yol: yeni,
    // Yenilemede kişinin seçtiği sıralama kalır
    sort: o.yenile ? M.sort : "yol",
    sel: null,
    group: null,
    shown: PAGE,
  })
  yolSonYaz(yeni.yer)
  sapmaTumu()
  kapatHepsi()
  // Telefonda yalnızca başlık ve menzil çubuğu görünür; yukarı çekince önce süzgeçler, "… istasyonu listele" ile liste açılır (yenilemede konum korunur)
  if (!o.yenile && !genis()) sheetDurum("peek")
  yolGoster(yeni, o)
  refresh()
  if (!o.oto) listeBasi()
  setMsg(yolIletisi(yeni, o))
}

const COK_YAKIN_M = 3000
const yolOlayi = (o: KurSecenek) => {
  if (o.oto) return "yol ustu oto yenile"
  return o.yenile ? "yol ustu yenile" : "yol ustu"
}
const ELDEKI_BEKLE_MS = 1000
async function baslangicYeri(o: KurSecenek) {
  if (o.bas) return o.bas
  yolMsg("Konumun alınıyor…", false, !o.takip)
  const taze = konumTaze()
  // Eldeki konum yeterince yeniyse GPS en çok 1 sn beklenir; taze konum sonra gelir ve uzaksa yol yenilenir
  if (!o.takip && konumElde()) {
    await Promise.race([taze, new Promise(ok => setTimeout(ok, ELDEKI_BEKLE_MS))])
    yol.taze = taze
    return M.me
  }
  const canli = await taze
  return canli || !o.takip ? M.me : null
}
/** Yol eldeki konumla kurulduktan sonra gelen taze konum yoldan uzaksa yol oradan yeniden hesaplanır. */
function tazeyeBak() {
  const y = M.yol
  const taze = yol.taze
  yol.taze = null
  void taze?.then(() => {
    if (y && M.yol === y && !y.bas && M.me && izdusum(y.p, y.kum, M.me)[1] > YOLDA_M) yolYenile(true)
  })
}

/** Önizlemede bulunulan yer yola bu kadar yakınsa yol yeniden istenmez, aynı güzergâh takip edilir. */
const YOLDA_M = 500
/** Önizleme canlı takibe döner; süzgeçler, sapmalar, seçilen güzergâh ve kalan menzil kalır. Yoldan uzaksa false. */
function onizlemedenSur() {
  const y = M.yol
  if (!y?.bas || !M.me || izdusum(y.p, y.kum, M.me)[1] > YOLDA_M) return false
  const km = menzilKalan(y)
  y.bas = undefined
  yolIlerle(y)
  menzilKoy(y, km)
  setMsg("")
  takipBasla(false)
  konumYenile()
  return true
}

async function kurVeUygula(y: Yer, o: KurSecenek, gecerli: () => boolean) {
  const bas = await baslangicYeri(o)
  if (!gecerli()) return
  if (!bas) return yolMsg("Rota bulunduğun yerden başlar: konumuna izin vermelisin.", true)
  if (o.takip && onizlemedenSur()) return
  if (mesafe(bas, y) < COK_YAKIN_M) return yolMsg(`${y.ad} zaten çok yakın (3 km'den az).`, true)
  yolMsg(o.yenile ? "" : "Yol hesaplanıyor…", false, true)
  an("filtre", yolOlayi(o))
  const r = await rotaAl(bas, [y.lat, y.lon])
  if (gecerli()) yanitUygula(y, bas, r, o)
}
/** Yenilemede yol alınamazsa eski yol kalır. */
function yanitUygula(y: Yer, bas: Nokta, r: RotaYaniti | null, o: KurSecenek) {
  if (r || !o.yenile) yolUygula(yolOlustur(y, bas, r, o), o)
  else if (!o.oto) setMsg("Yol bilgisi şu an alınamadı; eski yol duruyor.")
}
/**
 * Bulunulan (ya da söylenen) yerden seçilen yere yolu kurar; yenilemede yol alınamazsa eski yol kalır. Süren aynı istek
 * yinelenmez; başka yere yol istenirse, yol kapatılırsa ya da değişirse eski yanıt yok sayılır.
 */
export async function yolKur(y: Yer, o: KurSecenek = {}) {
  if (!y || !Number.isFinite(y.lat)) return
  const ne = [y.lat, y.lon, o.bas?.lat, o.bas?.lon].join()
  if (yol.ne === ne) return
  yol.ne = ne
  const sira = ++yol.sira
  const eski = M.yol
  try {
    const is = kurVeUygula(y, o, () => sira === yol.sira && (!o.yenile || M.yol === eski))
    if (!o.oto) fazIzle(is, () => sira === yol.sira && M.yol !== eski)
    await is
  } finally {
    if (sira === yol.sira) {
      yol.ne = ""
      tazeyeBak()
    }
  }
}
/** Hesaplanan yoldan vazgeçilir: geç gelen yanıt yok sayılır, açık olan yol kalır. */
export function yolVazgec() {
  if (!yol.ne) return
  yol.sira++
  yol.ne = ""
  yolMsg("")
}
export function yolYenile(oto = false) {
  const y = M.yol
  if (!y?.yer) return
  kapatHepsi()
  yol.yenT = Date.now()
  void yolKur(y.yer, { yenile: true, oto, takip: !!y.bas, kor: y.kor })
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
  if (simdi - y.disariT > DISARI_BEKLE_MS && simdi - yol.yenT > YENILEME_ARASI_MS && !yol.ne) yolYenile(true)
}
const SICRAMA_BEKLE_MS = 2000
konumDinle(() => {
  const y = M.yol
  if (!y) return
  if (yolIlerle(y) && !yol.onayT)
    yol.onayT = window.setTimeout(() => {
      yol.onayT = 0
      yolOnayla(y)
      konumYenile()
    }, SICRAMA_BEKLE_MS)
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
export function yolAltSec(i: number) {
  const o = M.yol
  if (!o?.alt?.[i] || o.ai === i) return
  an("filtre", "yol ustu alternatif")
  clearTimeout(yol.takipT)
  const a = o.alt[i]
  const { ad, yer, bas, kor, alt } = o
  const yeni = yolHazirla({ ad, yer, bas, kor, alt, duz: false, km: a.km, dk: a.dk, p: a.p, ai: i })
  menzilAktar(o, yeni)
  Object.assign(M, { yol: yeni, sel: null, group: null, shown: PAGE })
  sapmaTumu()
  yolCiz(false)
  refresh()
  listeBasi()
}

/** Haritaya dokunuş: seçili olmayan bir güzergâhın üstünde ya da yakınındaysa o güzergâh seçilir. */
export function yolTik(yer: EnBoy) {
  const i = M.yol && M.map ? yakinGuzergah(M.map, M.yol.alt, M.yol.ai, yer) : -1
  if (i >= 0) yolAltSec(i)
  return i >= 0
}

/** Seçili olmayan güzergâhlar: beyaz kenarlı gri çizgi (dokunuş: yolTik). */
const altCizgiler = (map: VektorHarita, y: Yol) =>
  (y.alt || []).flatMap((a, i) => (i === y.ai ? [] : [map.cizgiEkle(a.p, GUZ_KENAR), map.cizgiEkle(a.p, GUZ_ALT)]))

/** Seçili olmayan güzergâhların süresini ve uzunluğunu yazan balon; dokununca o güzergâh seçilir. */
function balonlar(map: VektorHarita, y: Yol) {
  const alt = y.alt || []
  const yerler = balonYerleri(alt)
  return alt.flatMap((a, i) =>
    i === y.ai
      ? []
      : [
          map.isaretEkle(yerler[i], {
            icon: balonIkon(a),
            title: balonAdi(a),
            zIndexOffset: 2500,
            onClick: () => yolAltSec(i),
          }),
        ],
  )
}

function yolCiz(sigsin = true) {
  yol.katman?.remove()
  yol.katman = null
  const y = M.yol
  const map = M.map
  if (!y || !map) return
  const g = (yol.katman = new KatmanGrubu())
  for (const o of altCizgiler(map, y)) g.add(o)
  g.add(map.cizgiEkle(y.p, { color: "#fff", weight: 9, opacity: 0.9 }))
  g.add(map.cizgiEkle(y.p, { color: "#2563EB", weight: 5, opacity: 0.85, dashArray: y.duz ? "8 10" : undefined }))
  g.add(
    map.daireEkle(y.p[y.p.length - 1], {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#211E19",
      fillOpacity: 1,
      interactive: false,
    }),
  )
  for (const o of balonlar(map, y)) g.add(o)
  menzilOdak(false)
  // Alternatif güzergâhlar da görünsün diye hepsine birden sığdırılır
  if (sigsin) yolaSigdir(y)
}
const yolaSigdir = (y: Yol) => sigdir(sinir([...y.p, ...(y.alt || []).flatMap(a => a.p)]), 110)
/** "Tüm rotayı göster": izleme biter, harita bütün yola sığar; konum düğmesi izlemeyi yeniden başlatır. */
export function yolTumu() {
  takipIptal()
  if (M.yol) yolaSigdir(M.yol)
}

export function yolKaldir(yenile = true) {
  yol.sira++
  yol.ne = ""
  if (!M.yol) return
  M.yol = null
  sapmaBirak()
  if (M.sort === "yol") M.sort = "yakin"
  yol.katman?.remove()
  yol.katman = null
  menzilOdak(false)
  takipIptal()
  if (!yenile) return
  M.shown = PAGE
  refresh()
}

/** Konum düğmesi: yol üstündeyse rotayı izler; değilse ve önizlemede yalnızca konuma gider. */
export function konumDugme() {
  if (M.yol && !M.yol.bas && M.me) takipBasla(true)
  else locate(false)
}
