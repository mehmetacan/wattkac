// Profilim → Kayıtlı yerlerim: Ev, İşyeri, Okul ve adı verilen diğer yerler. Rota ve harita aramasında en üstte çıkar.
// Yalnızca bu cihazda saklanır (lib/kayitliYer).
import { useState } from "react"
import { YerSec, KAY_IKON } from "@/components/YerSec"
import { KTUR, kayitliAdres, kayitliKaydet, kayitliSil, useKayitli, type KTur } from "@/lib/kayitliYer"
import { adresBul } from "@/lib/yerAra"
import type { Yer } from "@/motor/veri"
import { U } from "@/components/simge"

const altYaz = (y: Yer) => [y.ad, y.alt].filter(Boolean).join(", ")

export function KayitliYerler({ mesaj }: { mesaj: (t: string, bad?: boolean) => void }) {
  const kay = useKayitli(),
    [ad, setAd] = useState("")
  // "Konumum" seçilirse o anki konum kaydedilir
  const kaydet = (tur: KTur, y: Yer | null, isim?: string) => {
    const ok = (lat: number, lon: number, alt: string) => {
      const k = kayitliKaydet(tur, { lat, lon, alt }, isim)
      mesaj(`${k.ad} kaydedildi.`)
      if (tur === "diger") setAd("")
    }
    if (y) return ok(y.lat, y.lon, altYaz(y))
    if (!navigator.geolocation) return mesaj("Bu tarayıcı konum vermiyor; adresi yazarak seç.", true)
    navigator.geolocation.getCurrentPosition(
      p => {
        const n = { lat: p.coords.latitude, lon: p.coords.longitude }
        const k = kayitliKaydet(tur, { ...n, alt: "" }, isim)
        mesaj(`${k.ad} kaydedildi.`)
        if (tur === "diger") setAd("")
        adresBul(n).then(a => kayitliAdres(k, a))
      },
      () => mesaj("Konum alınamadı; adresi yazarak seç.", true),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }
  const ikon = (tur: KTur) => {
    const Ik = KAY_IKON[tur]
    return <Ik className="size-5 shrink-0 text-gold" aria-hidden="true" />
  }
  const diger = kay.filter(k => k.tur === "diger")
  return (
    <div className="sec" id="p-yerler">
      <div className="ph">
        <span className="pi">
          <U id="c-pin" />
        </span>
        <h2>Kayıtlı yerlerim</h2>
      </div>
      <p className="ky-not">
        Rota planlarken ve haritada ararken en üstte çıkar. Haritada konum noktana dokunarak da kaydedebilirsin.
        Yalnızca bu cihazda saklanır; hesabına ya da WattKaç sunucusuna gönderilmez. Konumla kaydedilen yerin adresi
        OpenStreetMap (Photon) üzerinden bulunur.
      </p>
      <div className="ky-l">
        {KTUR.filter(t => t.tur !== "diger").map(t => {
          const k = kay.find(x => x.tur === t.tur)
          return (
            <div className="ky-s" key={t.tur}>
              <YerSec
                nokta="son"
                baslik={t.ad}
                ikon={ikon(t.tur)}
                kayitli={false}
                konumSec
                yerler={[]}
                yerTutucu={`${t.ad} ekle`}
                deger={
                  k
                    ? {
                        ad: `${t.ad} · ${k.alt || "Kayıtlı konum"}`,
                        lat: k.lat,
                        lon: k.lon,
                      }
                    : null
                }
                sec={y => kaydet(t.tur, y)}
                temizle={
                  k
                    ? () => {
                        kayitliSil(k.id)
                        mesaj(`${t.ad} silindi.`)
                      }
                    : undefined
                }
              />
            </div>
          )
        })}
        {diger.map(k => (
          <div className="ky-s" key={k.id}>
            <YerSec
              nokta="son"
              baslik={k.ad}
              ikon={ikon("diger")}
              kayitli={false}
              konumSec
              yerler={[]}
              yerTutucu=""
              deger={{
                ad: `${k.ad} · ${k.alt || "Kayıtlı konum"}`,
                lat: k.lat,
                lon: k.lon,
              }}
              sec={y => kaydet("diger", y, k.ad)}
              temizle={() => {
                kayitliSil(k.id)
                mesaj(`${k.ad} silindi.`)
              }}
            />
          </div>
        ))}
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
          {ad.trim() && (
            <YerSec
              nokta="son"
              baslik={ad.trim()}
              ikon={ikon("diger")}
              kayitli={false}
              konumSec
              yerler={[]}
              yerTutucu="Yerini seç"
              deger={null}
              sec={y => kaydet("diger", y, ad.trim())}
            />
          )}
        </div>
      </div>
    </div>
  )
}
