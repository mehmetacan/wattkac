// Rota planlama motorunun veri türleri.
import type { Arac, Fiyat, Istasyon, Yer } from "../veri"

/** Yolda bir kez istenen yere (yemek, kahve…) bu şarj aralığında varılır, %: mola sürerken batarya da dolsun. */
export const MOLA: readonly [number, number] = [10, 40]

/** Kullanıcının plan tercihleri; yüzdeler batarya doluluğu (SoC). */
export type Ayar = {
  /** Başlangıç şarjı. */
  s0: number
  /** Varışta en az kalacak şarj. */
  sv: number
  /** İstasyona varırken en az / en fazla şarj. */
  si: number
  sx: number
  /** Durakta en az / en fazla şarj. */
  sa: number
  sm: number
  /** Bir durağı kurtaracaksa daha yukarı (en az %90) şarj edilebilir. */
  es: boolean
  /** İstasyonun en düşük gücü, kW. */
  guc: number
  /** Yoldan en fazla sapma (gidiş-dönüş), km. */
  sap: number
  /** Sapma sınırı açıkça söylendi: istenen yer için de aşılmaz. */
  kesin?: boolean
  /** Otoyol hızı, km/s. */
  hz: number
  /** Elle girilen tüketim, kWh/100 km; yoksa aracın WLTP değeri. */
  tk: number | null
  /** Yola çıkış zamanı, ms. */
  t0: number
  /** Yalnızca profildeki şarj ağları ve uygulamalar. */
  ag: boolean
}

/** Yükseklik ve sürüş süresi profili: her ADIM metrede bir örnek. */
export type Profil = { pos: number[]; h: number[]; ts: number[]; yk: boolean }

export type Yol = {
  p: [number, number][]
  km: number
  dk: number
  /** Her noktaya varış süresi (sn); rota hizmeti vermediyse null. */
  t: number[] | null
  nok: Yer[]
  /** Ara durakların p içindeki sırası. */
  ara: number[]
  /** Her noktaya kadar biriken uzunluk, m. */
  kum: number[]
  /** İstasyon kimliği → [yol üzerindeki yeri m, yola uzaklığı m]. */
  m: Map<string, [number, number]>
  L: number
  pr: Profil
  /** Ara durak yokken rota hizmetinin verdiği farklı güzergâhlar ve seçili olanın sırası. */
  alt?: { p: [number, number][]; km: number; dk: number; t?: number[] }[]
  ai?: number
}

/** Yol boyunca biriken enerji (kWh) ve süre (sn), ADIM metrede bir; ayrıca özet değerler. */
export type Enerji = {
  E: number[]
  T: number[]
  taban: number
  gOrt: number
  sicMin: number
  sicMax: number
  yuks: number
  ort: number
}

export type Aday = {
  s: Istasyon
  /** Yol üzerindeki yeri ve yola uzaklığı, m. */
  pos: number
  off: number
  f: Fiyat | null
  kw: number
  kwYok: boolean
  /** Sapma: ek yol m ve ek süre dk (gerçek ya da yaklaşık). */
  det: number
  detDk: number
  /** Plan hesabındaki kWh fiyatı (fiyatı bilinmeyende ortanca). */
  v: number
  gercek: boolean
}

export type Durak = {
  x: Aday
  var: number
  cik: number
  kwh: number
  tl: number
  sarjDk: number
  var_t: number
  cik_t: number
}

export type Tur = "ucuz" | "hizli"

export type Plan = {
  tur: Tur
  dur: Durak[]
  varis: number
  tl: number
  surusDk: number
  sarjDk: number
  s0: number
  kwh: number
  varis_t: number
  /** Plan ancak istasyona varış sınırı bu kadar düşürülünce çıktıysa. */
  siG?: number
  /** Kapalı saatte varıldığı için çıkarılan AVM durağı sayısı. */
  avmCikan: number
  /** Mola istenen saate denk getirilemedi. */
  saatsiz?: boolean
}

/** Durağın yerine gidilebilecek istasyon: varış şarjı, durağa göre yeri (m) ve varış zamanı. */
export type Alt = { x: Aday; v: number; fark: number; t: number }

/** Gerçek sapma: [ek yol m, ek süre sn]; false alınamadı. */
export type SapC = Map<string, [number, number] | false>

export type Durum = {
  /** İstasyonun verilen andaki fiyatı; plan bitince durakların fiyatı gerçek varış saatine göre yazılır. */
  andaki?: (s: Istasyon, ms: number) => Fiyat | null
  a: Arac
  y: Yol
  en: Enerji
  ad: Aday[]
  ay: Ayar
  /** Haritadan "durak olarak ekle" ile seçilenler. */
  zorla: Set<string>
  /** Plandan çıkarılanlar. */
  haric: Set<string>
  /** Duraklardan en az birinin yakınında olması istenen yerler (cevre bit maskesi; her bit ayrı durakta olabilir). */
  bir?: number
  /** Maskedeki zincirler (Kosul.zincir). */
  zincir?: readonly string[]
  /** Molanın verileceği yer: "bir" yerleri bu çevredeki tek durakta aranır. */
  mola?: Yer
  /** Molanın istendiği an, ms ve kabul edilen fark, dk. */
  saat?: number
  pay?: number
}
