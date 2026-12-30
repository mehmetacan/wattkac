// Komutların çalıştırılması. Yalnızca buradaki işlevler çağrılabilir; hepsi sitenin var olan işlevlerini kullanır.
// Yanıttaki her sayı haritadaki durumdan okunur: metin ile ekran birbirini tutar.
import { adet, tarih, uzaklik } from "@/lib/bicim"
import { haritalarAc, tarifUrl } from "@/lib/haritalar"
import { mesafe } from "@/lib/konum"
import { net } from "@/motor/plan/enerji"
import { KOSULSUZ, type RotaIstegi } from "@/lib/rotaIstegi"
import { durum } from "@/motor/durum"
import { campRate, gunOk, type Kamp } from "@/motor/kampanya"
import { ayarOku } from "@/rota/ayar"
import { M, bosFiltre, motor, sheetDurum } from "../cekirdek/depo"
import { mTemizle } from "../cekirdek/eylem"
import { akimUyar, benimAdlar, gosterilenFiyat, prep, referans } from "../cekirdek/hesap"
import { kampId } from "../cekirdek/kampanya"
import { konumCabuk, konumTaze, locate } from "../cekirdek/konum"
import { haritaTik, selectStation } from "../cekirdek/secim"
import { bastan, odak, sirali } from "../cekirdek/suzme"
import type { HIst, Yer } from "../cekirdek/tipler"
import { rotaLink, yerAc, yerCoz, yerKapat } from "../cekirdek/yer"
import { yolKaldir, yolSapma } from "../cekirdek/yol"
import { istUzaklik, menzilKoy } from "../cekirdek/yolHesap"
import { menzilOdak } from "../cekirdek/yolMenzil"
import { ad, baskaBul, baskaYazi, kapaliMi, tamAd } from "./baska"
import type { Komut, YoldakiSatir } from "./istek"
import { durumBekle, kartVar, markalar, musaitSuz, siraSec, suz } from "./komutSuz"
import { maliyetYaz } from "./maliyet"
import { menzilBul } from "./menzil"
import { yolaCik } from "./yolculuk"
import { acikSecim, firsatBul, firsatYazi, fiyatli, gevset, neden, sinirBirak, yollu } from "./uygun"
import { sapmaBitti, uyar, type Devir } from "./yolUstu"
import { aracAl, bulunamadi, taslakKur, type Taslak } from "./taslak"

/** Yanıt: yazı, gösterilecek istasyonlar ve varsa rota planının bağlantısı. kapat: sonuç haritada, pencere kapanır; kal: uyarı okunsun diye açık kalır. */
export type Sonuc = {
  yazi: string
  l?: HIst[]
  rota?: { yol: string; istek: RotaIstegi }
  kapat?: boolean
  /** Plan ekranında yapılamayan cümle: haritada çalıştırma düğmesi. */
  metin?: string
  devir?: Devir
  kal?: boolean
  /** Açık planın yolundaki istasyonlar. */
  yolda?: YoldakiSatir[]
  /** Profilde ağ seçilmemiş: seçim sayfasına bağlantı. */
  profil?: boolean
}
export const PROFIL_BOS: Sonuc = { yazi: "Profilinde seçili şarj ağı yok.", profil: true }
const KAPAT: Sonuc = { yazi: "", kapat: true }
type Cevap = Sonuc | Taslak | string

const KART = 3
const KONUM_YOK = { yazi: "Bunun için konum izni gerekiyor. Telefonun ayarlarından izin ver ya da bir yer adı söyle." }
const ONCE_ARA = { yazi: "Önce istasyonları listele, ör. “yakınımdaki DC istasyonlar”." }
const gorunum = () => M.map && { c: M.map.getCenter(), z: M.map.getZoom() }
/** Oturumun bağlamı: geri alınacak süzgeçler, son yanıttaki istasyonlar ve rotaya eklenen duraklar. */
const bag = {
  k: null as ReturnType<typeof gorunum>,
  /** Yolculuk için son söylenen şarj, %. */
  sarj: null as number | null,
  f: bosFiltre(),
  sort: M.sort,
  l: [] as HIst[],
  duraklar: [] as string[],
  yer: null as Yer | null,
  /** Seçilen istasyonun yanında söylenecek. */
  not: "",
}

