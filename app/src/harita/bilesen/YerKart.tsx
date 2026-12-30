// Aranan yer kartı (alt pencerenin başında, listenin dışında): Rota planla, Yol üstü istasyonlar ve sapma seçimi.
import { IC, U } from "@/components/simge"
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { M, useHarita } from "../cekirdek/depo"
import { rotaAc, rotaLink, yerKartKapat } from "../cekirdek/yer"
import { YOL_KOR } from "../cekirdek/yolHesap"
import { korAd, korSec, yolVazgec } from "../cekirdek/yol"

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

/** Hesaplanan yoldan da vazgeçilir. */
const kapat = () => {
  yolVazgec()
  yerKartKapat()
}

/** Aranan yer kartı. */
export function YerKart() {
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
        <button type="button" className="yx" aria-label="Yeri kapat" title="Kapat" onClick={kapat}>
          {IC.x}
        </button>
      </div>
      {korAc ? (
        <KorSecimi />
      ) : (
        <div className="yerk-d">
          <a className="btn primary yerk-r" href={rotaLink(y)}>
            <U id="c-rota" />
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
