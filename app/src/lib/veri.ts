// Sitenin JSON veri dosyalarının alınması.
import { useEffect, useState } from "react"
import {
  motorKur,
  profilOku,
  type KampanyaDosyasi,
  type Motor,
  type TarifeDosyasi,
  type UygulamaDosyasi,
} from "@/motor/kampanya"
import { profilDinle } from "./profilSurumu"

/** JSON dosyası; alınamazsa null. */
export const jsonAl = (url: string, init?: RequestInit): Promise<unknown> =>
  fetch(url, init)
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)

export type MotorDosyalari = {
  kamp: KampanyaDosyasi | null
  tar: TarifeDosyasi | null
  uyg: UygulamaDosyasi | null
}
async function dosyalariAl(): Promise<MotorDosyalari> {
  const [kamp, tar, uyg] = await Promise.all(
    ["/kampanyalar.json", "/tarifeler.json", "/uygulamalar.json"].map(u => jsonAl(u)),
  )
  if (!kamp) dosyaP = null
  return {
    kamp: kamp as KampanyaDosyasi | null,
    tar: tar as TarifeDosyasi | null,
    uyg: uyg as UygulamaDosyasi | null,
  }
}
let dosyaP: Promise<MotorDosyalari> | null = null
/** Kampanya, tarife ve uygulama dosyaları (kampanya motorunun girdisi): bölümler arasında bir kez alınır, alınamazsa yeniden denenir. */
export const motorDosyalari = () => (dosyaP ??= dosyalariAl())

export type MotorDurumu = {
  K: Motor | null
  kamp: KampanyaDosyasi | null
  hata: boolean
}
/**
 * Kampanya motoru; kampanya dosyası alınamazsa hata. Bölüm her göründüğünde denetlenir: profil başka bölümde
 * ya da asistandaki girişte değiştiyse motor yeniden kurulur.
 */
export function useMotor(): MotorDurumu {
  const [v, setV] = useState<MotorDurumu>({ K: null, kamp: null, hata: false })
  useEffect(() => {
    const denetle = () => {
      if (v.K && !v.K.profilEsitle()) return
      void motorDosyalari().then(d =>
        setV(
          d.kamp
            ? {
                K: motorKur(d.kamp, d.tar, d.uyg, profilOku()),
                kamp: d.kamp,
                hata: false,
              }
            : { K: null, kamp: null, hata: true },
        ),
      )
    }
    denetle()
    return profilDinle(denetle)
  }, [v.K])
  return v
}