/** Yol üstünde liste bütün yolu kapsar ve sırası yol sırasıdır (ya da seçilen sıralama). */
const kaynak = () => M.view

function goster(yazi: string, l = kaynak()): Sonuc {
  bag.l = l.slice(0, KART).map(prep)
  return { yazi, l: bag.l }
}

function ozet(on = "") {
  const n = kaynak().length
  if (!n) return goster(on + (M.oneri?.metin ?? `Bu koşullara uyan istasyon yok.${acikSecim()}`))
  return goster(`${on}${M.yol ? "Yol üstünde" : "Haritada"} ${adet(n)} istasyon var.`)
}

/** Haritadaki alanda uyan yoksa harita en yakın uyan istasyonlara gider ve bu yazılır. */
function uzaktaysa() {
  if (M.yol || M.view.length || !M.filtered.length) return ""
  odak(true, true)
  return "Haritadaki alanda yoktu, en yakındakilere gidildi. "
}

/** Uzaklıklar harita ortasından mı ölçülüyor. */
const konumsuz = () => !M.yol && !M.yer && !M.me

/** Şehir ölçeği: yaklaşık 25 km genişliğinde alan. */
const SEHIR = 11
/** En ucuzu ararken harita yalnızca birkaç sokağı gösteriyorsa çevre de görünecek kadar uzaklaşılır. */
function genislet() {
  const me = M.me
  if (M.yol || !me || !M.map || M.map.getZoom() <= SEHIR || !M.map.getBounds().contains([me.lat, me.lon])) return
  M.map.setView([me.lat, me.lon], SEHIR, { animate: false })
  bastan()
}

async function hazirlan(k: Komut) {
  // Yolda "50 km içinde" kuş uçuşu değil, menzil çubuğundaki yol sınırıdır; ilerledikçe azalır
  const km = k.yakinKm ?? k.menzilKm
  if (M.yol && km) {
    menzilKoy(M.yol, km)
    menzilOdak(false)
    k.yakinKm = null
  }
  if (k.sapmaKm) {
    yolSapma(Math.round(k.sapmaKm * 1000))
    await sapmaBitti(M.yol)
  }
  // Tek istasyon seçilirken harita ortası değil, kişinin yeri gerekir
  if (k.tek && konumsuz()) await konumTaze()
}

/** Süzgeç, sıralama ve müsaitlik uygulanır; sonuç özetlenir. */
async function suzgecle(k: Komut, yeni: boolean, odakla = false) {
  await hazirlan(k)
  M.sort = siraSec(k) ?? (yeni ? "yakin" : M.sort)
  suz(k, yeni)
  bag.not = [bag.not, gevset(k)].filter(Boolean).join(" ")
  if (odakla) odak(true, true)
  if (fiyatli()) genislet()
  const not = uzaktaysa()
  if (!k.musait || (await musaitSuz())) return ozet(not)
  return ozet("Şu an müsait olduğu bilinen istasyon yok; durumu bilinmeyenler de listede. ")
}

/** Karayolu, kuş uçuşundan bu kadar uzun sayılır (yol hesabı beklenmeden). */
const YOL_KAT = 1.3

async function yakin(k: Komut) {
  await konumCabuk()
  if (!M.me) return KONUM_YOK
  if (k.yeter) {
    const m = menzilBul(k, await aracAl(), ayarOku())
    if (!m.km) return m.not
    k.yakinKm = m.km / YOL_KAT
    bag.not = `Şarjın yaklaşık ${m.km} km götürür; yalnızca varabileceklerine bakıldı.`
  }
  yolKaldir(false)
  yerKapat()
  return suzgecle(k, true, true)
}

