// Alt penceredeki liste: sıralama, yol üstünde yoldan çıkma uyarısı ve istasyon satırları.
import { memo, useSyncExternalStore } from "react"
import { CEVRE, logoMu } from "@/lib/cevre"
import { durum, durumDinle, durumSurumu } from "@/motor/durum"
import { M, motor, useHarita, veri } from "../cekirdek/depo"
import { cevreSec, mTemizle, siralamaSec, tumSec } from "../cekirdek/eylem"
import { dahaFazla, listeOgeleri } from "../cekirdek/liste"
import { mFiltreVar, odak } from "../cekirdek/suzme"
import type { Siralama } from "../cekirdek/tipler"
import { korAd, yolYenile } from "../cekirdek/yol"
import { IstasyonSatiri } from "./IstasyonSatiri"
import { AkimDugmeleri } from "./Ustler"

function siralamalar(yol: boolean): [Siralama, string][] {
  const P = motor.K.profil
  if (yol)
    return [
      ["yol", "Yol sırası"],
      ["ucuz", "En ucuz"],
    ]
  const kart: [Siralama, string][] =
    P.banka.length || P.uyg.length ? [["kamp", P.banka.length ? "Kartımla en ucuz" : "Uygulamamla en ucuz"]] : []
  return [["yakin", "En yakın"], ["ucuz", "En ucuz"], ...kart, ["guc", "En güçlü"], ["pahali", "En pahalı"]]
}

/** Yol üstünde yakındaki yer süzgeci (market, restoran, kafe, akaryakıt): araç satırının altında, yatay kayan çipler. */
const YOL_CEVRE = CEVRE.filter(([bit]) => bit !== 16 && bit !== 32 && bit !== 64)

function CevreCipleri() {
  const cevre = useHarita(() => M.f.cevre)
  return (
    <div className="sbcevre" role="group" aria-label="Yakınında">
      {YOL_CEVRE.map(([bit, simge, ad]) => (
        <button
          type="button"
          key={bit}
          className="chip"
          aria-pressed={!!(cevre & bit)}
          aria-label={`Yakınında ${ad}`}
          onClick={() => cevreSec(bit)}
        >
          {logoMu(simge) ? <span className={"zlg " + simge} aria-hidden="true" /> : simge} {ad.split(" ")[0]}
        </button>
      ))}
    </div>
  )
}

/** Liste araç satırı: solda akım (telefonda liste tam açıkken), sağda sıralama seçicisi; yol üstünde altında yakındaki yer çipleri. */
function SiralamaCubugu() {
  const { sort, yol } = useHarita(() => ({ sort: M.sort, yol: !!M.yol, p: motor.surum }))
  return (
    <div className="sortbar">
      <AkimDugmeleri />
      <select aria-label="Sırala" value={sort} onChange={e => siralamaSec(e.target.value as Siralama)}>
        {siralamalar(yol).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {yol && veri.cevreVar && <CevreCipleri />}
    </div>
  )
}

/** Yol üstünde yoldan çıkınca yenileme (alternatif güzergâhlar haritada seçilir). */
function YolDisari() {
  const disari = useHarita(() => !!M.yol?.disari)
  if (!disari) return null
  return (
    <div className="ydis" role="status">
      <span>Yoldan çıkmışsın gibi görünüyor.</span>
      <button type="button" className="btn" onClick={() => yolYenile()}>
        ↻ Yolu buradan yenile
      </button>
    </div>
  )
}

function bosMetin() {
  const y = M.yol
  // Yer kartı açıkken başlık ("0 istasyon · Ev çevresinde") yeterli; açıklama kalabalık etmesin
  if (!y && M.yer) return ""
  if (!y) return "Haritadaki alanda bu filtrelerle istasyon yok. Haritayı kaydır ya da uzaklaş."
  if ((y.bek || 0) > 0) return "Sapmalar hesaplanıyor…"
  return `Bu yolda sapması en fazla ${korAd(y.kor)} olan, bu filtrelere uyan istasyon yok. Sapma sınırını artırmayı ya da filtreleri azaltmayı dene.`
}

/** Liste boşsa açıklama ve çıkış yolları. */
function ListeBos() {
  const { metin, n, sz, temizle } = useHarita(() => ({
    metin: bosMetin(),
    n: M.filtered.length,
    sz: !!(M.f.kamp || M.f.q),
    temizle: mFiltreVar(),
  }))
  return (
    <>
      {metin && <p className="note">{metin}</p>}
      {sz && n > 0 && (
        <button type="button" className="btn more" onClick={() => odak(true)}>
          En yakın {n === 1 ? "istasyona" : "istasyonlara"} git
        </button>
      )}
      {temizle && (
        <button type="button" className="btn more" onClick={mTemizle}>
          Filtreleri temizle
        </button>
      )}
    </>
  )
}

/** Görünen satırlar; anlık durum gelince yalnızca durumu değişen satır yeniden çizilir. */
function Satirlar() {
  const x = useHarita(() => ({
    hesap: M.hesap,
    sel: M.sel,
    ucuz: M.ucuzId,
    kartli: M.sort === "kamp",
    yol: !!M.yol,
    shown: M.shown,
    group: M.group,
    view: M.view,
  }))
  useSyncExternalStore(durumDinle, durumSurumu)
  return listeOgeleri().map(s => (
    <IstasyonSatiri
      key={s.id}
      s={s}
      hesap={x.hesap}
      secili={s.id === x.sel}
      ucuz={s.id === x.ucuz}
      kartli={x.kartli}
      yol={x.yol}
      durum={durum(s) || ""}
    />
  ))
}

function DahaFazla() {
  const kalan = useHarita(() => M.view.length - M.shown)
  if (kalan <= 0) return null
  return (
    <button type="button" className="btn more" id="more" onClick={dahaFazla}>
      Daha fazla göster ({kalan})
    </button>
  )
}

function Tanimsiz() {
  const gizli = useHarita(() => (M.f.tum ? 0 : M.cnt?.unk || 0))
  if (!gizli) return null
  return (
    <button type="button" className="btn more" onClick={() => tumSec(true)}>
      Tanımsız {gizli} istasyonu da göster
    </button>
  )
}

function ListeIcerik() {
  const { grup, yuklendi, yol, bos } = useHarita(() => ({
    grup: !!M.group && listeOgeleri().length > 0,
    yuklendi: M.all.length > 0,
    yol: !!M.yol,
    bos: !M.view.length,
  }))
  if (grup) return <Satirlar />
  if (!yuklendi) return <p className="note">İstasyonlar yükleniyor…</p>
  return (
    <>
      <SiralamaCubugu />
      {yol && <YolDisari />}
      <Satirlar />
      <DahaFazla />
      {bos && <ListeBos />}
      <Tanimsiz />
    </>
  )
}

/** Alt pencerenin konumu değişince yeniden çizilmez; kendi seçtiği değerlere abonedir. */
export const Liste = memo(ListeIcerik)
