// Planlanmaya hazır yol: rota hizmetinden çizgi, ardından yükseklik profili.
import type { Istasyon, Yer } from "../veri"
import { profilli } from "./profil"
import type { Yol } from "./tipler"
import { yolAl } from "./yol"

/** Noktalardan yol ve yükseklik profili; alınamazsa kullanıcıya gösterilecek hata. */
export async function yolHazirla(nok: Yer[], st: Istasyon[]): Promise<Yol | string> {
  const y = await yolAl(nok, st)
  return y ? profilli(y) : "Rota alınamadı. Bağlantını kontrol edip yeniden dene."
}