async function yerde(k: Komut) {
  const [y] = await yerCoz(k.yer ?? "")
  if (!y) return bulunamadi(k.yer ?? "")
  yolKaldir(false)
  yerAc(y, false)
  return k.banka.length ? kampanya(k) : suzgecle(k, true)
}

const bankanin = (k: Komut, c: Kamp) => k.banka.includes(c.kid) || k.banka.includes(c.kart ?? "")

async function kampanya(k: Komut) {
  if (!k.banka.length) return suzgecle(k, false)
  // Bankanın kendi kampanyaları ve kartıyla geçerli uygulama kampanyaları (Shell Recharge + Garanti); en kazançlısı önce
  const l = motor.K.kampanyalar
    .filter(c => bankanin(k, c) && !c.kontrol && gunOk(c))
    .toSorted((x, y) => (campRate(y) ?? 0) - (campRate(x) ?? 0))
  const c = l[0]
  if (!c) return { yazi: "Bu bankanın doğrulanmış, güncel bir şarj kampanyası yok." }
  M.f = { ...M.f, kamp: kampId(c) }
  const s = await suzgecle(k, false)
  const bilgi = [c.det, c.join && `Katılım: ${c.join}`, c.bit && `Son gün ${tarih(c.bit)}`].filter(Boolean).join(" · ")
  const cok = l.length > 1 ? ` (${l.length} kampanyadan ilki)` : ""
  return { ...s, yazi: `${c.kurum}, ${c.big}${cok}. ${bilgi}. ${s.yazi}` }
}

/** Söz edilen istasyon: "ikinciyi" → listedeki 2., söylenmediyse açık olan ya da ilki. */
const hedef = (k: Komut) => (k.siraNo ? kaynak()[k.siraNo - 1] : (M.byId.get(M.sel ?? "") ?? bag.l[0]))

/** İstasyon bulunamadığında: olmayan sıra söylendiyse listede kaç istasyon olduğu yazılır. */
const hedefYok = (k: Komut) =>
  k.siraNo && kaynak().length
    ? { yazi: `Listede ${adet(kaynak().length)} istasyon var; bu sırada istasyon yok.` }
    : ONCE_ARA

async function sarjMiktari(k: Komut) {
  if (k.kwh) return k.kwh
  const a = await aracAl()
  return a && k.sarj !== null ? Math.max(0, (net(a) * ((k.hedefSarj ?? 80) - k.sarj)) / 100) : 0
}

/** Söylenen ağa ve akım türüne uyuyor mu. */
function tutaraUyan(k: Komut) {
  const ag = markalar(k.ag)
  const akim = new Set(k.akim)
  return (x: HIst) => (!k.ag.length || ag.has(x.brand)) && (!akim.size || akimUyar(akim, x))
}

/** Tutarı sorulan istasyon: açık olan ya da listedeki; ağ, akım ya da yer söylendiyse ona uyan en yakın istasyon. */
async function tutarIstasyonu(k: Komut) {
  const s = hedef(k)
  if (!k.ag.length && !k.akim && !k.yer) return s ?? kaynak()[0]
  const uyan = tutaraUyan(k)
  if (s && !k.yer && uyan(s)) return s
  const o = (k.yer && (await yerCoz(k.yer))[0]) || referans()
  return M.all.filter(x => !x.pasif && uyan(x)).toSorted((x, y) => mesafe(o, x) - mesafe(o, y))[0]
}

/** Fiyat, söylenen akım türüne göre hesaplanır. */
function akimlaHesapla(s: HIst, k: Komut) {
  const { f } = M
  if (k.akim) M.f = { ...f, akim: new Set(k.akim) }
  prep(s)
  M.f = f
}

