// Küçük alt pencereler: yol üstü menüsü, yol tarifi uygulaması seçimi, konumu kaydetme.
import { useState, type ReactNode } from "react"
import { KAY_IKON } from "@/components/YerSec"
import { KTUR, kayitliAdres, kayitliKaydet, kayitliOku, type KTur } from "@/lib/kayitliYer"
import { pretty } from "@/lib/metin"
import { an } from "@/lib/olay"
import { adresBul } from "@/lib/yerAra"
import { E, M, degisti, setMsg, useHarita } from "../cekirdek/depo"
import type { HIst } from "../cekirdek/tipler"
import { YOL_KOR } from "../cekirdek/yolHesap"
import { korAd, korSec, yolKaldir, yolYenile } from "../cekirdek/yol"
import { Pencere } from "@/components/Pencere"

/** Alt pencere kalıbı: arka plana dokununca kapanır (klavyede Esc pencerenin kendisinde). */
function Kart({ kapat, children }: { kapat: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" className="yol-bg" tabIndex={-1} aria-label="Kapat" onClick={kapat} />
      <div className="yol-k">{children}</div>
    </>
  )
}

const yumKapat = () => {
  M.yumAcik = false
  degisti()
}
/** Yol üstü: sapma sınırı, yolu yenileme ve rotayı kapatma. */
export function YolMenusu() {
  const { acik, ad, kor } = useHarita(() => ({
    acik: M.yumAcik && !!M.yol,
    ad: M.yol?.ad,
    kor: M.yolKor,
  }))
  return (
    <Pencere acik={acik} kapat={yumKapat} className="yol yum wk-yol" labelledby="yum-t">
      <Kart kapat={yumKapat}>
        <div className="yol-b" id="yum-t">
          {ad ? ad + " yolu" : ""}
        </div>
        <p className="ysh2">Yoldan en fazla sapma</p>
        <div className="ysk" id="yum-k" role="group" aria-label="Yoldan en fazla sapma">
          {YOL_KOR.map(m => (
            <button
              type="button"
              key={m}
              className="chip"
              aria-pressed={kor === m}
              onClick={() => {
                korSec(m, false)
                yumKapat()
              }}
            >
              {korAd(m)}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => yolYenile()}>
          ↻ Yolu buradan yenile
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            yumKapat()
            yolKaldir()
            E.mfOpen?.focus()
          }}
        >
          Rotayı kapat
        </button>
      </Kart>
    </Pencere>
  )
}

type Secenek = {
  ad: string
  renk: string
  simge: ReactNode
  url: string
  alt?: string
  k: string
}
const AppleSimge = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path
      d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"
      fill="#fff"
    />
  </svg>
)
/** Navigasyon uygulamaları; Android'de "geo:" bağlantısı telefondaki uygulamaları listeler. */
function secenekler(s: HIst): Secenek[] {
  const ll = `${s.lat},${s.lon}`
  const ua = navigator.userAgent
  const l: Secenek[] = [
    {
      ad: "Google Haritalar",
      renk: "#1A73E8",
      simge: "G",
      url: `https://www.google.com/maps/dir/?api=1&destination=${ll}`,
      k: "google",
    },
  ]
  if (/iPhone|iPad|iPod|Macintosh/i.test(ua))
    l.push({
      ad: "Apple Haritalar",
      renk: "#111827",
      simge: AppleSimge,
      url: `https://maps.apple.com/?daddr=${ll}&dirflg=d`,
      k: "apple",
    })
  l.push({
    ad: "Yandex Navigasyon",
    renk: "#FC3F1D",
    simge: "Y",
    url: `https://yandex.com.tr/maps/?rtext=~${ll}&rtt=auto`,
    k: "yandex",
  })
  if (/Android/i.test(ua))
    l.push({
      ad: "Diğer navigasyon uygulamaları",
      renk: "#0E7490",
      simge: "…",
      url: `geo:${ll}?q=${ll}(${encodeURIComponent(s.name || s.brand || "Şarj istasyonu")})`,
      alt: "Telefondaki uygulamalardan seç",
      k: "diger",
    })
  return l
}

