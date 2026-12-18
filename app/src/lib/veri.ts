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
/** Kampanya, tarife ve uygulama dosyaları (kampanya motorunun girdisi). */
export async function motorDosyalari(): Promise<MotorDosyalari> {
  const [kamp, tar, uyg] = await Promise.all(
    ["/kampanyalar.json", "/tarifeler.json", "/uygulamalar.json"].map(u => jsonAl(u)),
  )
  return {
    kamp: kamp as KampanyaDosyasi | null,
    tar: tar as TarifeDosyasi | null,
    uyg: uyg as UygulamaDosyasi | null,
  }
}

export type MotorDurumu = {
  K: Motor | null
  kamp: KampanyaDosyasi | null
  hata: boolean
}
/** Kampanya motoru, sayfa açılınca bir kez kurulur; kampanya dosyası alınamazsa hata. */
export function useMotor(): MotorDurumu {
  const [v, setV] = useState<MotorDurumu>({ K: null, kamp: null, hata: false })
  useEffect(() => {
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
  }, [])
  return v
}
