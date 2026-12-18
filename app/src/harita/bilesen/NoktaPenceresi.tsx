// "Seçilen nokta" penceresi: haritada basılı tutulan noktaya iğne düşer, buradan önce "Buraya git" ya da "Kaydet" seçilir.
// Gitmede rota planlama, yol üstü istasyonlar ve navigasyon uygulamaları; kaydetmede Ev, İşyeri, Okul ya da Diğer (adıyla).
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Bookmark, ChevronLeft, Navigation, PencilLine, Route } from "lucide-react"
import { Pencere, useAcilis } from "@/components/Pencere"
import { U } from "@/components/simge"
import { KAY_IKON } from "@/components/YerSec"
import { uzaklik } from "@/lib/bicim"
import { KTUR, kayitliAdres, kayitliKaydet, kayitliOku, type KTur } from "@/lib/kayitliYer"
import { mesafe, type Nokta } from "@/lib/konum"
import { an } from "@/lib/olay"
import { adresBul } from "@/lib/yerAra"
import { noktaKapat } from "../cekirdek/basiliTut"
import { M, setMsg, useHarita } from "../cekirdek/depo"
import type { Yer } from "../cekirdek/tipler"
import { rotaAc, rotaLink, yerAc } from "../cekirdek/yer"
import { NavUygulamalari } from "./Navigasyon"
import { Kart } from "./Pencereler"

type Adim = "ana" | "git" | "kaydet"

/** Noktanın adresi (OpenStreetMap / Photon); bulunana dek null, bulunamazsa boş. */
function useAdres(p: Nokta) {
  const [a, setA] = useState<string | null>(null)
  useEffect(() => {
    const ac = new AbortController()
    void adresBul(p, ac.signal).then(x => {
      if (!ac.signal.aborted) setA(x)
    })
    return () => ac.abort()
  }, [p])
  return a
}

/** Adresin ilk parçası başlık, kalanı alt satır olur. */
function yerOlarak(p: Nokta, adres: string | null): Yer {
  const [ad, ...alt] = (adres || "").split(", ")
  return { ad: ad || "Seçilen nokta", alt: alt.join(", "), lat: p.lat, lon: p.lon }
}

function Baslik({ p, adres }: { p: Nokta; adres: string | null }) {
  const me = useHarita(() => M.me)
  const alt = [adres ?? "Adres bulunuyor…", me ? `${uzaklik(mesafe(me, p))} uzakta` : ""].filter(Boolean).join(" · ")
  return (
    <div className="nk-h">
      <span className="yi" aria-hidden="true">
        <U id="c-pin" />
      </span>
      <span className="mt">
        <b id="nk-t">Seçilen nokta</b>
        <small>{alt}</small>
      </span>
    </div>
  )
}

function Satir({ ikon, ad, alt, ...oz }: { ikon: ReactNode; ad: string; alt?: string; onClick: () => void }) {
  return (
    <button type="button" className="dir" {...oz}>
      <i aria-hidden="true">{ikon}</i>
      <span>
        {ad}
        {alt && <small>{alt}</small>}
      </span>
    </button>
  )
}

const Geri = ({ git }: { git: () => void }) => (
  <button type="button" className="btn yol-i nk-geri" onClick={git}>
    <ChevronLeft aria-hidden="true" />
    Geri
  </button>
)

function Gitme({ y, geri }: { y: Yer; geri: () => void }) {
  const yolUstu = () => {
    noktaKapat()
    yerAc(y)
    rotaAc()
  }
  return (
    <>
      <p className="nk-a">Nasıl gidelim?</p>
      <div className="nk-l">
        <a className="dir" href={rotaLink(y)} onClick={() => an("nokta_git", "rota")}>
          <i aria-hidden="true">
            <Route />
          </i>
          <span>
            Rota planla<small>Aracına göre şarj duraklarıyla</small>
          </span>
        </a>
        <Satir
          ikon={<U id="s-yol" />}
          ad="Yol üstü istasyonlar"
          alt="Oraya giden yoldaki istasyonlar"
          onClick={yolUstu}
        />
        <NavUygulamalari
          hedef={y}
          secildi={k => {
            an("nokta_git", k)
            setTimeout(noktaKapat, 0)
          }}
        />
      </div>
      <Geri git={geri} />
    </>
  )
}

