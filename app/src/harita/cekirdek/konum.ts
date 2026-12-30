// Kişinin konumu: ilk konum, izleme, haritadaki konum noktası ve son bilinen konum.
import { jsonOku, jsonYaz, type Alan } from "@/lib/depo"
import { mesafe, yon, type Nokta } from "@/lib/konum"
import type { HaritaIsareti, VektorHarita } from "@/lib/vektorHarita"
import { IOS } from "@/lib/kurulum"
import { izinDurumu, izinKalici } from "@/lib/konumIzni"
import { INAPP, an } from "@/lib/olay"
import { E, M, YMZ, degisti, izinIpucu, konumIletisi } from "./depo"
import { prep } from "./hesap"
import { kamera } from "./kamera"
import { odak, refresh } from "./suzme"

const SON_KONUM = "wk.sonKonum"
const SON_KONUM_ARALIK_MS = 30_000
let sonYazim = 0

type Kayit = { lat?: unknown; lon?: unknown; z?: unknown; t?: unknown } | null
function noktaOku(ad: string, alan: Alan = "local"): (Nokta & { z: number; t: number }) | null {
  const o = jsonOku(ad, alan) as Kayit
  const lat = Number(o?.lat)
  const lon = Number(o?.lon)
  if (!o || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return { lat, lon, z: Number(o.z) || 0, t: Number(o.t) || 0 }
}

/** Son bilinen konum: harita bir sonraki açılışta oradan başlar. */
export function sonKonumOku(): Nokta | null {
  const o = noktaOku(SON_KONUM)
  return o && { lat: o.lat, lon: o.lon }
}

const TAZE_MS = 30 * 60_000
/** Son konum yeniyse (30 dk) konum noktası GPS beklenmeden hemen gösterilir; uzaklıklar ve liste ondan hesaplanır. */
export function sonKonumuGoster() {
  const o = noktaOku(SON_KONUM)
  if (!o || M.me || Date.now() - o.t > TAZE_MS) return
  M.me = { lat: o.lat, lon: o.lon }
  konumIsaret()
}

/**
 * Haritanın son görünümü (merkez, yakınlık): sayfalar arasında gidip gelince harita kaldığı yerden açılır.
 * Oturum deposunda tutulur: uygulama kapatılıp yeniden açılınca görünüm yoktur, harita konuma ortalanır.
 */
const GORUNUM = "wk.haritaGorunum"
export function gorunumYaz(map: VektorHarita) {
  const c = map.getCenter()
  jsonYaz(
    GORUNUM,
    {
      lat: +c.lat.toFixed(5),
      lon: +c.lng.toFixed(5),
      z: map.getZoom(),
      t: Date.now(),
    },
    "session",
  )
}
/** Bu oturumda yeni (30 dk) görünüm varsa o; yoksa null. */
export function gorunumOku() {
  const o = noktaOku(GORUNUM, "session")
  return o && o.z && Date.now() - o.t <= TAZE_MS ? o : null
}
function sonKonumYaz(k: Nokta) {
  if (Date.now() - sonYazim < SON_KONUM_ARALIK_MS) return
  sonYazim = Date.now()
  jsonYaz(SON_KONUM, {
    lat: +k.lat.toFixed(5),
    lon: +k.lon.toFixed(5),
    t: Date.now(),
  })
}

/** Harita son konumdan açıldıysa: kişi o arada haritayı oynattı mı. */
export const acilis = { k: null as Nokta | null, oynadi: false }

const dinleyenler: (() => void)[] = []
/** Her yeni konumda çağrılır (yol üstü: yoldaki ilerleme, izleme). */
export const konumDinle = (f: () => void) => dinleyenler.push(f)

let meMark: HaritaIsareti | null = null
function konumIsaretiKur(map: VektorHarita, me: Nokta) {
  return map.isaretEkle([me.lat, me.lon], {
    interactive: false,
    zIndexOffset: 650,
    icon: {
      className: "mek",
      html: `<i class="mok"></i><i class="mnok"></i>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    },
  })
}
/** Konum noktası (rota çizgisinin ve işaretlerin üstünde); yön biliniyorsa ok. */
function konumIsaret() {
  if (!M.map || !M.me) return
  if (meMark) meMark.setLatLng([M.me.lat, M.me.lon])
  else meMark = konumIsaretiKur(M.map, M.me)
  const el = meMark.getElement()
  if (!el) return
  el.classList.toggle("yon", typeof M.meYon === "number")
  const ok = el.querySelector<HTMLElement>(".mok")
  if (ok && typeof M.meYon === "number") ok.style.transform = `rotate(${Math.round(M.meYon)}deg)`
}

/** Tarayıcı saklanan konumu yenisinden sonra da verebilir. Daha büyük geri fark cihazın saati değişti demektir. */
const ESKI_MS = 120_000
const eskiKonum = (t: number) => t < KZ.olcum && KZ.olcum - t < ESKI_MS

const YON_EN_AZ_M = 15
const gecerliKoord = (c: GeolocationCoordinates) => Number.isFinite(c.latitude) && Number.isFinite(c.longitude)
function konumYaz(pos: GeolocationPosition) {
  const c = pos.coords
  if (!gecerliKoord(c) || eskiKonum(pos.timestamp)) return
  KZ.olcum = pos.timestamp
  const once = M.me
  KZ.canli = true
  M.me = { lat: c.latitude, lon: c.longitude, dog: c.accuracy }
  sonKonumYaz(M.me)
  // Yön: cihazın verdiği (hareket hâlinde), yoksa son iki konumdan
  if (typeof c.heading === "number" && !Number.isNaN(c.heading) && (c.speed === null || c.speed > 1))
    M.meYon = c.heading
  else if (once && mesafe(once, M.me) > YON_EN_AZ_M) M.meYon = yon(once.lat, once.lon, M.me.lat, M.me.lon)
  konumIsaret()
  for (const f of dinleyenler) f()
}

/** Son yenilemedeki konum: küçük kıpırdanmalarda liste yeniden hesaplanmaz. */
/** canli: bu açılışta tarayıcıdan konum alındı (yalnızca kayıtlı son konum değil); izleme ancak o zaman başlatılır. olcum: son konumun ölçüldüğü an. */
const KZ = {
  id: null as number | null,
  son: null as Nokta | null,
  t: 0,
  canli: false,
  olcum: 0,
}
const yenilemeNoktasi = () => {
  KZ.son = M.me && { ...M.me }
  KZ.t = Date.now()
}

const MENZIL_SURUKLE_EN_COK_MS = 4000
const ERTELE_MS = 500
let ertele = 0
/** Menzil çubuğu oynatılırken yenileme bekler; istek unutulmaz, sonra yapılır (konum bir daha değişmeyebilir). */
function ertelendi() {
  clearTimeout(ertele)
  if (YMZ.surukle && Date.now() - YMZ.ts > MENZIL_SURUKLE_EN_COK_MS) YMZ.surukle = false
  if (YMZ.surukle) ertele = window.setTimeout(konumYenile, ERTELE_MS)
  return YMZ.surukle
}
export function konumYenile() {
  if (ertelendi() || !M.map) return
  // Yol üstünde liste, açık kartın arkasında da ilerler
  if (M.sel && !M.yol) {
    const s = M.byId.get(M.sel)
    if (s) {
      prep(s)
      M.hesap++
      degisti()
    }
    return
  }
  const y = E.shb?.scrollTop || 0
  refresh()
  requestAnimationFrame(() => {
    if (E.shb) E.shb.scrollTop = y
  })
}

/** Harita bölümü gizli mi (başka bölüm açık): o sırada konum izlenmez. */
let bolumGizli = false
/** 200 m'den kısa ilerlemede yenileme aralığı; yol üstünde kalan mesafe daha sık tazelenir. */
const YENILE_MS = 10_000
const YOLDA_YENILE_MS = 4000
function konumIzle() {
  if (KZ.id !== null || !navigator.geolocation || document.hidden || bolumGizli) return
  KZ.id = navigator.geolocation.watchPosition(
    pos => {
      if (document.hidden || bolumGizli) return
      konumYaz(pos)
      const uz = KZ.son && M.me ? mesafe(KZ.son, M.me) : Infinity
      if (uz < 30 || (uz < 200 && Date.now() - KZ.t < (M.yol ? YOLDA_YENILE_MS : YENILE_MS))) return
      yenilemeNoktasi()
      konumYenile()
    },
    () => undefined,
    { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
  )
}
/**
 * İzleme durdurulur (arka planda / başka bölümdeyken pil harcamasın). İzin kalıcı değilse (iPhone'da Safari ayarı
 * "Sor") durdurulmaz: yeniden başlatmak izni tekrar sordurur. Gizliyken gelen konumlar yine de işlenmez.
 */
function konumBirak() {
  if (KZ.id === null || !izinKalici()) return
  navigator.geolocation.clearWatch(KZ.id)
  KZ.id = null
}
const UZUN_ARA_MS = 5 * 60_000
let gizlendi = 0
/**
 * Sayfa arka plandayken konum izlenmez. Uygulamaya uzun aradan (5 dk) sonra dönülünce, açık istasyon ya da
 * yol yoksa harita yeniden konuma ortalanır; kısa geçişte kişi haritayı bıraktığı yerde bulur.
 */
export function gorunurlukDegisti() {
  if (bolumGizli) return
  if (document.hidden) {
    gizlendi = Date.now()
    konumBirak()
    return
  }
  // Konum yeniden istenirse izin sorulacaksa (kalıcı değilse) istenmez: süren izleme zaten konumu getirir
  if (gizlendi && Date.now() - gizlendi >= UZUN_ARA_MS && !M.sel && !M.yol && izinKalici()) locate()
  else if (KZ.canli) konumIzle()
}

/** Harita bölümü gizlendi ya da yeniden göründü (uygulama içinde başka bölüme geçiş). */
export function bolumGorunur(gorunur: boolean) {
  bolumGizli = !gorunur
  if (bolumGizli) konumBirak()
  else if (KZ.canli) konumIzle()
}

const ACILIS_ESIK_M = 300
/** Harita son konumdan açıldıysa ve kişi o arada kaydırmadıysa: yeni konum yakınsa yerinde kalır, uzaksa oraya geçer. */
const konumaGec = (first: boolean, bas: Nokta | null, me: Nokta) =>
  !first || !bas || (!acilis.oynadi && mesafe(bas, me) > ACILIS_ESIK_M)
function ilkKonum(first: boolean) {
  const bas = acilis.k
  acilis.k = null
  if (M.me && konumaGec(first, bas, M.me)) M.map?.setView([M.me.lat, M.me.lon], 13, { animate: false })
  if (!first) return
  an("konum", "izin verildi")
  if (!M.yuklendi) return
  refresh()
  if (M.f.kamp || M.f.q) odak(false)
}
function konumHatasi(err?: GeolocationPositionError) {
  if (INAPP) return "uygulama içi (yok)"
  return err?.code === 1 ? "izin verilmedi" : "alınamadı"
}
function konumYok(first: boolean, err?: GeolocationPositionError) {
  M.konumBekle = false
  if (first) an("konum", konumHatasi(err))
  konumIletisi(INAPP ? 12_000 : 5000)
  if (!first || !M.yuklendi) return
  refresh()
  odak(false)
}

/** Konumu alır ve haritayı oraya getirir; ilk açılışta izin ve sonuç kaydedilir. */
export function locate(first = false) {
  if (!navigator.geolocation) return konumYok(first)
  M.konumBekle = true
  degisti()
  navigator.geolocation.getCurrentPosition(
    pos => {
      M.konumBekle = false
      konumYaz(pos)
      yenilemeNoktasi()
      konumIzle()
      kamera.oto = true
      ilkKonum(first)
      if (first) void kaliciIzinIpucu()
      kamera.oto = false
      degisti()
    },
    err => konumYok(first, err),
    { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
  )
}

/** iPhone'da izin verildi ama kalıcı değilse (Safari ayarı "Sor"): bir kez, kalıcı izin vermenin yolu gösterilir. */
async function kaliciIzinIpucu() {
  if (!IOS || (await izinDurumu()) === "granted") return
  izinIpucu()
}

const ACIK_KONUM_MS = 10 * 60_000
/**
 * Açılışta konum: izin kalıcı değilse ve son konum çok yeniyse (10 dk) istenmez, son konum kullanılır — iPhone'da her
 * açılışta izin sorulmasın. Konum düğmesine basınca ya da daha sonra açılınca yine istenir.
 */
export async function acilistaKonum() {
  const o = noktaOku(SON_KONUM)
  const yeni = !!o && Date.now() - o.t < ACIK_KONUM_MS
  if ((await izinDurumu()) === "prompt" && yeni && M.me) return
  locate(true)
}

const KONUM_BEKLE_MS = 7000
/** Yol hesaplanmadan önce taze konum (en çok 15 sn eski); alınamazsa false döner, eldeki konumla devam edilir. */
export const konumTaze = (enCok = KONUM_BEKLE_MS) =>
  new Promise<boolean>(res => {
    if (!navigator.geolocation) return res(false)
    navigator.geolocation.getCurrentPosition(
      pos => {
        konumYaz(pos)
        yenilemeNoktasi()
        konumIzle()
        res(true)
      },
      () => res(false),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: enCok },
    )
  })

const ELDEKI_MS = 5 * 60_000
/** Bu açılışta alınmış, son 5 dakikanın ve en çok 200 m hatalı konumu: yolun önizlemesi GPS beklenmeden onunla kurulabilir. */
export const konumElde = () => KZ.canli && (M.me?.dog ?? Infinity) <= ELDEKI_HATA_M && Date.now() - KZ.olcum < ELDEKI_MS
const ELDEKI_HATA_M = 200

const CABUK_MS = 3000
/** Çevre aramasında kısa beklenir; bu açılışta hiç konum alınmadıysa eldeki eski olabilir, uzun beklenir. */
export const konumCabuk = () => konumTaze(KZ.canli ? CABUK_MS : KONUM_BEKLE_MS)
