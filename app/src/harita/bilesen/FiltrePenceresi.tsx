// Uygulama penceresi: haritadaki alanda geçen şarj uygulamaları ve ağları (birden fazlası seçilebilir), altta tanımsız istasyonlar.
// Sayılar bağlantılıdır (bkz. cekirdek/suzme.ts). İçerik yalnızca pencere açıkken çizilir.
import { useEffect, useRef } from "react"
import { TipDugme, closeTip } from "@/components/ipucu"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { IC } from "@/components/simge"
import { AnahtarKutusu } from "@/components/yerli"
import { adet } from "@/lib/bicim"
import { M, degisti, useHarita } from "../cekirdek/depo"
import { tumSec, uygTemizle } from "../cekirdek/eylem"
import { UygulamaArama } from "./UygulamaArama"
import { uygSatirlari } from "./filtreSecenek"

const Bilgi = ({ metin, ad }: { metin: string; ad: string }) => (
  <TipDugme cls="ibtn" tip={metin} label={ad + " hakkında bilgi"}>
    {IC.bilgi}
  </TipDugme>
)

function Uygulamalar() {
  const { l, ara } = useHarita(
    () => ({ l: uygSatirlari(), ara: M.mbAra, h: M.hesap, q: M.mbq }),
    (a, b) => a.h === b.h && a.q === b.q && a.ara === b.ara,
  )
  return (
    <>
      <div className="flist" role="group" aria-label="Uygulamalar" hidden={!l.length}>
        {l.map(u => (
          <button
            type="button"
            className="frow"
            key={u.id}
            aria-pressed={u.secili}
            aria-label={`${u.ad}: ${adet(u.n)} istasyon`}
            onClick={() => u.sec(u.id)}
          >
            <span className="fic">
              {u.renk ? <span className="bdot" style={{ "--bg-b": u.renk } as React.CSSProperties} /> : IC.uygulama}
            </span>
            <span className="fad">{u.ad}</span>
            <span className="fn">{adet(u.n)}</span>
            <span className="fck" aria-hidden="true" />
          </button>
        ))}
      </div>
      {!l.length && <p className="fbos">Bu alanda uygun uygulama yok. Haritayı uzaklaştırıp tekrar dene.</p>}
      {ara && <div className="mbq-bos" aria-hidden="true" />}
    </>
  )
}

function Tanimsiz() {
  const tum = useHarita(() => M.f.tum)
  return (
    <div className="flist ftek">
      <div className="frow tg">
        <label className="fad" htmlFor="m-tum">
          Tanımsız istasyonları göster
        </label>
        <Bilgi
          metin="Markası bilinmeyen ya da tanınmayan istasyonlar varsayılan olarak gizlenir."
          ad="Tanımsız istasyonlar"
        />
        <AnahtarKutusu className="sw" id="m-tum" deger={tum} degis={tumSec} />
      </div>
    </div>
  )
}

const kapat = () => {
  M.filtreAcik = false
  degisti()
}

/** Pencereyi kapatıp sonucu gösteren düğme (zincir penceresi de kullanır). */
export function Goster({ id, tamam }: { id: string; tamam: () => void }) {
  const n = useHarita(() => (M.f.kamp || M.f.q ? M.filtered.length : M.view.length))
  return (
    <button type="button" className="btn primary" id={id} onClick={tamam}>
      {adet(n)} istasyonu göster
    </button>
  )
}

function Icerik() {
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (kutu.current) kutu.current.scrollTop = 0
  }, [])
  return (
    <>
      <div className="fs-h">
        <span>
          Uygulama
          <Bilgi
            metin="Seçtiğin uygulamalardan en az biriyle şarj edebildiğin istasyonlar kalır. Rotawatt gibi uygulamalar birçok ağda geçer; ağ uygulamaları kendi ağında ve anlaşmalı ağlarda. Sayılar haritadaki alan için."
            ad="Uygulama"
          />
        </span>
        <KapatDugme kapat={kapat} id="mfs-x" />
      </div>
      <div className="fs-b" id="mfs-b" ref={kutu} onScroll={() => closeTip()}>
        <UygulamaArama kutu={kutu} />
        <Uygulamalar />
        <Tanimsiz />
      </div>
      <div className="fs-f">
        <button type="button" className="btn" id="mfs-clear" onClick={uygTemizle}>
          Temizle
        </button>
        <Goster id="mfs-ok" tamam={kapat} />
      </div>
    </>
  )
}

export function FiltrePenceresi() {
  const { acik, ara } = useHarita(() => ({ acik: M.filtreAcik, ara: M.mbAra }))
  return (
    <Pencere
      acik={acik}
      kapat={kapat}
      className={"fsheet mfs" + (ara ? " ara" : "")}
      label="Uygulama"
      ilkOdak="#mfs-ok"
    >
      {acik && <Icerik />}
    </Pencere>
  )
}