async function maliyet(k: Komut) {
  const s = await tutarIstasyonu(k)
  if (!s) return ONCE_ARA
  const kwh = await sarjMiktari(k)
  if (!kwh) return "Aracın kayıtlı değil: kaç kWh şarj edeceğini söyle, ör. “40 kWh kaç TL”."
  akimlaHesapla(s, k)
  const p = s.price
  if (!p) return { yazi: `${ad(s)} fiyatını bilmiyorum, tutarı hesaplayamam.` }
  const c = k.banka.length ? s.camp.find(x => bankanin(k, x)) : s.deal?.c
  const l = maliyetYaz((s.final ?? p.v) * kwh, p.v * kwh, c ?? null)
  return { yazi: [`${ad(s)}, ${(Math.round(kwh * 10) / 10).toLocaleString("tr-TR")} kWh:`, ...l].join(" "), l: [s] }
}

async function menzil(k: Komut) {
  const m = menzilBul(k, await aracAl(), ayarOku())
  return m.km
    ? { yazi: `Yaklaşık ${m.km} km. ${m.not} Yol, hava ve hıza göre değişir; garanti değildir.` }
    : { yazi: m.not }
}

const ACIL_ADAY = 20
/** Şarj bitmek üzere: en yakın, çalışan ve dolu olmadığı bilinen istasyonlar; menzil biliniyorsa yalnızca varılabilenler. */
async function acil(k: Komut) {
  await konumCabuk()
  const me = M.me
  if (!me) return KONUM_YOK
  const a = await aracAl()
  const { km } = menzilBul(k, a, ayarOku())
  yolKaldir(false)
  yerKapat()
  Object.assign(M, { f: bosFiltre(), sort: "yakin" })
  bastan()
  odak(true, true)
  const aday = M.all
    .filter(s => s.known && !s.pasif && (s.hasAc || a?.dc !== null))
    .toSorted((x, y) => mesafe(me, x) - mesafe(me, y))
    .slice(0, ACIL_ADAY)
  await durumBekle(aday)
  const acikta = aday.filter(s => !["dolu", "ariza"].includes(durum(s) ?? ""))
  const varilir = km ? acikta.filter(s => mesafe(me, s) * YOL_KAT <= km * 1000) : acikta
  const l = varilir.length ? varilir : acikta
  if (!l[0]) return { yazi: "Yakınında çalışan istasyon bulamadım. Güvenli bir yerde dur ve yol yardımını ara." }
  const nerede = `En yakını ${ad(l[0])}, kuş uçuşu ${uzaklik(mesafe(me, l[0]))}.`
  if (km && !varilir.length)
    return {
      ...goster(`Hesaba göre varabileceğin istasyon yok. Güvenli bir yerde dur ve yol yardımını ara. ${nerede}`, l),
      kal: true,
    }
  const bilinen = durum(l[0]) === "bos" ? "Şu an müsait." : "Müsait olduğu bilinmiyor."
  return goster(
    `${nerede} ${bilinen} Yavaş git, klimayı kapat.${km ? "" : " Şarj yüzdeni söylersen varabileceklerini ayırırım."}`,
    l,
  )
}

function karsilastir() {
  const l = bag.l.length > 1 ? bag.l : kaynak().slice(0, KART).map(prep)
  if (l.length < 2) return ONCE_ARA
  const enAz = (f: (s: HIst) => number | null) => {
    const v = l.filter(s => f(s) !== null).toSorted((x, y) => (f(x) ?? 0) - (f(y) ?? 0))[0]
    return v ? ad(v) : "bilinmiyor"
  }
  const guclu = enAz(s => (s.kw ? -s.kw : null))
  return goster(
    `En yakın: ${enAz(s => (M.yol ? s.yk : s.d))}. En ucuz: ${enAz(gosterilenFiyat)}. En güçlü: ${guclu}.`,
    l,
  )
}

