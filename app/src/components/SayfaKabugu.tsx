// Kampanyalar, Profilim ve Geri bildirim sayfalarının ortak kabuğu: üst çubuk ve yardım penceresi.
import { useCallback, useState } from "react"
import type { MouseEvent, ReactNode } from "react"
import { UstCubuk } from "@/components/Kabuk"
import { YardimCercevesi } from "@/components/Pencere"
import { U } from "@/components/simge"
import { ProfilBaglantisi } from "@/profil/ProfilResmi"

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
  { i: rehberIkonu("c-hediye"), b: "Kampanyalar", t: "Banka kartı, şarj ağı ve uygulama kampanyaları." },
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
    <YardimCercevesi acik={acik} kapat={kapat}>
      <Rehber l={rehber} />
      <h3>Alt çubuk</h3>
      <Rehber l={ALT_CUBUK} />
    </YardimCercevesi>
  )
}

type Oz = {
  /** Ana bölgenin erişilebilir adı. */
  ad: string
  sinif: string
  rehber: RehberSatiri[]
  /** Üstteki geri bildirim düğmesi; geri bildirim sayfasının kendisinde yoktur. */
  geri?: boolean
  children: ReactNode
}

export function SayfaKabugu({ ad, sinif, rehber, geri = true, children }: Oz) {
  const [yardim, setYardim] = useState(false)
  const kapat = useCallback(() => setYardim(false), [])
  return (
    <div className="wk-sayfa bg-background text-foreground">
      <UstCubuk
        sag={
          <div className="ml-auto flex items-center">
            {geri && (
              <a href="/geri/" className="wk-ikon" aria-label="Geri bildirim gönder" title="Geri bildirim gönder">
                <U id="c-mesaj" />
              </a>
            )}
            <button
              type="button"
              className="wk-ikon"
              aria-label="Yardım: bu ekranda ne var?"
              title="Yardım"
              aria-haspopup="dialog"
              onClick={odaklaVe(() => setYardim(true))}
            >
              <span aria-hidden="true" className="text-lg font-extrabold">
                ?
              </span>
            </button>
            <ProfilBaglantisi sinif="wk-pfl" />
          </div>
        }
      />
      <div className="wk-govde">
        <main className={"view wrap " + sinif} aria-label={ad}>
          {children}
        </main>
      </div>
      <YardimPenceresi acik={yardim} kapat={kapat} rehber={rehber} />
    </div>
  )
}
