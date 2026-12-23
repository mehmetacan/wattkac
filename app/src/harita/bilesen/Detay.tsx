// İstasyon detayı: fiyat, soketler ve anlık durumu, yakındaki yerler, uygulama seçimi, kampanyalar ve bilgi kaynağı.
import { memo, type ReactNode } from "react"
import { TipDugme } from "@/components/ipucu"
import { IC, U } from "@/components/simge"
import { sayi, uzaklik } from "@/lib/bicim"
import { cevre, logoMu, ZINCIR, ZINCIR_UST } from "@/lib/cevre"
import { pretty, safeUrl } from "@/lib/metin"
import { durumAg } from "@/motor/durum"
import { akimOk, type Fiyat, type IstasyonUygulamasi } from "@/motor/kampanya"
import { markaStili } from "@/lib/marka"
import { M, motor, useHarita } from "../cekirdek/depo"
import { detayHazirla, duygSec } from "../cekirdek/detay"
import type { HIst } from "../cekirdek/tipler"
import { sapmaTxt } from "../cekirdek/sapma"
import { yolIleriTxt } from "../cekirdek/yol"
import { DetayBilgi } from "./DetayBilgi"
import { canliCalisiyor, soketOzeti, useDurum, type SoketOzet } from "./DetayDurum"
import { Kampanyalar } from "./DetayKampanya"
import { netCumle, ozelOlabilir } from "./detayMetin"
import { kampanyalariAc, useYarimDetay } from "./yarim"

const TL = ({ v }: { v: number }) => (
  <>
    <b>{sayi(v)}</b>
    <small>TL/kWh</small>
  </>
)

/** Saate göre tarifenin şu an geçerli olmayan dilimleri: "22:00–04:59 10,99". */
const saatDilimleri = (p: Fiyat) =>
  !p.own && p.tou
    ? p.tou
        .filter(z => z.v !== p.v)
        .map(z => `${z.bas}–${z.etiket || z.bit} ${sayi(z.v)}`)
        .join(" · ")
    : ""

function DetayFiyat({ s, p }: { s: HIst; p: Fiyat }) {
  const gece = saatDilimleri(p)
  const net = s.net
  return (
    <div className={"dfy" + (net ? " ind" : "")} aria-label="Fiyat">
      {net ? (
        <>
          <s aria-label={`Liste fiyatı ${sayi(p.v)} TL/kWh`}>{sayi(p.v)}</s>
          <span className="v deal">
            <TL v={net.v} />
            <TipDugme cls="ibtn" tip={netCumle(net)} link={net.c.link} kk={net.c.kurum} label="İndirim bilgisi">
              {IC.bilgi}
            </TipDugme>
          </span>
        </>
      ) : (
        <span className="v">
          {p.own && p.max > p.v ? <b className="ozf">{`${sayi(p.v)}–${sayi(p.max)} TL/kWh`}</b> : <TL v={p.v} />}
        </span>
      )}
      <span className="k">
        {p.kind.toUpperCase()}
        {gece && <> · {gece}</>}
      </span>
    </div>
  )
}

const Simsek = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" />
  </svg>
)

/** Anlık durum: undefined alınıyor, null bilinmiyor; ağın anlık durumu yoksa durum alanı yok. */
type Canli = { ag: string | null; d: SoketOzet | null | undefined }

/** Fiyat, akım türü ve güç, soket türleri (anlık durum soket satırında). */
function Teknik({ s, c }: { s: HIst; c: Canli }) {
  const tur = [s.hasAc && "AC", s.hasDc && "DC"].filter(Boolean).join(" ve ")
  const guc = [tur, s.kw ? `${Math.round(s.kw)} kW` : ""].filter(Boolean).join(" · ")
  if (!s.price && !guc && !s.types.length) return null
  return (
    <div className="dbil">
      {s.price && <DetayFiyat s={s} p={s.price} />}
      <GucSoket s={s} guc={guc} c={c} />
    </div>
  )
}

function GucSoket({ s, guc, c }: { s: HIst; guc: string; c: Canli }) {
  if (!guc && !s.types.length) return null
  return (
    <div className="dtk">
      {guc && (
        <span className={"dg " + (s.hasDc ? "dc" : "ac")} title="Akım türü ve en yüksek güç">
          <Simsek />
          {guc}
        </span>
      )}
      {s.types.length > 0 && <Soketler s={s} c={c} />}
    </div>
  )
}

