// Kampanya kartı (kullanıcı kararı, 21 Aralık 2026): listede kısa: marka, kampanya, varsa başka firma şartı, kalan süre ve
// sağda haritada gör simgesi. "Detay" kartı aşağı açar: nasıl katılınır, kısaca şartlar, geçerli istasyonlar, resmi sayfa.
import { useState, type ReactNode } from "react"
import { IC, U } from "@/components/simge"
import { markaStili } from "@/lib/marka"
import { an } from "@/lib/olay"
import { ALL, gunOk, gunTxt } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { kalanYazi, kartKid, yeniMi } from "./durum"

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

function stil(c: Kamp) {
  const m = markaStili(c.kurum)
  return BANKA[c.kid] ? [BANKA[c.kid], "#fff", m[2]] : m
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

/** Banka kampanyasında geçerli ağlar: "Ovolt istasyonlarında", "Ovolt ve 2 ağda"; her yerde geçerliyse şart yok. */
const bankaSarti = (st: string[]) =>
  st[0] && !st.includes(ALL)
    ? { txt: st[1] ? `${st[0]} ve ${st.length - 1} ağda` : `${st[0]} istasyonlarında`, ortak: true }
    : null

/** Kampanyanın şartı: başka bir firma (banka kartı, ağ, abonelik, araç) belirgin; koşulsuz kısa not sade gösterilir. */
function sart(c: Kamp): { txt: string; ortak: boolean } | null {
  if (c.tip === "banka") return bankaSarti(c.st)
  if (c.kart && c.alt) return { txt: c.alt, ortak: true }
  if (c.kisa && !c.big?.includes(c.kisa)) return { txt: c.kisa, ortak: c.herkese === false || !!c.arac }
  return c.tip === "uygulama" && c.st[1] ? { txt: `${c.st.length} ağda`, ortak: false } : null
}

function Baslik({ c, benim, kid }: { c: Kamp; benim: string; kid: string }) {
  const [bg, fg, kisa] = stil(c)
  return (
    <div className="ct">
      <span className="klg" style={{ background: bg, color: fg }} aria-hidden="true">
        {kisa}
      </span>
      <div className="who">
        <span className="kurum">{c.kurum}</span>
        {yeniMi(c) && <span className="bdg new">Yeni</span>}
        {c.kontrol && (
          <span className="bdg wait" title="Resmi sayfa otomatik açılamadı; resmi sayfadan teyit et">
            Doğrulanıyor
          </span>
        )}
        {benim && <span className="bdg me">{benim}</span>}
      </div>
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
  )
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

export function Kart({ c, K, kid }: { c: Kamp; K: Motor; kid: string }) {
  const [acik, setAcik] = useState(false)
  const benim = benimki(K, c)
  const s = sart(c)
  return (
    <article className={`card ${c.tip}${benim ? " mine" : ""}`}>
      <Baslik c={c} benim={benim} kid={kid} />
      <div className="kof">
        <span className="big">{listeCizgi(K, c, c.big)}</span>
        {s && <span className={"sart" + (s.ortak ? " ortak" : "")}>{s.txt}</span>}
      </div>
      <div className="foot">
        <Kalan c={c} />
        <button type="button" className="dt" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          Detay
          <U id="c-ok" />
        </button>
      </div>
      {acik && <Ayrinti c={c} K={K} />}
    </article>
  )
}
