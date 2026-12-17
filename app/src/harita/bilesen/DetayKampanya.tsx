// İstasyon detayındaki kampanyalar: "Şarj uygulamasıyla" (ağın kendi indirimleri ve uygulama kampanyaları)
// ve "Banka kartıyla" (kartlı uygulama kampanyaları ve banka kampanyaları).
import { TipDugme } from "@/components/ipucu"
import { IC } from "@/components/simge"
import { sayi } from "@/lib/bicim"
import { safeUrl } from "@/lib/metin"
import { an } from "@/lib/olay"
import { campRate, gunOk, gunTxt, modeOk, sabitFiyat, saatli, type Kamp } from "@/motor/kampanya"
import { motor } from "../cekirdek/depo"
import { gruplar } from "../cekirdek/detay"
import { kampId, kisaDeger } from "../cekirdek/kampanya"
import type { HIst } from "../cekirdek/tipler"
import { kisaAd } from "./detayMetin"

const Resmi = ({ c }: { c: Kamp }) => (
  <p>
    <a href={safeUrl(c.link)} target="_blank" rel="noopener nofollow" onClick={() => an("kampanya", c.kurum)}>
      Resmi sayfa ↗
    </a>
  </p>
)

const enIyi = (l: Kamp[]) => l.toSorted((a, b) => (campRate(b) || 0) - (campRate(a) || 0))[0]
const Fazla = ({ l }: { l: Kamp[] }) =>
  l.length > 1 ? (
    <>
      {" "}
      <small>+{l.length - 1}</small>
    </>
  ) : null

/** Ağın kendi indirimiyle fiyat: sabit fiyat ya da oran; oran öteki akımdaysa o akımın fiyatına uygulanır. */
function agFiyati(s: HIst, c: Kamp) {
  const K = motor.K
  const sabit = s.price ? sabitFiyat(c, s.price.kind) : null
  if (sabit) return `${sayi(sabit)} TL/kWh`
  const r = campRate(c)
  const taban = modeOk(c, s) ? s.price : K.stationPrice(s, s.mode === "dc" ? "ac" : "dc")
  return r && taban ? `${sayi(taban.v * (1 - r))} TL/kWh` : c.big
}

function AgSatir({ s, c }: { s: HIst; c: Kamp }) {
  return (
    <TipDugme cls="nl" tip={c.det || ""} link={c.link} kk={c.kurum}>
      <span className="nk">
        {saatli(c) && (
          <span className="nsa" aria-label="Saat bazlı">
            {IC.saat}
          </span>
        )}
        {kisaAd(c)}
      </span>
      <span className="nv">{agFiyati(s, c)}</span>
      <span className="ni" aria-hidden="true">
        {IC.bilgi}
      </span>
    </TipDugme>
  )
}

function KartTeklifi({ s, c }: { s: HIst; c: Kamp }) {
  const r = campRate(c)
  const k = r && s.price ? motor.K.cardPrice(s, c, r) : null
  return (
    <div className="of">
      <b>{kisaDeger(c)}</b> <span className="det">{c.det}</span>
      {k && (
        <div
          className="eff"
          title={
            k.ek
              ? "Şarj ağının indirimli fiyatına kart indirimi uygulanarak"
              : "Liste fiyatına kart indirimi uygulanarak"
          }
        >
          ≈ {sayi(k.v)} TL/kWh
        </div>
      )}
      <Resmi c={c} />
    </div>
  )
}

