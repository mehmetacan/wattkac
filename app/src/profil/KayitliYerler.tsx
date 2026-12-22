// Profilim → Kayıtlı yerlerim: Ev, İşyeri, Okul ve adı verilen diğer yerler. Rota ve harita aramasında en üstte çıkar.
// Yalnızca bu cihazda saklanır (lib/kayitliYer).
import { useState } from "react"
import { YerSec, KAY_IKON } from "@/components/YerSec"
import { KTUR, kayitliAdres, kayitliKaydet, kayitliSil, useKayitli, type KTur } from "@/lib/kayitliYer"
import { adresBul } from "@/lib/yerAra"
import type { Yer } from "@/motor/veri"
import { U } from "@/components/simge"
import { Bilgi, type Mesaj } from "./ortak"

const altYaz = (y: Yer) => [y.ad, y.alt].filter(Boolean).join(", ")

function ikon(tur: KTur) {
  const Ik = KAY_IKON[tur]
  return <Ik className="size-5 shrink-0 text-gold" aria-hidden="true" />
}

/** Yer seçilince kaydeder; "Konumum" seçildiyse (y null) o anki konum kaydedilir, adresi sonradan bulunur. */
type Hedef = { tur: KTur; isim?: string; mesaj: Mesaj; sonra?: () => void }
function kaydet({ tur, isim, mesaj, sonra }: Hedef, y: Yer | null) {
  const bitti = (k: { ad: string }) => {
    mesaj(`${k.ad} kaydedildi.`)
    sonra?.()
  }
  if (y) return bitti(kayitliKaydet(tur, { lat: y.lat, lon: y.lon, alt: altYaz(y) }, isim))
  if (!navigator.geolocation) return mesaj("Bu tarayıcı konum vermiyor; adresi yazarak seç.", true)
  navigator.geolocation.getCurrentPosition(
    p => {
      const n = { lat: p.coords.latitude, lon: p.coords.longitude }
      const k = kayitliKaydet(tur, { ...n, alt: "" }, isim)
      bitti(k)
      void adresBul(n).then(a => kayitliAdres(k, a))
    },
    () => mesaj("Konum alınamadı; adresi yazarak seç.", true),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  )
}

type SatirOz = {
  tur: KTur
  baslik: string
  kayit?: { id: string; ad: string; alt?: string; lat: number; lon: number }
  yerTutucu: string
  sec: (y: Yer | null) => void
  mesaj: Mesaj
}

function YerSatiri({ tur, baslik, kayit, yerTutucu, sec, mesaj }: SatirOz) {
  return (
    <div className="ky-s">
      <YerSec
        nokta="son"
        baslik={baslik}
        ikon={ikon(tur)}
        kayitli={false}
        konumSec
        yerler={[]}
        yerTutucu={yerTutucu}
        deger={kayit ? { ad: `${baslik} · ${kayit.alt || "Kayıtlı konum"}`, lat: kayit.lat, lon: kayit.lon } : null}
        sec={sec}
        temizle={
          kayit
            ? () => {
                kayitliSil(kayit.id)
                mesaj(`${baslik} silindi.`)
              }
            : undefined
        }
      />
    </div>
  )
}

/** Yeni "diğer" yer: önce ad yazılır, sonra yeri seçilir. */
function YeniYer({ mesaj }: { mesaj: Mesaj }) {
  const [ad, setAd] = useState("")
  const isim = ad.trim()
  return (
    <div className="ky-s ky-yeni">
      <input
        className="field"
        id="ky-ad"
        placeholder="Başka yer: ad (ör. Annem)"
        aria-label="Kaydedilecek yerin adı"
        maxLength={40}
        value={ad}
        onChange={e => setAd(e.target.value)}
      />
      {isim && (
        <YerSec
          nokta="son"
          baslik={isim}
          ikon={ikon("diger")}
          kayitli={false}
          konumSec
          yerler={[]}
          yerTutucu="Yerini seç"
          deger={null}
          sec={y => kaydet({ tur: "diger", isim, mesaj, sonra: () => setAd("") }, y)}
        />
      )}
    </div>
  )
}

export function KayitliYerler({ mesaj }: { mesaj: Mesaj }) {
  const kay = useKayitli()
  return (
    <div className="sec" id="p-yerler">
      <div className="ph">
        <span className="pi">
          <U id="c-pin" />
        </span>
        <h2>Kayıtlı yerlerim</h2>
        <Bilgi
          tip="Rota planlarken ve haritada ararken en üstte çıkar. Haritada boş bir yere basılı tutarak da kaydedebilirsin. Yalnızca bu cihazda saklanır; hesabına ya da WattKaç sunucusuna gönderilmez. Konumla kaydedilen yerin adresi OpenStreetMap (Photon) üzerinden bulunur."
          label="Kayıtlı yerlerim hakkında"
        />
      </div>
      <div className="ky-l">
        {KTUR.filter(t => t.tur !== "diger").map(t => (
          <YerSatiri
            key={t.tur}
            tur={t.tur}
            baslik={t.ad}
            kayit={kay.find(x => x.tur === t.tur)}
            yerTutucu={`${t.ad} ekle`}
            sec={y => kaydet({ tur: t.tur, mesaj }, y)}
            mesaj={mesaj}
          />
        ))}
        {kay
          .filter(k => k.tur === "diger")
          .map(k => (
            <YerSatiri
              key={k.id}
              tur="diger"
              baslik={k.ad}
              kayit={k}
              yerTutucu=""
              sec={y => kaydet({ tur: "diger", isim: k.ad, mesaj }, y)}
              mesaj={mesaj}
            />
          ))}
        <YeniYer mesaj={mesaj} />
      </div>
    </div>
  )
}