const tarifKapat = () => {
  M.yolTarifiAcik = false
  degisti()
}
export function YolTarifi() {
  const { acik, s } = useHarita(() => ({
    acik: M.yolTarifiAcik,
    s: M.sel ? M.byId.get(M.sel) : undefined,
  }))
  return (
    <Pencere acik={acik && !!s} kapat={tarifKapat} className="yol wk-yol" labelledby="yol-t" ilkOdak="#yol-l a">
      <Kart kapat={tarifKapat}>
        <div className="yol-b" id="yol-t">
          Hangi uygulamayla gidelim?
        </div>
        <div id="yol-l">
          {s &&
            secenekler(s).map(x => (
              <a
                key={x.k}
                className="dir"
                href={x.url}
                {...(x.url.startsWith("geo:") ? {} : { target: "_blank", rel: "noopener" })}
                onClick={() => {
                  an("yol_tarifi", pretty(s.brand) || "markasız")
                  an("yol_uygulama", x.k)
                  setTimeout(tarifKapat, 0)
                }}
              >
                <i style={{ background: x.renk }} aria-hidden="true">
                  {x.simge}
                </i>
                <span>
                  {x.ad}
                  {x.alt && <small>{x.alt}</small>}
                </span>
              </a>
            ))}
        </div>
        <button type="button" className="btn yol-i" onClick={tarifKapat}>
          Vazgeç
        </button>
      </Kart>
    </Pencere>
  )
}

function KayitTurleri({ kaydet }: { kaydet: (t: KTur) => void }) {
  const var_ = kayitliOku()
  return KTUR.filter(t => t.tur !== "diger").map(t => {
    const Ik = KAY_IKON[t.tur]
    const eski = var_.some(x => x.tur === t.tur)
    return (
      <button key={t.tur} type="button" className="dir" onClick={() => kaydet(t.tur)}>
        <i aria-hidden="true">
          <Ik />
        </i>
        <span>
          {t.ad}
          {eski && <small>Kayıtlı {t.ad.toLocaleLowerCase("tr")} bu konumla değişir</small>}
        </span>
      </button>
    )
  })
}

/** Yeri kaydet (haritada boş bir yere basılı tutunca ya da sağ tıklayınca): Ev, İşyeri, Okul ya da adıyla başka bir yer. */
export function KonumKaydet() {
  const p = useHarita(() => M.kaydetAc)
  const [ad, setAd] = useState("")
  const kapat = () => {
    M.kaydetAc = null
    setAd("")
    degisti()
  }
  const kaydet = (tur: KTur) => {
    if (!p) return
    const k = kayitliKaydet(tur, { ...p, alt: "" }, ad)
    void adresBul(p).then(a => kayitliAdres(k, a))
    kapat()
    setMsg(`${k.ad} kaydedildi. Aramada ve rota planlarken en üstte çıkar.`)
  }
  return (
    <Pencere acik={!!p} kapat={kapat} className="yol wk-yol wk-kay" labelledby="kay-t" ilkOdak="#kay-l button">
      <Kart kapat={kapat}>
        <div className="yol-b" id="kay-t">
          Bu yeri kaydet
        </div>
        <div id="kay-l">
          <KayitTurleri kaydet={kaydet} />
          <form
            className="kay-d"
            onSubmit={e => {
              e.preventDefault()
              if (ad.trim()) kaydet("diger")
            }}
          >
            <input
              className="field"
              placeholder="Başka bir ad (ör. Annem)"
              aria-label="Başka bir adla kaydet"
              maxLength={40}
              value={ad}
              onChange={e => setAd(e.target.value)}
            />
            <button type="submit" className="btn primary" disabled={!ad.trim()}>
              Kaydet
            </button>
          </form>
        </div>
        <p className="kay-n">
          Yalnızca bu cihazda saklanır (adres OpenStreetMap üzerinden bulunur). Profilim → Kayıtlı yerlerim'den
          değiştirebilirsin.
        </p>
        <button type="button" className="btn yol-i" onClick={kapat}>
          Vazgeç
        </button>
      </Kart>
    </Pencere>
  )
}
