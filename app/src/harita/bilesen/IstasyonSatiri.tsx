// Listedeki istasyon satırı. Satırlar memo ile çizilir: istasyon nesnesi yerinde güncellendiği için
// değişiklik `hesap` sayacından anlaşılır.
import { memo } from "react"
import { IC } from "@/components/simge"
import { sayi, uzaklik } from "@/lib/bicim"
import { cevre, logoMu } from "@/lib/cevre"
import { pretty, siniflar } from "@/lib/metin"
import type { Kamp } from "@/motor/kampanya"
import { motor } from "../cekirdek/depo"
import { kampSayilari } from "../cekirdek/detay"
import { selectStation } from "../cekirdek/secim"
import type { HIst } from "../cekirdek/tipler"
import { sapmaTxt } from "../cekirdek/sapma"
import { yolIleriTxt } from "../cekirdek/yol"

const DURUM_AD: Record<string, string> = {
  bos: "Müsait",
  dolu: "Dolu",
  ariza: "Arızalı ya da bakımda",
  "": "Anlık durum bilinmiyor",
}

/** "AC/DC", "DC", "AC" ya da boş. */
const akimEtiketi = (s: HIst) => [s.hasAc && "AC", s.hasDc && "DC"].filter(Boolean).join("/")
const akimSinifi = (s: HIst) => (s.hasDc ? "dc" : "ac")

/** Yakındaki yerlerin simgeleri (zincir logoları ya da emoji). */
function CevreEmoji({ y }: { y: number }) {
  if (!y) return null
  const l = cevre(y)
  const ad = "Yakında: " + l.map(x => x[2]).join(", ")
  return (
    <span className="cvr" role="img" aria-label={ad} title={ad}>
      {l.map(([bit, simge]) =>
        logoMu(simge) ? (
          <span key={bit} className={"zlg " + simge} aria-hidden="true" />
        ) : (
          <span key={bit}>{simge}</span>
        ),
      )}
    </span>
  )
}

/** "Kartımla en ucuz" sıralamasında fiyatı veren kart ya da uygulama. */
function FiyatVeren({ c }: { c: Kamp }) {
  if (c.tip === "uygulama" && !c.kart)
    return (
      <span className="tag uy" title={`${c.kurum} uygulamasıyla`}>
        {IC.uygulama}
        {c.kurum.split(" ")[0]}
      </span>
    )
  const banka = c.tip === "uygulama" && c.kart ? motor.K.bankName(c.kart) : c.kurum
  const title = c.tip === "uygulama" ? `${c.kurum} uygulaması + ${banka} kartınla` : `${c.kurum} kartınla`
  return (
    <span className="tag bk" title={title}>
      {IC.banka}
      {banka.split(" ")[0]}
    </span>
  )
}

/**
 * Rozetler: simge ve sayı. Sayı, istasyon detayında o bölümde listelenen kampanya sayısıdır
 * (kart: "Banka kartıyla"; telefon: "Şarj uygulamasıyla", ağın kendi indirimi dahil; saat: saat bazlı indirim).
 */
function Rozetler({ s }: { s: HIst }) {
  const n = kampSayilari(s)
  const uy = `${n.uy} uygulama kampanyası${n.saat ? ", saat bazlı" : ""}`
  return (
    <>
      {n.bk > 0 && (
        <span
          className="tag bk"
          title={`${n.bk} banka kartı kampanyası (detayda "Banka kartıyla")`}
          aria-label={`${n.bk} banka kartı kampanyası`}
        >
          {IC.banka}
          {n.bk}
        </span>
      )}
      {n.uy > 0 && (
        <span className="tag uy" title={`${uy} (detayda "Şarj uygulamasıyla")`} aria-label={uy}>
          {n.saat ? IC.saat : IC.uygulama}
          {n.uy}
        </span>
      )}
    </>
  )
}

function Fiyat({ s, kartli }: { s: HIst; kartli: boolean }) {
  const v = kartli && s.deal ? s.deal.v : s.final
  if (v === null) return null
  const liste = (kartli && s.deal) || s.net ? s.price : null
  return (
    <span className={"fy" + (liste ? " ind" : "")}>
      {liste && <s aria-label={`Liste fiyatı ${sayi(liste.v)} TL/kWh`}>{sayi(liste.v)}</s>}
      <span className={liste ? "deal" : "pr"}>
        <b>{sayi(v)}</b>
        <small>TL/kWh</small>
      </span>
    </span>
  )
}

function Uzaklik({ s, yol }: { s: HIst; yol: boolean }) {
  if (yol && s.yk !== null)
    return (
      <span className="ds" title={`Yol boyunca ${yolIleriTxt(s.yk)} ileride`}>
        {yolIleriTxt(s.yk)}
      </span>
    )
  return <span className="ds">{uzaklik(s.d)}</span>
}

type Oz = {
  s: HIst
  /** Fiyat ya da filtre hesabı sayacı (yeniden çizim için). */
  hesap: number
  secili: boolean
  ucuz: boolean
  /** "Kartımla en ucuz" sıralaması: kartlı / uygulamalı fiyat gösterilir. */
  kartli: boolean
  yol: boolean
  durum: string
  sec?: (id: string) => void
}

/** Akım ve güç etiketi, yanında kartlı fiyatı veren kampanya ya da kampanya rozetleri. */
function Etiketler({ s, kartli }: { s: HIst; kartli: boolean }) {
  const tur = akimEtiketi(s)
  const pill = [tur, s.kw ? Math.round(s.kw) + " kW" : ""].filter(Boolean).join(" · ")
  const kartFiyati = kartli ? s.deal : null
  return (
    <div className="r2">
      {pill && <span className={siniflar("pill", tur && akimSinifi(s))}>{pill}</span>}
      {kartFiyati ? <FiyatVeren c={kartFiyati.c} /> : <Rozetler s={s} />}
    </div>
  )
}

/** Yol üstündeyse sapma, ve çevredeki olanaklar. */
function AltSatir({ s, sapma }: { s: HIst; sapma: boolean }) {
  if (!sapma && !s.y) return null
  return (
    <div className="r3">
      {sapma && <span title="İstasyona uğrayıp aynı yola dönünce yol bu kadar uzar">{sapmaTxt(s)}</span>}
      <CevreEmoji y={s.y} />
    </div>
  )
}

/** İstasyon adı ayrıca yazılı ve markadan farklıysa markanın altında gösterilir. */
const altAd = (s: HIst) => (s.brand && s.named && s.name !== s.brand ? s.name : "")

function Satir({ s, secili, ucuz, kartli, yol, durum, sec = selectStation }: Oz) {
  const alt = altAd(s)
  return (
    <button
      type="button"
      className={siniflar("stn", secili && "sel", ucuz && "ucuz")}
      data-sid={s.id}
      onClick={() => sec(s.id)}
    >
      <div className="sl">
        <div className="r1">
          <span className="nm">
            <span className={"sdot " + durum} role="img" aria-label={DURUM_AD[durum]} title={DURUM_AD[durum]} />
            {pretty(s.brand) || s.name}
            {ucuz && <span className="ucz">En ucuz</span>}
          </span>
        </div>
        {alt && <div className="sub">{alt}</div>}
        <Etiketler s={s} kartli={kartli} />
        <AltSatir s={s} sapma={yol && s.ys !== null} />
      </div>
      <div className="sr">
        <Uzaklik s={s} yol={yol} />
        <Fiyat s={s} kartli={kartli} />
      </div>
    </button>
  )
}

export const IstasyonSatiri = memo(Satir)
