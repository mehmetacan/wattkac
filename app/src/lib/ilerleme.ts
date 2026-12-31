// Yoldaki ilerleme: konumun yol üzerindeki karşılığı. Haritadaki "yol üstü" ve rota planının takibi aynı hesabı kullanır.
import { izdusum, type Cizgi, type Nokta } from "./konum"

/** Üzerinde ilerlenen yol: çizgi, birikimli uzunluk ve ilerlemenin hâli. */
export type Ilerleyen = {
  p: Cizgi
  kum: number[]
  /** Bulunulan yerin yol boyunca konumu, metre. */
  ilk?: number
  /** İlerlemenin son doğrulandığı an ve sıçrama sayıldığı için onay bekleyen ilerleme, metre. */
  ilkT?: number
  aday?: number
  disari?: boolean
}

/** Yoldan bu kadar uzaklaşınca "yoldan çıkıldı" sayılır. */
const DISARI_M = 3000

/** İlerleme önce bilinen yerin bu kadar çevresinde aranır: yol kendi yakınından ikinci kez geçiyorsa öbür parçaya atlanmaz. */
const CEVRE_M = 2000
/** Çevredeki parça en yakından bu kadar uzak olsa da seçilir (çizgi 40 m'ye sadeleştirilmiş; paralel yön ayrı çizilir). */
const PARALEL_M = 50
function yoldakiYer({ p, kum, ilk }: Ilerleyen, me: Nokta) {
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
function ilerlet(yol: Ilerleyen, boy: number, t: number, dog: number) {
  const { ilk = boy, ilkT = 0 } = yol
  const fark = Math.abs(boy - ilk)
  const sicradi = fark > SICRAMA_PAYI_M + 2 * dog + (EN_HIZLI_MS * (t - ilkT)) / 1000
  yol.aday = sicradi ? boy : undefined
  if (sicradi) return
  yol.ilkT = t
  const oynama = boy < ilk || dog > KABA_M ? Math.max(OYNAMA_M, dog) : 0
  yol.ilk = fark < oynama ? ilk : boy
}

/** Ölçülen konum; dog: hata payı, metre. */
export type Olculen = Nokta & { dog?: number }

/**
 * Bulunulan yerin yol üzerindeki karşılığı: ilk = baştan kaç metre ilerlendi, disari = yoldan uzakta. Gerçek geri
 * dönüşte ilk azalır, geçilen istasyonlar yeniden öne düşer. İlerleme onay bekliyorsa true döner.
 */
export function ilerlemeYaz(yol: Ilerleyen, me: Olculen, simdi = Date.now()) {
  const [boy, uzak] = yoldakiYer(yol, me)
  yol.disari = uzak > DISARI_M
  if (yol.disari) {
    yol.ilk ??= 0
    yol.aday = undefined
  } else ilerlet(yol, boy, simdi, me.dog ?? 0)
  return yol.aday !== undefined
}

/** Bekleyen ilerleme, onu yalanlayan konum gelmediyse kabul edilir. */
export function ilerlemeOnayla(yol: Ilerleyen, simdi = Date.now()) {
  yol.ilk = yol.aday ?? yol.ilk
  yol.ilkT = simdi
  yol.aday = undefined
}

/**
 * İstasyonun yoldaki karşılığı bu kadar geride kalınca geçilmiş sayılır: çizgi 40 m'ye sadeleştirilmiş, istasyon noktası
 * da tesisin girişinden ayrı olabilir. Konumun kendi hatası (en çok 200 m) eklenir.
 */
const GECTI_M = 100
/** kalan: istasyona yol boyunca mesafe, geçildiyse eksi. */
export const gerideMi = (kalan: number, dog = 0) => kalan < -GECTI_M - Math.min(dog, KABA_M)