/** "CCS · 4 araç"; anlık durum gelince "3/4 CCS" (boş/toplam), boş soket varsa simge yeşil. */
function Soketler({ s, c }: { s: HIst; c: Canli }) {
  const o = c.d
  const canli = c.ag ? { id: "durum", "aria-live": "polite" as const, "aria-busy": o === undefined } : {}
  const tur = s.types.join(", ")
  let cls = "ds2"
  if (o) cls += o.bos ? " bos" : " dolu"
  return (
    <span className={cls} title={o ? o.cumle : "Soket türü ve aynı anda şarj edilebilen araç sayısı"} {...canli}>
      <U id={s.hasDc ? "s-dc" : "s-ac"} />
      {o ? (
        <span>
          <span className="ekr">{o.cumle}</span>
          <b aria-hidden="true">{o.oran}</b> <small>{tur}</small>
        </span>
      ) : (
        <span>
          {tur}
          {s.count ? <small> · {s.count} araç</small> : null}
        </span>
      )}
    </span>
  )
}

function ZincirListe({ z0 }: { z0: [string, number][] }) {
  const z = z0.filter(([k]) => ZINCIR[k] && !ZINCIR_UST.has(k))
  if (!z.length) return null
  return (
    <details className="zl">
      <summary>Yakındaki restoran ve kafeler ({z.length})</summary>
      <ul>
        {z.map(([k, m]) => (
          <li key={k}>
            <span>
              {ZINCIR[k][0]} {ZINCIR[k][1]}
            </span>
            <small>~{m < 1000 ? m + " m" : uzaklik(m)}</small>
          </li>
        ))}
      </ul>
    </details>
  )
}

function Yakinda({ s }: { s: HIst }) {
  if (!s.y) return null
  return (
    <div className="dyk" aria-label="Yakında">
      <span className="cvd">
        {cevre(s.y).map(([bit, simge, ad]) => (
          <span key={bit}>
            {logoMu(simge) ? (
              <span className={"zlg " + simge} aria-hidden="true" />
            ) : (
              <span aria-hidden="true">{simge}</span>
            )}{" "}
            {ad}
          </span>
        ))}
      </span>
      {s.z && <ZincirListe z0={s.z} />}
    </div>
  )
}

function EkSatir({ ad, simge, children }: { ad: string; simge: string; children: ReactNode }) {
  return (
    <li aria-label={ad}>
      <span className="gi" aria-hidden="true">
        <U id={simge} />
      </span>
      <span>{children}</span>
    </li>
  )
}

/** Çalışma saatleri, yol üstünde konum ve istasyonun sitesi. */
function Ekler({ s, yol }: { s: HIst; yol: boolean }) {
  const saat = s.tags.opening_hours
  const web = /^https?:\/\//i.test(s.tags.website || "") ? s.tags.website : ""
  const yk = yol ? s.yk : null
  if (!saat && yk === null && !web) return null
  return (
    <ul className="dek">
      {saat && (
        <EkSatir ad="Saatler" simge="c-saat">
          {saat}
        </EkSatir>
      )}
      {yk !== null && (
        <EkSatir ad="Yolda" simge="s-yol">
          <span>{yolIleriTxt(yk)}</span> ileride · <span>{sapmaTxt(s)}</span>
        </EkSatir>
      )}
      {web && (
        <EkSatir ad="Web" simge="c-harita">
          <a href={safeUrl(web)} target="_blank" rel="noopener nofollow">
            İstasyonun sitesi ↗
          </a>
        </EkSatir>
      )}
    </ul>
  )
}

const uygAdi = (x: IstasyonUygulamasi) => (x.tip === "kendi" ? pretty(x.app.ad) : x.app.ad)

function UygSimge({ x, s }: { x: IstasyonUygulamasi; s: HIst }) {
  if (x.app.tur === "coklu") return IC.uygulama
  const ag = x.app.ag || (x.tip === "kendi" && s.known ? s.brand : "")
  const renk = ag ? markaStili(ag)[0] : "var(--ico)"
  return <span className="bdot" style={{ "--bg-b": renk } as React.CSSProperties} />
}

function UygCip({ x, s, secili }: { x: IstasyonUygulamasi; s: HIst; secili: boolean }) {
  const akim = x.akim?.toUpperCase()
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={secili}
      aria-disabled={x.ok ? undefined : true}
      title={x.ok ? undefined : `${x.app.ad} bu istasyonda yalnızca ${akim} soketlerde kullanılabilir`}
      onClick={() => {
        if (x.ok) duygSec(x.app.id)
      }}
    >
      <UygSimge x={x} s={s} />
      {uygAdi(x)}
      {akim && (
        <>
          {" "}
          <small>{akim}</small>
        </>
      )}
    </button>
  )
}

