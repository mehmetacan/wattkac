// Alt penceredeki liste: aranan yer kartı, sıralama, yol üstü seçenekleri ve istasyon satırları.
import { Route } from "lucide-react"
import { memo, useSyncExternalStore } from "react"
import { IC, U } from "@/components/simge"
import { adet, uzaklik } from "@/lib/bicim"
import { CEVRE, logoMu } from "@/lib/cevre"
import { mesafe } from "@/lib/konum"
import { durum, durumDinle, durumSurumu } from "@/motor/durum"
import { M, motor, useHarita, veri } from "../cekirdek/depo"
import { cevreSec, mTemizle, siralamaSec, tumSec } from "../cekirdek/eylem"
import { dahaFazla, listeOgeleri } from "../cekirdek/liste"
import { mFiltreVar, odak } from "../cekirdek/suzme"
import type { Siralama, Yer } from "../cekirdek/tipler"
import { rotaAc, yerKartKapat } from "../cekirdek/yer"
import { YOL_KOR } from "../cekirdek/yolHesap"
import { korAd, korSec, sureAd, yolAltSec, yolYenile } from "../cekirdek/yol"
import { IstasyonSatiri } from "./IstasyonSatiri"

/** Rota planlama sayfasının bağlantısı: varış bu yer. */
const rotaLink = (y: Yer) =>
  "/rota/#" +
  new URLSearchParams({
    b: `${y.lat.toFixed(5)},${y.lon.toFixed(5)}`,
    bad: y.ad,
    ...(y.tur ? { btur: y.tur } : {}),
  })

function KorSecimi() {
  const kor = useHarita(() => M.yolKor)
  return (
    <>
      <p className="ysh2" id="yk-kh">
        Yoldan en fazla ne kadar sapabilirsin?
      </p>
      <div className="ysk" role="group" aria-labelledby="yk-kh">
        {YOL_KOR.map(m => (
          <button type="button" key={m} className="chip" aria-pressed={kor === m} onClick={() => korSec(m, true)}>
            {korAd(m)}
          </button>
        ))}
      </div>
    </>
  )
}

/** Listenin üstündeki aranan yer kartı. */
function YerKart() {
  const { y, me, korAc, msg } = useHarita(() => ({
    y: M.yer,
    me: M.me,
    korAc: M.korAc,
    msg: M.yerMsg,
  }))
  if (!y) return null
  const alt = [y.tur, y.alt, me ? `${uzaklik(mesafe(me, y))} uzakta` : ""].filter(Boolean).join(" · ")
  return (
    <div className="yerk">
      <div className="yerk-h">
        <span className="yi" aria-hidden="true">
          <U id="c-pin" />
        </span>
        <span className="mt">
          <b>{y.ad}</b>
          {alt && <small>{alt}</small>}
        </span>
        <button type="button" className="yx" aria-label="Yeri kapat" title="Kapat" onClick={yerKartKapat}>
          {IC.x}
        </button>
      </div>
      {korAc ? (
        <KorSecimi />
      ) : (
        <div className="yerk-d">
          <a className="btn primary yerk-r" href={rotaLink(y)}>
            <Route aria-hidden="true" />
            Rota planla
          </a>
          <button type="button" className="btn yerk-r" onClick={rotaAc}>
            <U id="s-yol" />
            Yol üstü istasyonlar
          </button>
        </div>
      )}
      <p className={"ysm" + (msg?.bad ? " bad" : "")} id="yk-m" role="status">
        {msg?.t || ""}
      </p>
    </div>
  )
}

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
/** Yol üstünde süzülebilen yakın yerler (market, restoran, kafe, akaryakıt). */
const YOL_CEVRE = CEVRE.filter(([bit]) => bit !== 16 && bit !== 32 && bit !== 64)

/** Sıralama çipleri; yol üstünde aynı satırda yakınındaki yer süzgeci. */
function SiralamaCubugu() {
  const { sort, yol, cevre } = useHarita(() => ({
    sort: M.sort,
    yol: !!M.yol,
    cevre: M.f.cevre,
    p: motor.surum,
  }))
  return (
    <div className="sortbar" role="group" aria-label="Sırala">
      {siralamalar(yol).map(([v, l]) => (
        <button type="button" key={v} className="chip" aria-pressed={sort === v} onClick={() => siralamaSec(v)}>
          {l}
        </button>
      ))}
      {yol && veri.cevreVar && <span className="sbay" aria-hidden="true" />}
      {yol &&
        veri.cevreVar &&
        YOL_CEVRE.map(([bit, simge, ad]) => (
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

/** Yol üstünde güzergâh seçenekleri ve yoldan çıkınca yenileme. */
function YolSecenekleri() {
  const { alt, ai, disari } = useHarita(() => ({
    alt: M.yol?.alt,
    ai: M.yol?.ai,
    disari: !!M.yol?.disari,
  }))
  return (
    <>
      {alt && (
        <div className="cvchips yalt" role="group" aria-label="Güzergâh">
          {alt.map((a, i) => (
            <button
              type="button"
              key={`${a.ad}|${a.km}`}
              className="chip"
              aria-pressed={ai === i}
              onClick={() => yolAltSec(i)}
            >
              {a.ad}{" "}
              <small>
                {adet(a.km)} km · {sureAd(a.dk)}
              </small>
            </button>
          ))}
        </div>
      )}
      {disari && (
        <div className="ydis" role="status">
          <span>Yoldan çıkmışsın gibi görünüyor.</span>
          <button type="button" className="btn" onClick={() => yolYenile()}>
            ↻ Yolu buradan yenile
          </button>
        </div>
      )}
    </>
  )
}

function bosMetin() {
  const y = M.yol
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
      <p className="note">{metin}</p>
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
      <YerKart />
      <SiralamaCubugu />
      {yol && <YolSecenekleri />}
      <Satirlar />
      <DahaFazla />
      {bos && <ListeBos />}
      <Tanimsiz />
      <div className="credit">Veri: EPDK, ağların resmi haritaları, © OpenStreetMap, © Open Charge Map</div>
    </>
  )
}

/** Alt pencerenin konumu değişince yeniden çizilmez; kendi seçtiği değerlere abonedir. */
export const Liste = memo(ListeIcerik)
