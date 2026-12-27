// Harita sayfasının veri türleri.
import type { KTur } from "@/lib/kayitliYer"
import type { Akim, Fiyat, Indirim } from "@/motor/kampanya"
import type { Istasyon } from "@/motor/istasyon"

/** Haritadaki istasyon: okunan kayıt ve o anki görünüme göre hesaplanan alanlar (bkz. hesap.ts → prep). */
export type HIst = Istasyon & {
  /** Referans noktasına (aranan yer, konum ya da harita merkezi) uzaklık, metre. */
  d: number
  mode: Akim | null
  price: Fiyat | null
  net: Indirim | null
  /** Herkese geçerli fiyat (ağ indirimi varsa indirimli). */
  final: number | null
  /** Profildeki kart ya da uygulamayla daha ucuz fiyat. */
  deal: Indirim | null
  /** Yol üstünde: bulunulan yerden ileride kaç metre. */
  yk: number | null
  /** Yol üstünde: yola dik uzaklık, metre. */
  ys: number | null
  /** Arama için sadeleştirilmiş metin (önbellek). */
  hay?: string
}

export type Yer = {
  ad: string
  alt?: string
  tur?: string
  lat: number
  lon: number
  /** Sınır kutusu: [güney, batı, kuzey, doğu]. */
  b?: number[]
  son?: boolean
  il?: string
  kay?: KTur
}

/** Yol üstünde sonuç yokken yazılan; f: düğmeye basılınca geçilecek süzgeç (yoksa öneri yok). */
export type Oneri = { metin: string; dugme?: string; f?: Filtre }

/** yerler.json'daki il / ilçe kaydı, arama için hazırlanmış. */
export type YerKayit = {
  ad: string
  il: string
  c: [number, number]
  b: number[]
  f: string[]
  fi: string[]
  tam: string
  n?: number
}

export type Guzergah = {
  p: [number, number][]
  km: number
  dk: number
  ad?: string
}

/** Sapma: [ek metre, ek saniye]; null hesaplanıyor, false alınamadı. */
type Sapma = [number, number] | null | false

export type Yol = {
  ad: string
  yer: Yer
  /** Bulunulan yerden başka bir başlangıç (asistanda söylendiyse): konum yolu ilerletmez ve yenilemez. */
  bas?: Yer
  /** Yol bilgisi alınamadı: düz hat. */
  duz: boolean
  km: number
  dk: number | null
  p: [number, number][]
  /** Yoldan en fazla sapma, metre. */
  kor: number
  /** Menzilin bittiği yer, yolun başından metre; null varışa kadar. Yol ilerledikçe kalan menzil azalır (menzilKalan). */
  menzilSon: number | null
  alt: Guzergah[] | null
  ai?: number
  /** İstasyon kimliği → [yol boyunca metre, yola dik uzaklık]. */
  m: Map<string, [number, number]>
  kum: number[]
  sap: Map<string, Sapma>
  /** Bulunulan yerin yol boyunca konumu, metre. */
  ilk?: number
  /** İlerlemenin son doğrulandığı an ve sıçrama sayıldığı için onay bekleyen ilerleme, metre. */
  ilkT?: number
  aday?: number
  disari?: boolean
  disariT?: number
  bek?: number
  top?: number
}

export type Mesaj = {
  t: string
  bad?: boolean
  retry?: boolean
  tur?: "konum" | "izin" | "bana"
  /** Asistanın ayrıca önerdiği istasyon. */
  oneri?: string
}
/** Alt pencerenin konumu: tutamak, yarım, tam. */
export type Durum = "peek" | "half" | "full"

export type Filtre = {
  akim: ReadonlySet<string>
  kag: boolean
  kbk: boolean
  kuy: boolean
  bana: boolean
  tum: boolean
  brands: ReadonlySet<string>
  uyg: ReadonlySet<string>
  kamp: string
  q: string
  /** Yakındaki yerler (bit maskesi) ve "Diğer" penceresinde seçilen zincirler. */
  cevre: number
  zincir: ReadonlySet<string>
  /** Asistanla söylenen ek koşullar (ek.ts). */
  ek: Ek | null
}
/** null: koşul yok. */
export type Ek = {
  /** Güç, kW; dahil: sınırın kendisi de uyar ("150 ve üzeri"); aralıkta hep uyar. */
  enAz: number | null
  enCok: number | null
  dahil: boolean
  /** İstenmeyen ağlar (istasyon markaları) ve söylenen adları. */
  haric: ReadonlySet<string>
  haricAd: string
  /** Kuş uçuşu en çok uzaklık, m. */
  yakin: number | null
  sapDk: number | null
  /** Sorulduğu anda müsait görünen istasyonlar. */
  musait: ReadonlySet<string> | null
}
export type Siralama = "yol" | "yakin" | "ucuz" | "pahali" | "guc" | "kamp"
export type Sayim = Record<"all" | "unk" | "ac" | "dc" | "hpc" | "kag" | "kbk" | "kuy", number>