type Secim = ReturnType<typeof detayHazirla>
/** "Hangi uygulamayla?": şarj başlatılabilen uygulamalar; kampanyalar seçilen uygulamaya göre listelenir. */
function UygulamaSecimi({ s0, d }: { s0: HIst; d: Secim & { secim: IstasyonUygulamasi } }) {
  const { uygs, secim, kendi, s, here } = d
  const kampVar = here.some(c => c.tip !== "ag" || (akimOk(c, s) && s.net?.c !== c))
  const bilgi =
    "Bu istasyonda şarj başlatabileceğin uygulamalar. Kampanyalar ödemeyi alan uygulamaya göre listelenir; koşullarını uygulamada kontrol et." +
    (kendi ? "" : ` ${secim.app.ad} uygulamasını mağazadan indirebilirsin.`)
  const link = kendi ? "" : secim.app.play || secim.app.app_store || ""
  const akim = secim.akim?.toUpperCase()
  return (
    <>
      <div className="lbl dsec uygbas">
        <span id="uygsec-l">Hangi uygulamayla?</span>
        <TipDugme cls="ibtn" tip={bilgi} link={link} linkAd="Uygulamayı indir" label="Uygulama seçimi hakkında bilgi">
          {IC.bilgi}
        </TipDugme>
      </div>
      <div className="uygsec" role="group" aria-labelledby="uygsec-l">
        {uygs.map(x => (
          <UygCip key={x.app.id} x={x} s={s0} secili={x === secim} />
        ))}
      </div>
      {akim && s0.hasAc && s0.hasDc && (
        <p className="dnote unot">
          {secim.app.ad} uygulamasıyla bu istasyonda yalnızca {akim} soketlerde şarj edilir; fiyat {akim} fiyatıdır.
        </p>
      )}
      {uygs
        .filter(x => !x.ok)
        .map(x => (
          <p key={x.app.id} className="dnote unot">
            {x.app.ad} uygulaması bu istasyonda kullanılamaz (yalnızca {x.akim?.toUpperCase()} soketlerde geçerli).
          </p>
        ))}
      {!kampVar && <p className="dnote unot">{uygAdi(secim)} uygulamasıyla bu istasyonda bilinen kampanya yok.</p>}
    </>
  )
}

/** Pasif, arızalı soket ve yaklaşık konum notları. */
function Uyarilar({ s, canli }: { s: HIst; canli: boolean | null }) {
  return (
    <>
      {s.pasif &&
        (canli ? (
          <p className="dnote" id="pasifnot">
            Ağın listesinde pasif / bakımda yazıyor, ama anlık durum çalıştığını gösteriyor.
          </p>
        ) : (
          <p className="dnote bad" id="pasifnot">
            Şu an pasif ya da bakımda görünüyor.
          </p>
        ))}
      {!s.pasif && !!s.ariza && canli === null && (
        <p className="dnote" id="arizanot">
          Ağın listesinde {s.ariza} soket arızalı görünüyor (sabah listesi).
        </p>
      )}
      {s.approx && <p className="dnote">Konum yaklaşık.</p>}
    </>
  )
}

function DetayIcerik({ s0, onYol }: { s0: HIst; onYol: () => void }) {
  const { yol } = useHarita(() => ({
    yol: !!M.yol,
    h: M.hesap,
    m: motor.surum,
  }))
  const ag = durumAg(s0)
  const dd = useDurum(s0, ag)
  const d = detayHazirla(s0)
  const { s, here, secim } = d
  // Anlık durum bilgisi geldiyse (çalışıyor ya da değil) sabah listesindeki arıza notu gösterilmez
  const canli = ag && dd ? canliCalisiyor(dd) : null
  const ozet = useYarimDetay()
  return (
    <>
      <div ref={ozet}>
        {ozelOlabilir(s) && <div className="ozel">Halka açık olmayabilir · konut / site otoparkı</div>}
        <div className="dust">
          <Teknik s={s} c={{ ag, d: ag && dd !== undefined ? soketOzeti(ag, dd) : undefined }} />
          <button
            type="button"
            className="dhb dyon"
            aria-haspopup="dialog"
            aria-label="Yol tarifi al"
            title="Yol tarifi al"
            onClick={onYol}
          >
            <U id="s-yon" />
          </button>
        </div>
        <Uyarilar s={s} canli={canli} />
        <Yakinda s={s} />
        <Ekler s={s} yol={yol} />
        {here.length > 0 && (
          <div className="dacts">
            <button type="button" className="btn primary" aria-controls="dkamp" onClick={kampanyalariAc}>
              Kampanyaları göster
            </button>
          </div>
        )}
      </div>
      <div id="dkamp">
        {here.length > 0 && (
          <h3 className="kbas" id="dkamp-h" tabIndex={-1}>
            Kampanyalar
          </h3>
        )}
        {d.uygs.length >= 2 && secim && <UygulamaSecimi s0={s0} d={{ ...d, secim }} />}
        <Kampanyalar s={s} list={here} />
        <DetayBilgi s={s} here={here} uygSayisi={d.uygs.length} ag={ag} />
      </div>
    </>
  )
}

/** Alt pencerenin konumu değişince yeniden çizilmez. */
export const Detay = memo(DetayIcerik)
