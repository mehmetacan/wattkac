// "Diğer" penceresi: yakındaki öbür restoran ve kafe zincirleri (Starbucks ve Köfteci Yusuf listede kısayol olarak durur).
// Birden fazlası seçilebilir: en az birinin yakınındaki istasyonlar kalır. Sayılar haritadaki alan için.
import { KapatDugme, Pencere } from "@/components/Pencere"
import { adet } from "@/lib/bicim"
import { M, degisti, useHarita } from "../cekirdek/depo"
import { zincirSec, zincirTemizle } from "../cekirdek/eylem"
import { Goster } from "./FiltrePenceresi"
import { zincirGruplari, type ZincirSatiri } from "./filtreSecenek"

const kapat = () => {
  M.zincirAcik = false
  degisti()
}

function Grup({ baslik, l }: { baslik: string; l: ZincirSatiri[] }) {
  if (!l.length) return null
  return (
    <>
      <h3>{baslik}</h3>
      <div className="flist" role="group" aria-label={baslik}>
        {l.map(z => (
          <button
            type="button"
            className="frow"
            key={z.id}
            aria-pressed={z.secili}
            aria-label={`${z.ad}: ${adet(z.n)} istasyon`}
            onClick={() => zincirSec(z.id)}
          >
            <span className="fic" aria-hidden="true">
              {z.simge}
            </span>
            <span className="fad">{z.ad}</span>
            <span className="fn">{adet(z.n)}</span>
            <span className="fck" aria-hidden="true" />
          </button>
        ))}
      </div>
    </>
  )
}

function Icerik() {
  const g = useHarita(
    () => ({ ...zincirGruplari(), h: M.hesap }),
    (a, b) => a.h === b.h,
  )
  return (
    <>
      <div className="fs-h">
        <span>Restoran ve kafeler</span>
        <KapatDugme kapat={kapat} id="mzn-x" />
      </div>
      <div className="fs-b">
        <p className="fbos">
          Seçtiklerinden en az birinin yakınındaki (yaklaşık 250 m) istasyonlar kalır. Sayılar haritadaki alan için.
        </p>
        <Grup baslik="Restoranlar" l={g.restoran} />
        <Grup baslik="Kafeler" l={g.kafe} />
      </div>
      <div className="fs-f">
        <button type="button" className="btn" onClick={zincirTemizle}>
          Temizle
        </button>
        <Goster id="mzn-ok" tamam={kapat} />
      </div>
    </>
  )
}

export function ZincirPenceresi() {
  const acik = useHarita(() => M.zincirAcik)
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet mfs" label="Restoran ve kafeler" ilkOdak="#mzn-ok">
      {acik && <Icerik />}
    </Pencere>
  )
}