/** Eklenen duraklarla rota planı; plan onları duraklara zorlar. */
function rotaYaniti(yer: Yer, yazi: string): Sonuc {
  const ayar = bag.sarj === null ? {} : { s0: bag.sarj }
  const istek: RotaIstegi = { a: null, ayar, tur: "ucuz", kosul: KOSULSUZ, zorla: [...bag.duraklar] }
  return { yazi, rota: { yol: rotaLink(yer), istek } }
}

function durakEkle(k: Komut) {
  const yer = M.yol?.yer
  if (yer && k.ara.length) return yolculuk(k, yer)
  const s = hedef(k)
  if (!yer) return { yazi: "Durak eklemek için önce yola çık, ör. “Ankara'ya gidiyorum”." }
  if (!s) return hedefYok(k)
  // Yol yeniden hesaplanınca yer nesnesi yenilenir; varış aynıysa eklenen duraklar kalır
  if (bag.yer?.lat !== yer.lat || bag.yer.lon !== yer.lon) bag.duraklar = []
  bag.yer = yer
  bag.duraklar = [...new Set([...bag.duraklar, s.id])]
  return rotaYaniti(yer, `${ad(s)} durak olarak eklendi (${bag.duraklar.length} durak). Rotayı planlayınca yer alır.`)
}

function durakSil() {
  const s = M.byId.get(bag.duraklar.pop() ?? "")
  if (!s || !bag.yer) return { yazi: "Eklediğin bir durak yok." }
  return rotaYaniti(bag.yer, `${ad(s)} çıkarıldı. ${bag.duraklar.length} eklenen durak kaldı.`)
}

function detay(k: Komut) {
  // "Google Haritalar'da aç": açık istasyon, yoksa açık yolun ya da aranan yerin kendisi
  const y = !M.sel && !k.siraNo && (M.yol?.yer ?? M.yer)
  if (k.git && y) {
    haritalarAc(tarifUrl(y))
    return KAPAT
  }
  const s = hedef(k)
  return s ? goster("", [s]) : hedefYok(k)
}

function geri() {
  const { f, sort, k } = bag
  Object.assign(M, { f, sort })
  if (k && !M.yol) M.map?.setView(k.c, k.z, { animate: false })
  bastan()
  return ozet("Önceki süzgeçlere dönüldü. ")
}
const yap = (f: () => void, yazi: string) => () => {
  f()
  uyar(yazi, false)
  return KAPAT
}

/** Var olan süzgeçlerin üstüne. */
const uzerine = (k: Komut) => suzgecle(k, false)
/** "1 km içinde bana uygun istasyon" yeni aramadır; "1 km içinde olsun" önceki sonucun üstüne uygulanır. */
const filtrele = (k: Komut) => (k.tek && k.yakinKm && !M.yol && !M.yer ? yakin(k) : uzerine(k))

/** Rota planı ya da Yol üstü hemen açılır; söylenen ada birden çok yer uyuyorsa önce hangisi olduğu sorulur. */
async function yolculuk(k: Komut, varis?: Yer): Promise<Cevap> {
  const t = await taslakKur(k, varis)
  if (typeof t === "string" || t.varislar[1]) return t
  yolaCik(t, t.varislar[0])
  return KAPAT
}

/** Açık istasyonun yerine bir başkası. */
async function baska(k: Komut, gecerli: () => boolean) {
  const s = hedef(k)
  if (!s) return hedefYok(k)
  const y = await baskaBul(k, s)
  if (!gecerli()) return KAPAT
  if (!y) return { yazi: "Yakınında süzgeçlerine uyan, dolu olmayan başka istasyon bulunamadı." }
  uyar(baskaYazi(s, y), false)
  selectStation(y.id)
  return KAPAT
}

