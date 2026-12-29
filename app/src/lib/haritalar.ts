// Google Haritalar: yol tarifi adresi ve kişi isteyince (asistan) kendiliğinden açılması.
import { UYGULAMA } from "./kurulum"

/** Bulunulan yerden bir noktaya yol tarifi. */
export const tarifUrl = (h: { lat: number; lon: number }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lon}`

/** Yeni sekmede açılır; tarayıcı dokunuş olmadan izin vermiyorsa ya da Android uygulamasındaysa (sistem devralır) bu sekmede. */
export function haritalarAc(url: string) {
  if (UYGULAMA || !open(url)) location.href = url
}