/** Uygulama kampanyasının koşulu: kart ve geçerli olduğu günler. */
function uygKosulu(c: Kamp, bugun: boolean) {
  const gun = gunTxt(c)
  return [
    c.kart ? `${motor.K.bankName(c.kart)} kartıyla` : "",
    gun ? `${gun} · bugün geçerli${bugun ? "" : " değil"}` : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

function UygTeklifi({ s, c }: { s: HIst; c: Kamp }) {
  const bugun = gunOk(c)
  const r = campRate(c)
  const k = bugun && r && s.price ? motor.K.appPrice(s, c, r) : null
  const kosul = uygKosulu(c, bugun)
  return (
    <div className="of">
      <b>{kisaDeger(c)}</b> <span className="det">{c.det}</span>
      {kosul && <p className="gn">{kosul}</p>}
      {k && (
        <div
          className="eff"
          title={
            k.ek
              ? "Şarj ağının indirimli fiyatına uygulama indirimi uygulanarak"
              : "Liste fiyatına uygulama indirimi uygulanarak"
          }
        >
          Uygulamayla ≈ {sayi(k.v)} TL/kWh
        </div>
      )}
      {c.join && <p className="how">{c.join}</p>}
      <Resmi c={c} />
    </div>
  )
}

function BankaSatir({ s, l, benim }: { s: HIst; l: Kamp[]; benim: boolean }) {
  return (
    <details className={"cmp " + (benim ? "mine" : "")}>
      <summary>
        <span className="cn">
          {l[0].kurum}
          {benim && (
            <>
              {" "}
              <i>kartın</i>
            </>
          )}
        </span>
        <span className="cr">
          {kisaDeger(enIyi(l))}
          <Fazla l={l} />
        </span>
        <span className="ch" aria-hidden="true">
          ›
        </span>
      </summary>
      <div className="cb">
        {l.map(c => (
          <KartTeklifi key={kampId(c)} s={s} c={c} />
        ))}
      </div>
    </details>
  )
}

function benimEtiketi(l: Kamp[]) {
  const P = motor.K.profil
  if (l.some(c => P.uyg.includes(c.kid))) return "uygulaman"
  if (l.some(c => c.kart && P.banka.includes(c.kart))) return "kartın"
  return ""
}

function UygSatir({ s, l }: { s: HIst; l: Kamp[] }) {
  const best = l.toSorted((a, b) => +gunOk(b) - +gunOk(a) || (campRate(b) || 0) - (campRate(a) || 0))[0]
  const benim = benimEtiketi(l)
  const deger = (gunOk(best) ? "" : gunTxt(best) + " ") + kisaDeger(best)
  const kart = l.find(c => c.kart)?.kart
  return (
    <details className={"cmp " + (benim ? "mine" : "")}>
      <summary>
        <span className="cn">
          {kart ? motor.K.bankName(kart) : l[0].kurum}{" "}
          <i className="app">
            {IC.uygulama}
            {kart ? l[0].kurum + " ile" : "uygulamaya özel"}
          </i>
          {benim && (
            <>
              {" "}
              <i>{benim}</i>
            </>
          )}
        </span>
        <span className="cr">
          {deger}
          <Fazla l={l} />
        </span>
        <span className="ch" aria-hidden="true">
          ›
        </span>
      </summary>
      <div className="cb">
        {l.map(c => (
          <UygTeklifi key={kampId(c)} s={s} c={c} />
        ))}
      </div>
    </details>
  )
}

export function Kampanyalar({ s, list }: { s: HIst; list: Kamp[] }) {
  const P = motor.K.profil
  const { agl, banks, appKartli, appKartsiz } = gruplar(s, list)
  return (
    <>
      {(agl.length > 0 || appKartsiz.length > 0) && (
        <>
          <div className="lbl sec2 ag">{IC.uygulama}Şarj uygulamasıyla</div>
          {agl.length > 0 && (
            <div className="nls">
              {agl.map(c => (
                <AgSatir key={kampId(c)} s={s} c={c} />
              ))}
            </div>
          )}
          {appKartsiz.length > 0 && (
            <div className={"cmps" + (agl.length ? " ek" : "")}>
              {appKartsiz.map(l => (
                <UygSatir key={l[0].kid} s={s} l={l} />
              ))}
            </div>
          )}
        </>
      )}
      {(appKartli.length > 0 || banks.length > 0) && (
        <>
          <div className="lbl sec2 bk">{IC.banka}Banka kartıyla</div>
          <div className="cmps">
            {appKartli.map(l => (
              <UygSatir key={"u" + l[0].kid} s={s} l={l} />
            ))}
            {banks.map(([kid, l]) => (
              <BankaSatir key={kid} s={s} l={l} benim={P.banka.includes(kid)} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