const ISLEV: Record<string, (k: Komut, gecerli: () => boolean) => Cevap | Promise<Cevap>> = {
  SEARCH_NEARBY: yakin,
  SEARCH_LOCATION: yerde,
  FILTER_STATIONS: filtrele,
  SORT_STATIONS: uzerine,
  FIND_NEARBY_POI: k => suzgecle(k, false, true),
  FIND_CAMPAIGN: kampanya,
  COMPARE_STATIONS: karsilastir,
  STATION_DETAILS: detay,
  PLAN_ROUTE: k => yolculuk(k),
  SEARCH_ALONG_ROUTE: k => (k.varis ? yolculuk(k) : uzerine(k)),
  ADD_STOP: durakEkle,
  REMOVE_STOP: durakSil,
  REPLACE_STATION: baska,
  CALCULATE_COST: maliyet,
  CALCULATE_RANGE: menzil,
  LOW_BATTERY_ASSISTANCE: acil,
  RESET_FILTERS: () => yap(mTemizle, M.yol ? "Filtreler kaldırıldı, yolun açık." : "Bütün filtreler kaldırıldı.")(),
  CLEAR_ROUTE: yap(yolKaldir, "Yol üstü kapatıldı."),
  SHOW_LOCATION: () => {
    locate(false)
    return KAPAT
  },
  FOLLOW_UP: geri,
}
const DEGISTIRMEZ = new Set(["FOLLOW_UP", "COMPARE_STATIONS", "CALCULATE_COST", "CALCULATE_RANGE"])

/** Yanıtı haritada görünmeyenler pencerede kalır. */
const PENCEREDE = new Set(["COMPARE_STATIONS", "CALCULATE_COST"])
const TEK = new Set(["STATION_DETAILS", "LOW_BATTERY_ASSISTANCE"])

/** Tek istasyon aranan uzaklıklar, metre: ilkinde yoksa sonrakine bakılır. */
const UFUK = [10_000, 30_000, 100_000]

/** Haritada görünmese de çevredeki istasyonlar; fiyat aranıyorsa uzaklık da hesaba katılır. */
function cevredekiler(uygun: (s: HIst) => boolean) {
  if (M.yol) return M.view.filter(uygun)
  const o = referans()
  for (const r of UFUK) {
    const l = M.filtered.filter(s => uygun(s) && mesafe(o, s) <= r).map(prep)
    if (l.length) return fiyatli() ? l.toSorted((x, y) => yollu(x) - yollu(y)) : sirali(l)
  }
  return kaynak()
}

const acik = (x: HIst) => !kapaliMi(x)
/** Seçimden önce durumu sorulan istasyon sayısı. */
const SORULAN = 8
/** Söylenen istasyon olduğu gibi; "en yakın" ise durumu sorulur, dolu ya da arızalı olmayanlardan seçilir ve atlanan yazılır. */
async function secilen(k: Komut, l: HIst[]) {
  if (TEK.has(k.niyet)) return { s: l[0], not: "" }
  const aday = cevredekiler(x => !x.pasif).slice(0, SORULAN)
  await durumBekle(aday)
  const s = cevredekiler(acik).find(acik)
  if (!s) return { s: l[0], not: "Uyan istasyonlar şu an dolu ya da arızalı." }
  return { s, not: aday[0] && kapaliMi(aday[0]) ? `${tamAd(aday[0])} şu an dolu ya da arızalı, atlandı.` : "" }
}

/** Müsait istasyon istendi ama hiçbirinin müsait olduğu bilinmiyor. */
const musaitsiz = (k: Komut) => k.musait && !M.f.ek?.musait && k.niyet !== "LOW_BATTERY_ASSISTANCE"
const listeMi = (k: Komut) => !k.git && !k.tek && !TEK.has(k.niyet)
/** Yanıtta gözden kaçmaması gereken bir şey var mı. */
const uyariMi = (k: Komut) => musaitsiz(k) || k.yapilamayan.length > 0 || k.niyet === "LOW_BATTERY_ASSISTANCE"

