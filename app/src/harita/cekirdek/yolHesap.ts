// Yol üstü hesapları: istasyonların yola uzaklığı, bulunulan yerin yoldaki konumu, sapma sınırı.
import { uzaklik } from "@/lib/bicim"
import { birikimliUzunluk, cizgiNoktasi, cizgiyeYakinlar, izdusum, mesafe, type Nokta } from "@/lib/konum"
import { M } from "./depo"
import type { HIst, Yol } from "./tipler"

/** Seçilebilen sapma sınırları, metre. */
export const YOL_KOR = [250, 500, 1000, 2000, 5000, 10000]
/** Yolun bir yanına izin verilen en büyük dik uzaklık (sınırın yarısı ve pay). */
const yanUzaklik = (kor: number) => kor / 2 + 300
const YOL_EN_COK = yanUzaklik(Math.max(...YOL_KOR))
/** Yoldan bu kadar uzaklaşınca "yoldan çıkıldı" sayılır. */
const DISARI_M = 3000

/** Sapması hesaplanmaya aday: yola dik uzaklığı sınırın içinde. */
export const yolAday = (r: [number, number], kor: number) => r[1] <= yanUzaklik(kor)

/** İlerleme önce bilinen yerin bu kadar çevresinde aranır: yol kendi yakınından ikinci kez geçiyorsa öbür parçaya atlanmaz. */
const CEVRE_M = 2000
/** Çevredeki parça en yakından bu kadar uzak olsa da seçilir (çizgi 40 m'ye sadeleştirilmiş; paralel yön ayrı çizilir). */
const PARALEL_M = 50
function yoldakiYer({ p, kum, ilk }: Yol, me: Nokta) {
  const tum = izdusum(p, kum, me)
  if (ilk === undefined || Math.abs(tum[0] - ilk) <= CEVRE_M) return tum
  const parca = [...p.keys()].filter(i => kum[i] <= ilk + CEVRE_M && (kum[i + 1] ?? 0) >= ilk - CEVRE_M)
  const yakin = izdusum(p, kum, me, parca)
  return yakin[1] <= tum[1] + PARALEL_M ? yakin : tum
}

/** Bundan kısa geri kayma GPS oynamasıdır: ilerleme yerinde kalır, liste gidip gelmez. */
const OYNAMA_M = 30
/** Doğruluğu bundan kötü konum (baz istasyonu, Wi-Fi) kendi hatası kadar ilerletmez. */
const KABA_M = 200
/** Bundan hızlı ilerleme (252 km/sa) ve pay kadar fazlası sıçrama sayılır. */
const EN_HIZLI_MS = 70
const SICRAMA_PAYI_M = 200

/** Ani sıçrama ilerletmez, onay bekler (aday); arada eski yerin yakınından konum gelirse unutulur. */
function ilerlet(yol: Yol, boy: number, t: number, dog: number) {
  const { ilk = boy, ilkT = 0 } = yol
  const fark = Math.abs(boy - ilk)
  const sicradi = fark > SICRAMA_PAYI_M + 2 * dog + (EN_HIZLI_MS * (t - ilkT)) / 1000
  yol.aday = sicradi ? boy : undefined
  if (sicradi) return
  yol.ilkT = t
  const oynama = boy < ilk || dog > KABA_M ? Math.max(OYNAMA_M, dog) : 0
  yol.ilk = fark < oynama ? ilk : boy
}

/**
 * Bulunulan yerin yol üzerindeki karşılığı: ilk = baştan kaç metre ilerlendi, disari = yoldan uzakta. Gerçek geri
 * dönüşte ilk azalır, geçilen istasyonlar yeniden öne düşer. İlerleme onay bekliyorsa true döner.
 */
export function yolIlerle(yol: Yol, simdi = Date.now()) {
  if (!M.me || yol.bas) return false
  const [boy, uzak] = yoldakiYer(yol, M.me)
  yol.disari = uzak > DISARI_M
  if (yol.disari) {
    yol.ilk ??= 0
    yol.aday = undefined
  } else ilerlet(yol, boy, simdi, M.me.dog ?? 0)
  return yol.aday !== undefined
}
/** Bekleyen ilerleme, onu yalanlayan konum gelmediyse kabul edilir. */
export function yolOnayla(yol: Yol, simdi = Date.now()) {
  yol.ilk = yol.aday ?? yol.ilk
  yol.ilkT = simdi
  yol.aday = undefined
}

/**
 * İstasyonun yoldaki karşılığı bu kadar geride kalınca geçilmiş sayılır: çizgi 40 m'ye sadeleştirilmiş, istasyon noktası
 * da tesisin girişinden ayrı olabilir. Konumun kendi hatası (en çok 200 m) eklenir.
 */
