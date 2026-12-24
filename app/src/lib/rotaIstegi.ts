// Asistandan rota sayfasına geçen istek. Bellekte taşınır (adrese yazılmaz): dışarıdan gelen bir bağlantı kimsenin
// tercihlerini değiştiremez, plan başlatamaz. Sayfa yeniden yüklenirse yalnızca adresteki varış noktası kalır.
import type { Tur } from "@/motor/plan/tipler"
import type { Yer } from "@/motor/veri"

/** Durakların yakınında istenen yerler (cevre bit maskesi). */
export type Kosul = {
  /** Yolda en az bir durakta. */
  bir: number
  /** Her durakta. */
  her: number
}
export const KOSULSUZ: Kosul = { bir: 0, her: 0 }

export type RotaIstegi = {
  /** Başlangıç; null ise bulunulan yer. */
  a: Yer | null
  /** Söylenen şarj yüzdeleri (başlangıç, varış) ve yalnızca bu plan için istasyonun en düşük gücü. */
  ayar: { s0?: number; sv?: number; guc?: number }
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
