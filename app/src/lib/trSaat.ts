// Türkiye saati (yıl boyu UTC+3): AVM saatleri, hava tahmini, plan saatleri ve kampanya günleri cihazın saat diliminden bağımsızdır.
const TR_SAAT_FARKI_MS = 3 * 3600e3

/** Verilen anın Türkiye saati; alanları yalnızca getUTC… ile okunur. */
export const trAn = (ms: number) => new Date(ms + TR_SAAT_FARKI_MS)

/** Türkiye takvimindeki gün (YYYY-AA-GG). */
export const trGun = (ms: number) => trAn(ms).toISOString().slice(0, 10)

const GUN_MS = 24 * 3600e3
/** Verilen anın Türkiye takvimindeki gününün başlangıcı (00:00). */
export const trGunBasi = (ms: number) => Math.floor((ms + TR_SAAT_FARKI_MS) / GUN_MS) * GUN_MS - TR_SAAT_FARKI_MS

/** Türkiye saatine göre gün içindeki dakika. */
export function trDakika(ms: number) {
  const d = trAn(ms)
  return d.getUTCHours() * 60 + d.getUTCMinutes()
}
