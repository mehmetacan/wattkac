// Kampanya kartı: kurum, kampanya, geçerli istasyonlar, katılım koşulları ve kalan süre.
import type { ReactNode } from "react"
import { IC, U } from "@/components/simge"
import { an } from "@/lib/olay"
import { ALL, gunOk, gunTxt, saatli } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { kalanYazi, kartKid, yeniMi, type Durum } from "./durum"

/** Kartta en çok kaç istasyon adı yazılır (kalanı sayı olarak). */
const EN_COK_AG = 3

const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : "#")
const fiyat = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const TUR_ADI: Record<string, string> = {
  banka: "Banka kartı kampanyası",
  ag: "Şarj uygulaması kampanyası: ağın kendi uygulamasıyla şarjda",
  uygulama: "Uygulama kampanyası: uygulamadan başlatılan şarjda",
}

function ikon(c: Kamp) {
  if (saatli(c)) return IC.saat
  return c.tip === "banka" ? IC.banka : IC.uygulama
}

/** Ağın liste fiyatı (akım türüne göre en yüksek). */
function listeFiyati(K: Motor, kurum: string, akim: string) {
  const t = K.tarOf(kurum)
  const p = akim === "AC" ? t?.ac : t?.dc
  return p && typeof p === "object" ? p.max : undefined
}

/** Ağ kampanyasında yazan fiyat ağın liste fiyatından düşükse liste fiyatı üstü çizili olarak yanında gösterilir. */
function listeCizgi(K: Motor, c: Kamp, h?: string): ReactNode {
  if (c.tip !== "ag" || !h) return h || ""
  const out: ReactNode[] = []
  let son = 0
  for (const m of h.matchAll(/\b(AC|DC) (\d+,\d+) TL\/kWh/g)) {
    const l = listeFiyati(K, c.kurum, m[1])
    if (l === undefined || l <= parseFloat(m[2].replace(",", "."))) continue
    out.push(
      h.slice(son, m.index),
      <span key={m.index}>
        {m[1]} <s>{fiyat(l)}</s> {m[2]} TL/kWh
      </span>,
    )
    son = m.index + m[0].length
  }
  if (!out.length) return h
  return (
    <>
      {out}
      {h.slice(son)}
    </>
  )
}

/** Profildeki kart ya da uygulama rozeti. */
function benimki(K: Motor, c: Kamp) {
  const k = kartKid(c)
  if (k && K.profil.banka.includes(k)) return "Kartın"
  return c.tip === "uygulama" && K.profil.uyg.includes(c.kid || "") ? "Uygulaman" : ""
}

function Baslik({ c, benim }: { c: Kamp; benim: string }) {
  const tipAd = (TUR_ADI[c.tip] ?? "") + (saatli(c) ? " (saat bazlı)" : "")
  return (
    <div className="ct">
      <span className={"ico " + (c.tip === "ag" ? "uygulama" : c.tip)} title={tipAd}>
        {ikon(c)}
      </span>
      <div className="who">
        <div className="kurum">{c.kurum}</div>
        <div className="alt">{c.alt}</div>
      </div>
      {yeniMi(c) && <span className="bdg new">Yeni</span>}
      {c.kontrol && (
        <span className="bdg wait" title="Resmi sayfa otomatik açılamadı">
          Doğrulanıyor
        </span>
      )}
      {benim && <span className="bdg me">{benim}</span>}
    </div>
  )
}

function Agler({ sts, hit }: { sts: string[]; hit: (s: string) => boolean }) {
  const sinif = (s: string) => {
    if (s === ALL) return "all"
    return hit(s) ? "hit" : ""
  }
  return (
    <div className="st" aria-label="Geçerli olduğu istasyonlar">
      {sts.slice(0, EN_COK_AG).map(s => (
        <span key={s} className={sinif(s)}>
          {s}
        </span>
      ))}
      {sts.length > EN_COK_AG && <span className="rest">+{sts.length - EN_COK_AG}</span>}
    </div>
  )
}

/** Ağ kampanyasında katılım yazısı koşulla aynıysa tekrar yazılmaz. */
function katilim(c: Kamp) {
  if (c.tip !== "ag") return c.join
  return c.join && c.join !== c.kosul ? c.join : ""
}

function Nasil({ c, sts }: { c: Kamp; sts: string[] }) {
  const how = katilim(c)
  return (
    <details className="how">
      <summary>Nasıl katılırım?</summary>
      {how && <p>{how}</p>}
      {c.kosul && (
        <>
          <h4>Koşullar</h4>
          <p>{c.kosul}</p>
        </>
      )}
      {sts.length > EN_COK_AG && (
        <>
          <h4>Geçerli istasyonlar</h4>
          <p>{sts.join(", ")}</p>
        </>
      )}
      {c.kontrol && (
        <>
          <h4>Doğrulanıyor</h4>
          <p>Resmi sayfa otomatik açılamadı; tarih ve oranı resmi sayfadan teyit et.</p>
        </>
      )}
    </details>
  )
}

function Alt({ c, kid }: { c: Kamp; kid: string }) {
  const { dl, txt } = kalanYazi(c)
  const gt = gunTxt(c)
  const bugun = !!gt && gunOk(c)
  return (
    <div className="foot">
      {gt && (
        <span
          className="bdg gun"
          title={bugun ? "Bugün geçerli" : "Yalnızca bu günlerde geçerli; haritada o gün uygulanır"}
        >
          {gt}
          {bugun ? " · bugün" : ""}
        </span>
      )}
      {txt && (
        <span className={"days " + (dl !== null && dl <= 3 ? "soon" : "")} title={c.son || ""}>
          {IC.saat}
          {txt}
        </span>
      )}
      <span className="fa">
        <a
          className="src mapgo"
          href={"/harita/#kamp=" + encodeURIComponent(kid)}
          aria-label={`${c.kurum} kampanyasının geçerli olduğu istasyonları haritada gör`}
          onClick={() => an("filtre", "haritada gör: " + c.kurum)}
        >
          <U id="c-harita" />
          Haritada gör
        </a>
        <a
          className="src"
          href={safeUrl(c.link)}
          target="_blank"
          rel="noopener nofollow"
          onClick={() => an("kampanya", c.kurum)}
        >
          Resmi sayfa ↗
        </a>
      </span>
    </div>
  )
}

export function Kart({ c, K, S, kid }: { c: Kamp; K: Motor; S: Durum; kid: string }) {
  const ags = K.agler()
  const hit = (s: string) => S.ag.has(s) || ags.includes(s)
  const sts = c.st.toSorted((a, b) => +hit(b) - +hit(a))
  const benim = benimki(K, c)
  return (
    <article className={"card " + (benim ? "mine" : "")}>
      <Baslik c={c} benim={benim} />
      <div className="big">{listeCizgi(K, c, c.big)}</div>
      <div className="det">{listeCizgi(K, c, c.det)}</div>
      <Agler sts={sts} hit={hit} />
      <Nasil c={c} sts={sts} />
      <Alt c={c} kid={kid} />
    </article>
  )
}
