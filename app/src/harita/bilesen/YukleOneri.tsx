// "Uygulamayı ana ekrana ekle" önerisi: haritada 20 sn geçince (eklenebiliyorsa) gösterilir; kapatılınca 14 gün sorulmaz.
import { useEffect, useState } from "react"
import { IC } from "@/components/simge"
import { IOS, eklenebilir, kur, oneriKapat, oneriUygun, useKurulumIstegi } from "@/lib/kurulum"

const BEKLE_MS = 20_000

export function YukleOneri() {
  const istek = useKurulumIstegi()
  const [zaman, setZaman] = useState(false)
  const [kapandi, setKapandi] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setZaman(true), BEKLE_MS)
    return () => clearTimeout(t)
  }, [])
  if (!zaman || kapandi || !eklenebilir() || !oneriUygun()) return null
  const ios = IOS && !istek
  return (
    <div className="install" id="install" role="dialog" aria-label="Uygulamayı yükle">
      <img src="/icons/icon-192.png" alt="" />
      <p id="install-t">
        {ios ? (
          <>
            <b>Ana ekrana ekle</b>Safari'de alttaki{" "}
            <svg className="ios-share" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" />
            </svg>{" "}
            Paylaş düğmesine, sonra «Ana Ekrana Ekle»ye dokun.
          </>
        ) : (
          <>
            <b>WattKaç'ı ana ekrana ekle</b>Uygulama gibi tek dokunuşla açılır, hızlı yüklenir.
          </>
        )}
      </p>
      {!ios && (
        <button
          type="button"
          className="ok wk-dg dolu"
          id="install-ok"
          onClick={() => void kur().then(k => setKapandi(k))}
        >
          Ekle
        </button>
      )}
      <button
        type="button"
        className="x"
        id="install-x"
        aria-label="Kapat"
        onClick={() => {
          oneriKapat()
          setKapandi(true)
        }}
      >
        {IC.x}
      </button>
    </div>
  )
}
