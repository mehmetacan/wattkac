// Karşılama ekranı ne zaman açılır: telefonda kurulu uygulamanın (Android uygulaması, ana ekrana eklenmiş WattKaç) ilk
// açılışında bir kez. Tarayıcıdan gelen ziyaretçi doğrudan haritayı görür.
import { oku, yaz } from "./depo"
import { IOS, kuruluAcik } from "./kurulum"

const ANAHTAR = "wk.karsilama"
/** Bunlardan biri varsa kişi uygulamayı daha önce kullanmıştır. */
const ESKI = [ANAHTAR, "wk.kurulum", "wk.oturum", "wattkac.profil.v1"]

export const karsilamaGerekli = () =>
  (IOS || /android/i.test(navigator.userAgent)) && kuruluAcik() && !ESKI.some(a => oku(a))

const bekleyen: (() => void)[] = []
/** Karşılama kapanınca bir kez çağrılır. */
export const karsilamaBitince = (f: () => void) => bekleyen.push(f)

export function karsilamaBitti() {
  yaz(ANAHTAR, "1")
  for (const f of bekleyen.splice(0)) f()
}
