// Asistanın mikrofonu: uzun cümleyi sonuna kadar dinler (dinle.ts), söylenenleri dinlerken gösterir.
import { useEffect, useRef, useState } from "react"
import { sesHatasi, tanimaSinifi } from "../cekirdek/ses"
import { dinle, type Dinleme } from "./dinle"

const DINLE = "Dinliyorum… Bitince dokun"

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
    setIleti(DINLE)
    d.current = dinle(Ses, {
      ara: m => setIleti(`${m}…`),
      bitti: (m, hata) => {
        setDinliyor(false)
        setIleti(m || !hata ? "" : sesHatasi(hata))
        soyle(m)
      },
    })
  }
  return { var: !!Ses, ileti, dinliyor, bas }
}
