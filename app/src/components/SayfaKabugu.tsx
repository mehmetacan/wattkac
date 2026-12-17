// Kampanyalar, Profilim ve Geri bildirim sayfalarının ortak kabuğu: üst çubuk, yardım penceresi, bölüm çubuğu.
import { useCallback, useState } from "react"
import type { MouseEvent, ReactNode } from "react"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { TipKutu } from "@/components/ipucu"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { U } from "@/components/simge"
import { SEMBOLLER } from "@/harita/semboller"

/** Yardım penceresindeki bir satır: simge, başlık, açıklama. */
export type RehberSatiri = { i: ReactNode; b: string; t: string }

/** Simgeyi yardım satırındaki kutusuyla döndürür. */
export const rehberIkonu = (id: string, sinif = "gline") => (
  <span className={sinif}>
    <U id={id} />
  </span>
)

const ALT_CUBUK: RehberSatiri[] = [
  { i: rehberIkonu("c-harita"), b: "Harita", t: "Yakınındaki şarj istasyonları ve fiyatları." },
  { i: rehberIkonu("c-etiket"), b: "Kampanyalar", t: "Banka kartı, şarj ağı ve uygulama kampanyaları." },
  { i: rehberIkonu("c-kisi"), b: "Profilim", t: "Kartlarını ve şarj uygulamalarını seç." },
]

function Rehber({ l }: { l: RehberSatiri[] }) {
  return (
    <ul className="guide">
      {l.map(x => (
        <li key={x.b}>
          <span className="gi">{x.i}</span>
          <span>
            <b>{x.b}</b>
            {x.t}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Tıklanan düğmeye odaklanıp (pencere kapanınca odak oraya döner) işlevi çağırır. */
export const odaklaVe = (f: () => void) => (e: MouseEvent<HTMLElement>) => {
  e.currentTarget.focus({ preventScroll: true })
  f()
}

function YardimPenceresi({ acik, kapat, rehber }: { acik: boolean; kapat: () => void; rehber: RehberSatiri[] }) {
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
      <div className="fs-h">
        <span>Bu ekranda ne var?</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b">
        <Rehber l={rehber} />
        <h3>Alt çubuk</h3>
        <Rehber l={ALT_CUBUK} />
      </div>
      <div className="fs-f">
        <button type="button" className="btn primary" id="gs-ok" onClick={kapat}>
          Tamam
        </button>
      </div>
    </Pencere>
  )
}

type Oz = {
  /** Bölüm çubuğunda seçili bölüm ("kamp", "profil"; yoksa boş). */
  bolum: string
  /** Ana bölgenin erişilebilir adı. */
  ad: string
  sinif: string
  rehber: RehberSatiri[]
  children: ReactNode
}

export function SayfaKabugu({ bolum, ad, sinif, rehber, children }: Oz) {
  const [yardim, setYardim] = useState(false)
  const kapat = useCallback(() => setYardim(false), [])
  return (
    <div className="min-h-full bg-background text-foreground">
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: SEMBOLLER }}
      />
      <UstCubuk
        sag={
          <button
            type="button"
            className="wk-ikon ml-auto"
            id="help"
            aria-label="Yardım: bu ekranda ne var?"
            title="Yardım"
            aria-haspopup="dialog"
            onClick={odaklaVe(() => setYardim(true))}
          >
            <span aria-hidden="true" className="text-lg font-extrabold">
              ?
            </span>
          </button>
        }
      />
      <BolumCubugu secili={bolum} />
      <main className={"view wrap " + sinif} aria-label={ad}>
        {children}
      </main>
      <YardimPenceresi acik={yardim} kapat={kapat} rehber={rehber} />
      <GeriBildirimKarti />
      <TipKutu />
    </div>
  )
}
