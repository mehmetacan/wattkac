// Asistandan rota sayfasına geçen istek. Bellekte taşınır (adrese yazılmaz): dışarıdan gelen bir bağlantı kimsenin
// tercihlerini değiştiremez, plan başlatamaz. Sayfa yeniden yüklenirse yalnızca adresteki varış noktası kalır.
import { ZINCIR, ZINCIR_EN_COK, cevreBit, zincirBiti } from "@/lib/cevre"
import type { Ayar, Tur } from "@/motor/plan/tipler"
import type { Yer } from "@/motor/veri"

/** Durakların yakınında istenen yerler (yerMaskesi). */
export type Kosul = {
  /** Yolda en az bir durakta. */
  bir: number
  /** Her durakta. */
  her: number
  /** Kalıcı biti olmayan zincirler; sırası maskedeki yeridir, bu yüzden yalnızca sona eklenir. */
  zincir?: string[]
  /** Molanın verileceği yer: şarj da "bir" yerleri de onun çevresindeki tek durakta olur. */
  yer?: Yer
  /** Molanın istendiği saat, gece yarısından dakika. */
  saat?: number
}
export const KOSULSUZ: Kosul = { bir: 0, her: 0 }

/** Söylenen yerler (asistanın yer adları) koşula eklenir. */
export function kosulKat(k: Kosul, bir: string[], her: string[]): Kosul {
  const yeni = [...bir, ...her].filter(ad => ad in ZINCIR && cevreBit(ad) === undefined)
  const zincir = [...new Set([...(k.zincir ?? []), ...yeni])].slice(0, ZINCIR_EN_COK)
  const biti = (ad: string) => cevreBit(ad) ?? (zincir.includes(ad) ? zincirBiti(zincir.indexOf(ad)) : 0)
  const maske = (l: string[]) => l.reduce((m, ad) => m | biti(ad), 0)
  return { ...k, bir: k.bir | maske(bir), her: k.her | maske(her), ...(zincir.length && { zincir }) }
}

export type RotaIstegi = {
  /** Başlangıç; null ise bulunulan yer. */
  a: Yer | null
  /** Sırayla uğranacak yerler. */
  ara?: Yer[]
  /** Söylenen tercihler; başlangıç ve varış şarjı dışındakiler yalnızca bu plan içindir. */
  ayar: Partial<Ayar>
  tur: Tur
  kosul: Kosul
  /** Durulacak ve durulmayacak istasyonlar (kimlik). */
  zorla?: string[]
  haric?: string[]
  /** Plan çıkınca Google Haritalar açılsın. */
  git?: boolean
  /** Hesaba katılamayan istekler. */
  not?: string
}

let bekleyen: RotaIstegi | null = null
export const rotaIstegiKoy = (r: RotaIstegi) => {
  bekleyen = r
}
/** Bekleyen istek; silinmez (React ilk değeri iki kez okuyabilir), sayfa açılınca rotaIstegiSil çağrılır. */
export const rotaIstegiOku = () => bekleyen
export const rotaIstegiSil = () => {
  bekleyen = null
}