function DigerAd({ kaydet }: { kaydet: (ad: string) => void }) {
  const [ad, setAd] = useState("")
  const kutu = useRef<HTMLInputElement>(null)
  // "Diğer"e dokununca ad kutusu odaklanır (kişinin kendi eylemi; sayfa açılışında değil)
  useEffect(() => kutu.current?.focus(), [])
  return (
    <form
      className="kay-d"
      onSubmit={e => {
        e.preventDefault()
        if (ad.trim()) kaydet(ad)
      }}
    >
      <input
        className="field"
        placeholder="Yerin adı (ör. Annem)"
        aria-label="Yerin adı"
        maxLength={40}
        ref={kutu}
        value={ad}
        onChange={e => setAd(e.target.value)}
      />
      <button type="submit" className="btn primary" disabled={!ad.trim()}>
        Kaydet
      </button>
    </form>
  )
}

function Kaydetme({ kaydet, geri }: { kaydet: (t: KTur, ad?: string) => void; geri: () => void }) {
  const [diger, setDiger] = useState(false)
  const var_ = kayitliOku()
  return (
    <>
      <p className="nk-a">Nasıl kaydedelim?</p>
      <div className="nk-l">
        {KTUR.filter(t => t.tur !== "diger").map(t => {
          const Ik = KAY_IKON[t.tur]
          const eski = var_.some(x => x.tur === t.tur)
          const alt = eski ? `Kayıtlı ${t.ad.toLocaleLowerCase("tr")} bu noktayla değişir` : undefined
          return <Satir key={t.tur} ikon={<Ik />} ad={t.ad} alt={alt} onClick={() => kaydet(t.tur)} />
        })}
        {diger ? (
          <DigerAd kaydet={ad => kaydet("diger", ad)} />
        ) : (
          <Satir ikon={<PencilLine />} ad="Diğer" alt="Adını sen yaz" onClick={() => setDiger(true)} />
        )}
      </div>
      <p className="kay-n">Yalnızca bu cihazda saklanır. Profilim → Kayıtlı yerlerim'den değiştirebilirsin.</p>
      <Geri git={geri} />
    </>
  )
}

function Icerik({ p }: { p: Nokta }) {
  const [adim, setAdim] = useState<Adim>("ana")
  const adres = useAdres(p)
  const y = yerOlarak(p, adres)
  const kaydet = (tur: KTur, ad?: string) => {
    const k = kayitliKaydet(tur, { ...p, alt: adres ?? "" }, ad)
    if (adres === null) void adresBul(p).then(a => kayitliAdres(k, a))
    noktaKapat()
    setMsg(`${k.ad} kaydedildi. Haritada görünür; aramada ve rota planlarken en üstte çıkar.`)
  }
  return (
    <>
      <Baslik p={p} adres={adres} />
      {adim === "ana" && (
        <div className="nk-s" id="nk-s">
          <button type="button" className="btn primary nk-b" onClick={() => setAdim("git")}>
            <Navigation aria-hidden="true" />
            Buraya git
          </button>
          <button type="button" className="btn nk-b" onClick={() => setAdim("kaydet")}>
            <Bookmark aria-hidden="true" />
            Kaydet
          </button>
        </div>
      )}
      {adim === "git" && <Gitme y={y} geri={() => setAdim("ana")} />}
      {adim === "kaydet" && <Kaydetme kaydet={kaydet} geri={() => setAdim("ana")} />}
      {adim === "ana" && (
        <button type="button" className="btn yol-i" onClick={noktaKapat}>
          Vazgeç
        </button>
      )}
    </>
  )
}

/** Haritada basılı tutulan nokta: buraya git ya da kaydet. */
export function NoktaPenceresi() {
  const nokta = useHarita(() => M.nokta)
  const { son, n } = useAcilis(nokta)
  return (
    <Pencere acik={!!nokta} kapat={noktaKapat} className="yol wk-yol wk-nk" labelledby="nk-t" ilkOdak="#nk-s button">
      <Kart kapat={noktaKapat}>{son && <Icerik key={n} p={son} />}</Kart>
    </Pencere>
  )
}