const GECTI_M = 100
const gecilen = (m: number) => m < -GECTI_M - Math.min(M.me?.dog ?? 0, KABA_M)
/** Aracın önündeki istasyona kalan (geçildiyse eksi) yol, metre. */
const kalan = (y: Yol, boy: number) => boy - (y.ilk ?? 0)
/** Yoldaki istasyon geçildi mi. */
export function yolGecti(y: Yol, id: string) {
  const r = y.m.get(id)
  return !!r && gecilen(kalan(y, r[0]))
}

const YANINDA_M = 150
/** İstasyona yol boyunca mesafe (geçildiyse eksi, metre). Önizlemede baştan ölçülür. */
export function yolMesafeTxt(m: number) {
  if (Math.abs(m) < YANINDA_M) return M.yol?.bas ? "Başlangıçta" : "Yanında"
  return m < 0 ? `${uzaklik(-m)} geride` : uzaklik(m)
}
/** Aynı mesafe, yönüyle. */
export function yolYonTxt(m: number) {
  const t = yolMesafeTxt(m)
  if (m < YANINDA_M) return t
  return M.yol?.bas ? "Başlangıçtan " + t : t + " ileride"
}
/** İstasyonun gösterilen uzaklığı: yol üstünde yol boyunca, değilse kuş uçuşu. Liste, kart ve asistan bunu yazar. */
export const istUzaklik = (s: HIst) => (M.yol && s.yk !== null ? yolMesafeTxt(s.yk) : uzaklik(s.d))

type YeniYol = Omit<Yol, "m" | "kum" | "sap" | "menzilSon"> & { menzilSon?: number | null }
/** Yolun uzunluk ölçüsü ve bütün istasyonların yola uzaklığı (yol kurulunca ve istasyonlar yüklenince). */
export function yolHazirla(y: YeniYol): Yol {
  // Çizgi sadeleştirildiği için yoldan kısadır: istasyonlar, araç ve kalan yol hizmetin verdiği uzunlukla ölçülür
  const cizgi = birikimliUzunluk(y.p)
  const kum = cizgi.map(x => (x * y.km * 1000) / cizgi[cizgi.length - 1])
  const m = cizgiyeYakinlar(y.p, kum, M.all, YOL_EN_COK)
  const yol: Yol = Object.assign(y, { menzilSon: y.menzilSon ?? null, kum, m, sap: new Map() })
  yolIlerle(yol)
  return yol
}

/** Yol boyunca `m` metredeki nokta: [enlem, boylam, yön]. */
export const yolNokta = (yol: Yol, m: number) => cizgiNoktasi(yol.p, yol.kum, m)

/** Kalan yol, km. */
export const yolKalan = (y: Yol) => Math.max(0, (y.kum[y.kum.length - 1] - (y.ilk || 0)) / 1000)

/** Kalan menzil, km; menzil seçilmemişse ya da varışa yetiyorsa null. */
export function menzilKalan(y: Yol) {
  if (y.menzilSon === null || y.menzilSon >= y.kum[y.kum.length - 1]) return null
  return Math.max(0, (y.menzilSon - (y.ilk || 0)) / 1000)
}

/** Menzil, bulunulan yerden km kadar ileride biter; null varışa kadar. */
export const menzilKoy = (y: Yol, km: number | null) => {
  y.menzilSon = km === null ? null : (y.ilk || 0) + km * 1000
}

/** Yol değişince (başka güzergâh, yeniden hesap) kalan menzil yeni yola geçer; yoldan çıkılmışsa oraya kadar gidilen düşülür. */
export function menzilAktar(eski: Yol, yeni: Yol) {
  if (eski.menzilSon === null) return menzilKoy(yeni, null)
  const ilk = eski.ilk || 0
  const [lat, lon] = yolNokta(eski, ilk)
  const sapan = eski.disari && M.me ? mesafe({ lat, lon }, M.me) : 0
  menzilKoy(yeni, Math.max(0, eski.menzilSon - ilk - sapan) / 1000)
}

/**
 * İstasyon yol üstü listesine girer mi: sapması sınırı geçmiyor, geride kalmamış ve menzil içinde.
 * Sapma alınamadıysa ya da düz hatta yola dik uzaklığın iki katı yaklaşık sapma sayılır.
 */
export function yolIcinde(y: Yol, s: HIst) {
  const r = y.m.get(s.id)
  if (!r || !yolAday(r, y.kor)) return false
  if (gecilen(kalan(y, r[0]))) return false
  const sp = y.duz ? false : y.sap.get(s.id)
  if (sp === null || sp === undefined) return false
  const ek = sp ? sp[0] : r[1] * 2
  // Menzil istasyonun kapısına kadar yetmeli: sapmanın gidiş yarısı da sayılır (planlayıcıyla aynı)
  return ek <= y.kor && (y.menzilSon === null || r[0] + ek / 2 <= y.menzilSon)
}
