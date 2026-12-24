// Asistanın mikrofonu: uzun cümleyi sonuna kadar dinler (dinle.ts), söylenenleri dinlerken gösterir.
import { useEffect, useRef, useState } from "react"
import { BEKLE, sesHatasi, tanimaSinifi } from "../cekirdek/ses"
import { dinle, type Dinleme } from "./dinle"

const DINLE = "Dinliyorum… Bitince dokun"
/** iPhone'un ses tanıması güvenilir değil (sesIos.ts): izin istemeyen klavye mikrofonu her zaman çalışır. */
const KLAVYE = "Duyamadım. Klavyedeki mikrofonla da söyleyebilirsin"

const hataMetni = (hata: string, iphone = false) => (iphone && hata !== "not-allowed" ? KLAVYE : sesHatasi(hata))

export function useDinle(soyle: (metin: string) => void) {
  const Ses = tanimaSinifi()
  const [dinliyor, setDinliyor] = useState(false)
  const [ileti, setIleti] = useState("")
  const d = useRef<Dinleme>(null)
  useEffect(() => () => d.current?.vazgec(), [])
  const bas = () => {
    if (!Ses) return
    if (dinliyor) return d.current?.bitir()
    setDinliyor(true)
    setIleti(Ses.hazirlik ? BEKLE : DINLE)
    d.current = dinle(Ses, {
      basladi: () => setIleti(i => (i === BEKLE ? DINLE : i)),
      ara: m => setIleti(`${m}…`),
      bitti: (m, hata) => {
        setDinliyor(false)
        setIleti(m || !hata ? "" : hataMetni(hata, Ses.hazirlik))
        soyle(m)
      },
    })
  }
  return { var: !!Ses, ileti, dinliyor, bas }
}
