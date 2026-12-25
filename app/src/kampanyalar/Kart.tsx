// Kapanan satır (şarj ağı ya da banka) ve içindeki kampanyalar. Satır: marka, ad, ilk kampanya ve sayı. Kampanya kısa yazılır;
// dokununca açılır: nasıl katılınır, kısaca şartlar, geçerli istasyonlar, resmi sayfa.
import { useState, type ReactNode } from "react"
import { IC, U } from "@/components/simge"
import { markaStili } from "@/lib/marka"
import { an } from "@/lib/olay"
import { ALL, gunOk, gunTxt } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { kalanYazi, kartKid, yeniMi } from "./durum"
import { ortakSatir, type Grup } from "./gruplar"

const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : "#")
const fiyat = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Bankaların rengi (logo yerine, kısa adla). Şarj ağları ve uygulamalar haritadaki marka renginden gelir. */
const BANKA: Record<string, string> = {
  garanti: "#00854A",
  yapikredi: "#004B93",
  halkbank: "#005BAA",
  ziraat: "#E30A17",
  ziraatkatilim: "#00703C",
  vakifbank: "#1E1E1E",
  on: "#5B2D90",
  qnb: "#5C0632",
  isbank: "#0A4A97",
}

/** Bankanın ya da şarj ağının renkli karesi; bütün istasyonlar ve uygulamalar simgeyle. */
function Logo({ ad, kid = "" }: { ad: string; kid?: string }) {
  const [bg, fg, kisa] = markaStili(ad)
  return (
    <span className="klg" style={{ background: BANKA[kid] ?? bg, color: BANKA[kid] ? "#fff" : fg }} aria-hidden="true">
      {kisa}
    </span>
  )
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

/** Kampanyanın geçtiği ağlar: "Ovolt istasyonlarında", "Ovolt ve 2 ağda", "Tüm istasyonlarda". */
function agSarti([ilk, ...diger]: string[]) {
  if (!ilk || ilk === ALL) return "Tüm istasyonlarda"
  return diger.length ? `${ilk} ve ${diger.length} ağda` : `${ilk} istasyonlarında`
}

/** "Diğer" sekmesinde koşul ve ağ: "Vodafone Red · ZES istasyonlarında". */
const markaSarti = (c: Kamp, ad: string) => [c.kisa === ad ? "" : c.kisa, agSarti(c.st)].filter(Boolean).join(" · ")

/** Ağ ve uygulama satırında koşul (başlıkta zaten geçiyorsa yazılmaz). */
function agYazisi(c: Kamp, ad: string) {
  const kisa = c.alt && c.kart ? c.alt : c.kisa
  const sart = kisa && !c.big?.includes(kisa) ? kisa : ""
  return [c.kurum === ad ? "" : c.kurum, sart].filter(Boolean).join(" · ")
}

/** Kampanyanın altındaki kısa yazı: satırda zaten yazan ad tekrar edilmez (bankada ağlar, ağda banka ya da koşul). */
function altYazi(c: Kamp, g: Grup) {
  if (g.kid) return agSarti(c.st)
  if (g.marka) return markaSarti(c, g.ad)
  if (c.tip !== "banka") return agYazisi(c, g.ad)
  return ortakSatir(g) ? `${c.kurum} · ${agSarti(c.st)}` : c.kurum
}

/** Ağ kampanyasında katılım yazısı koşulla aynıysa tekrar yazılmaz. */
function katilim(c: Kamp) {
  if (c.tip !== "ag") return c.join
  return c.join && c.join !== c.kosul ? c.join : ""
}

/** Kısaca şartlar: kartın kısa açıklaması maddelere bölünür; yoksa koşul metni. */
function Sartlar({ c, K }: { c: Kamp; K: Motor }) {
  const maddeler = (c.det || "").split(" · ").filter(Boolean)
  if (!maddeler.length) return c.kosul ? <p>{c.kosul}</p> : null
  return (
    <ul>
      {maddeler.map(m => (
        <li key={m}>{listeCizgi(K, c, m)}</li>
      ))}
    </ul>
  )
}

function Ayrinti({ c, K }: { c: Kamp; K: Motor }) {
  const how = katilim(c)
  const ags = c.tip !== "ag" && c.st.length > 1 && !c.st.includes(ALL)
  return (
    <div className="how">
      {how && (
        <>
          <h4>Nasıl katılırım?</h4>
          <p>{how}</p>
        </>
      )}
      <h4>Kısaca şartlar</h4>
      <Sartlar c={c} K={K} />
      {ags && (
        <>
          <h4>Geçerli istasyonlar</h4>
          <p>{c.st.join(", ")}</p>
        </>
      )}
      <a
        className="src"
        href={safeUrl(c.link)}
        target="_blank"
        rel="noopener nofollow"
        onClick={() => an("kampanya", c.kurum)}
      >
        Resmi sayfa ↗
      </a>
    </div>
  )
}

function Kalan({ c }: { c: Kamp }) {
  const { dl, txt } = kalanYazi(c)
  const gt = gunTxt(c)
  const bugun = !!gt && gunOk(c)
  return (
    <>
      {txt && (
        <span className={"days " + (dl !== null && dl <= 3 ? "soon" : "")} title={c.son}>
          {IC.saat}
          {txt}
        </span>
      )}
      {gt && (
        <span className="bdg gun" title={bugun ? "Bugün geçerli" : "Yalnızca bu günlerde geçerli"}>
          {gt}
          {bugun ? " · bugün" : ""}
        </span>
      )}
    </>
  )
}

function Rozetler({ c, benim }: { c: Kamp; benim: string }) {
  return (
    <>
      {benim && <span className="bdg me">{benim}</span>}
      {yeniMi(c) && <span className="bdg new">Yeni</span>}
      {c.kontrol && (
        <span className="bdg wait" title="Resmi sayfa otomatik açılamadı; resmi sayfadan teyit et">
          Doğrulanıyor
        </span>
      )}
    </>
  )
}

function Kart({ c, K, kid, g }: { c: Kamp; K: Motor; kid: string; g: Grup }) {
  const [acik, setAcik] = useState(false)
  const benim = benimki(K, c)
  // Bankanın iki kampanyası aynı orandaysa hangi kart ve tutar için olduğu buradan anlaşılır
  const kosul = c.tip === "banka" ? c.det?.split(" · ")[0] : ""
  const alt = [altYazi(c, g), kosul].filter(Boolean).join(" · ")
  return (
    <li className={`card ${c.tip}${benim ? " mine" : ""}`}>
      <div className="ks">
        <button type="button" className="dt" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          <span className="big">{listeCizgi(K, c, c.big)}</span>
          {alt && <span className="sart">{alt}</span>}
          <span className="foot">
            <Kalan c={c} />
            <Rozetler c={c} benim={benim} />
          </span>
        </button>
        <a
          className="mapgo"
          href={"/harita/#kamp=" + encodeURIComponent(kid)}
          aria-label={`${c.kurum} kampanyasını haritada gör`}
          onClick={() => an("filtre", "haritada gör: " + c.kurum)}
        >
          <U id="c-harita" />
          <U id="s-pin" />
        </a>
      </div>
      {acik && <Ayrinti c={c} K={K} />}
    </li>
  )
}

/** Kapalı satırın özeti: ilk kampanya; ortak satırda bankaların adları. */
function ozet(g: Grup) {
  if (ortakSatir(g)) return [...new Set(g.l.map(c => c.kurum))].join(", ")
  return [g.l[0].big, altYazi(g.l[0], g)].filter(Boolean).join(" · ")
}

type SatirOz = { g: Grup; K: Motor; kid: WeakMap<Kamp, string>; acik: boolean; degis: () => void }
export function Satir({ g, K, kid, acik, degis }: SatirOz) {
  const ortak = ortakSatir(g)
  return (
    <section className="ksatir">
      <h2>
        <button type="button" aria-expanded={acik} onClick={degis}>
          {ortak ? (
            <span className="klg her" aria-hidden="true">
              <U id="c-etiket" />
            </span>
          ) : (
            <Logo ad={g.ad} kid={g.kid} />
          )}
          <span className="gad">
            <b>{ortak ? "Birçok ağda geçerli" : g.ad}</b>
            <small>{ozet(g)}</small>
          </span>
          <span className="gn">{g.l.length} kampanya</span>
          <U id="c-ok" />
        </button>
      </h2>
      {acik && (
        <ul>
          {g.l.map(c => (
            <Kart key={kid.get(c)} c={c} K={K} kid={kid.get(c) || ""} g={g} />
          ))}
        </ul>
      )}
    </section>
  )
}
