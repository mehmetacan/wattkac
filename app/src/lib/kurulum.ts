// Uygulamayı ana ekrana ekleme (PWA kurulumu): tarayıcının kurulum isteği, iOS ve kurulu uygulama sınaması.
import { useSyncExternalStore } from "react"
import { oku, yaz } from "./depo"
import { an } from "./olay"

type KurulumIstegi = Event & {
  prompt: () => void
  userChoice: Promise<{ outcome: string }>
}

const ANAHTAR = "wk.install"
export const IOS =
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
/** Android uygulamasının içinde mi (wattkac-android). */
export const UYGULAMA = /WattKacAndroid/.test(navigator.userAgent)
/** Ana ekrandan (kurulu uygulama olarak) açıldı mı. */
export const kuruluAcik = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

let istek: KurulumIstegi | null = null
let surum = 0
const dinleyen = new Set<() => void>()
const bildir = () => {
  surum++
  for (const f of dinleyen) f()
}

addEventListener("beforeinstallprompt", e => {
  e.preventDefault()
  istek = e as KurulumIstegi
  bildir()
})
addEventListener("appinstalled", () => {
  an("kurulum", "ana ekrana eklendi")
  yaz(ANAHTAR, "kuruldu")
  istek = null
  bildir()
})

const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
/** Kurulum isteği gelince ya da kurulunca yeniden çizer; tarayıcının isteği var mı döner. */
export const useKurulumIstegi = () => useSyncExternalStore(abone, () => surum) >= 0 && !!istek

/** Ekleme sunulabilir mi: kurulu değil ve tarayıcı istek verdi ya da iOS (elle ekleme). */
export const eklenebilir = () => !kuruluAcik() && (!!istek || IOS)

/** Öneri kapatıldıysa 14 gün, kurulduysa hiç sorulmaz. */
const SORMA_MS = 14 * 864e5
export function oneriUygun() {
  const v = oku(ANAHTAR)
  return v !== "kuruldu" && !(v && Date.now() - +v < SORMA_MS)
}
export const oneriKapat = () => yaz(ANAHTAR, String(Date.now()))

/** Tarayıcının kurulum penceresini açar; kabul edilirse true. */
export async function kur() {
  if (!istek) return false
  istek.prompt()
  const r = await istek.userChoice.catch(() => null)
  istek = null
  bildir()
  if (r?.outcome !== "accepted") return false
  yaz(ANAHTAR, "kuruldu")
  return true
}
