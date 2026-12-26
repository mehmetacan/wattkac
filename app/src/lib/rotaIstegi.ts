// Asistandan rota sayfasına geçen istek. Bellekte taşınır (adrese yazılmaz): dışarıdan gelen bir bağlantı kimsenin
// tercihlerini değiştiremez, plan başlatamaz. Sayfa yeniden yüklenirse yalnızca adresteki varış noktası kalır.
import type { Ayar, Tur } from "@/motor/plan/tipler"
import type { Yer } from "@/motor/veri"

/** Durakların yakınında istenen yerler (cevre bit maskesi). */
export type Kosul = {
  /** Yolda en az bir durakta. */
  bir: number
  /** Her durakta. */
  her: number
  /** Molanın verileceği yer: şarj da "bir" yerleri de onun çevresindeki tek durakta olur. */
  yer?: Yer
  /** Molanın istendiği saat, gece yarısından dakika. */
  saat?: number
}
export const KOSULSUZ: Kosul = { bir: 0, her: 0 }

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
