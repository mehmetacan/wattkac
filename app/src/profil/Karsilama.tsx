// Telefon uygulamasının ilk açılışında bir kez: giriş yap ya da misafir olarak devam et (ne zaman açılacağı: lib/karsilama.ts).
import { useCallback, useEffect, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { Pencere } from "@/components/Pencere"
import { karsilamaBitti } from "@/lib/karsilama"
import { an } from "@/lib/olay"
import { GirisYollari } from "./Giris"
import { hesapAyari } from "./hesapDeposu"

type Oz = { motorAl: () => Promise<Motor>; girdi: () => void; bitti: () => void }

export function Karsilama({ motorAl, girdi, bitti }: Oz) {
  const [K, setK] = useState<Motor | null>(null)
  const [acik, setAcik] = useState(true)
  const [hata, setHata] = useState("")
  // Giriş yolları sunucudan, profil motoru haritanın verisinden gelir
  useEffect(() => {
    void hesapAyari()
    void motorAl().then(setK, () => {})
  }, [motorAl])
  const giris = useCallback(() => {
    girdi()
    an("profil", "karşılama giriş")
    setAcik(false)
  }, [girdi])
  /** Geri tuşu ve Esc de misafir olarak devam eder. */
  const kapandi = () => {
    karsilamaBitti()
    bitti()
  }
  return (
    <Pencere acik={acik} kapat={kapandi} className="krs" label="WattKaç'a hoş geldin" ilkOdak="#krs-t">
      <div className="krs-i">
        <div className="krs-u">
          <img src="/icons/icon-192.png" alt="" />
          <h2 id="krs-t" tabIndex={-1}>
            WattKaç'a hoş geldin
          </h2>
          <p>Kartına ve aracına göre en uygun şarjı bul.</p>
        </div>
        <div>
          {K && <GirisYollari K={K} mesaj={setHata} girdi={giris} devam />}
          <button type="button" className="btn" onClick={() => setAcik(false)}>
            Misafir olarak devam et
          </button>
          <p role="alert">{hata}</p>
          <p className="hs-k">
            Giriş yaparsan kart ve araç seçimlerin telefon değiştirsen de kaybolmaz. Giriş yaparak{" "}
            <a href="/gizlilik.html">Aydınlatma Metni</a>'ni okuduğunu kabul edersin.
          </p>
        </div>
      </div>
    </Pencere>
  )
}