/** Tek istasyonda kaç istasyon bulunduğu değil, neden o seçildiği yazılır. */
function tekYazi(k: Komut, s: HIst, yazi: string) {
  if (TEK.has(k.niyet)) return ""
  if (k.banka.length && !kartVar(k))
    return `${tamAd(s)}, ${istUzaklik(s)}. ${yazi} Bu banka profilinde seçili değil; seçersen kartlı fiyatı da görürsün.`
  return neden(k, s) || (k.niyet === "FIND_CAMPAIGN" ? yazi : "")
}

const konumNotu = () => (konumsuz() ? "Konumun alınamadı; haritadaki alana göre seçildi." : "")

/** Seçilen istasyonun açıklaması; olmayan bir uygulamayla daha ucuzu varsa ayrıca önerilir. */
function tekUyar(k: Komut, s: HIst, l: string[]) {
  const f = TEK.has(k.niyet) || k.git ? null : firsatBul(s, cevredekiler(acik))
  const n = [...l, f && firsatYazi(f, s)].filter(Boolean).join(" ")
  if (n) uyar(n, false, f && f.s !== s ? f.s.id : undefined)
}

/** Sonuç haritada açılır: "en yakın" tek istasyonu, öbürleri listeyi; "git" ayrıca Google Haritalar'ı açar. */
async function haritada(k: Komut, l: HIst[], yazi: string, gecerli: () => boolean) {
  const kotu = uyariMi(k)
  const liste = listeMi(k)
  if (yazi && (kotu || liste)) uyar(yazi, kotu)
  if (liste) {
    // Açık istasyon kapanır: yerine istenen liste gelir
    haritaTik()
    sheetDurum("half")
    return KAPAT
  }
  const { s, not } = await secilen(k, l)
  // Beklerken pencere kapatıldıysa hiçbir şey açılmaz
  if (!gecerli()) return KAPAT
  if (!kotu) tekUyar(k, s, [bag.not, tekYazi(k, s, yazi), not, konumNotu()])
  selectStation(s.id)
  // Müsait istasyon istendi ama hiçbiri bilinmiyorsa kimse yola çıkarılmaz: istasyon ve uyarı haritada kalır
  if (k.git && !musaitsiz(k)) haritalarAc(tarifUrl(s))
  return KAPAT
}

/** Neye göre arandığı ve hesaba katılmayanlar yanıta eklenir; sonuç yoksa öneri koşulu zaten söyler. */
const tamYazi = (k: Komut, r: Sonuc, olcut?: string) =>
  [
    olcut && r.l && (r.l.length || !M.oneri) ? `${olcut}: ${r.yazi}` : r.yazi,
    k.yapilamayan.length ? `Bunu yapamıyorum, hesaba katılmadı: ${k.yapilamayan.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ")

/** Yeni aramanın hafızası: geri alınacak hal ve cümledeki şarj. */
function hatirla(k: Komut) {
  if (!DEGISTIRMEZ.has(k.niyet)) {
    sinirBirak()
    Object.assign(bag, { f: M.f, sort: M.sort, k: gorunum() })
  }
  if (k.varis) bag.sarj = k.sarj
}
const haritadaMi = (k: Komut, r: Sonuc) => !r.kal && !PENCEREDE.has(k.niyet)

/** Komutu çalıştırır; sonuç, seçilecek yerler ya da gösterilecek uyarı. */
export async function calistir(k: Komut, olcut: string | undefined, gecerli: () => boolean): Promise<Cevap> {
  hatirla(k)
  if (k.profil && !benimAdlar().length) return PROFIL_BOS
  bag.not = ""
  const r = await ISLEV[k.niyet](k, gecerli)
  if (typeof r === "string" || "tur" in r || r.kapat) return r
  r.yazi = tamYazi(k, r, olcut)
  return r.l?.length && haritadaMi(k, r) ? haritada(k, r.l, r.yazi, gecerli) : r
}
