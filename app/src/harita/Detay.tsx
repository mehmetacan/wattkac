// İstasyon detayı (ana sitedeki renderDetail / durumHtml / pasifNot / uygulama seçimi)
import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { DURUM_AG, durumAg, durumDetay } from "@/motor/durum"
import type { Detay as DurumSonuc, Ham } from "@/motor/durum"
import { ALL, campRate, fold, gunOk, gunTxt, kampKey, sabitFiyat, seciliKamp, modeOk, reEsc } from "@/motor/kampanya"
import type { Kamp } from "@/motor/kampanya"
import {
  BRAND, CEVRE, DUYG, K, M, STATIC, ZINCIR, ZINCIR_UST, AY, akimOk, saatli, brandStyle, dateTr, duygSec, fmtKm, fmtNum, hazirK, kisaDeger, pretty, priceStr, safeUrl, sapmaTxt, yolIleriTxt, degisti,
} from "./motor"
import type { HIst } from "./motor"
import { IC, TipDugme, U } from "./ui"
import { an } from "@/lib/olay"

// İstasyon bilgisinin alındığı ağ sitesi ("Bilgi kaynağı")
const AG_SITE: Record<string, string> = { "Otopriz": "otopriz.com.tr", "Neva Şarj": "nevasarj.com", "EPSIS": "epsis.net", "EPSIS Emobility": "epsis.net", "Lumicle": "lumicle.com.tr", "Ecojet": "electroop.io",
  "Şarjon": "sarjon.com.tr", "Solinved": "solinvedcharge.com", "D-Charge": "dcharge.com.tr", "Aksa Şarj": "aksasarj.com.tr", "En Yakıt": "enyakit.com.tr",
  "MKS Şarj": "mkssarj.com", "Oncharge": "oncharge.com.tr", "AOS Technology": "aostechnology.com.tr", "otoWATT": "aydemplus.com.tr",
  "K-Şarj": "ksarj.com", "ASTOR Şarj": "astorsarj.com.tr", "5 Şarj": "5sarj.com", "EKA Enerji": "ekaenerjiteknoloji.com.tr" }
const KOPYA_AG: Record<string, string> = { "EKA Enerji": "eka" }
const kopyaTarih = (ag: string) => {
  const t = STATIC && STATIC.resmi_kaynaklar && STATIC.resmi_kaynaklar[ag] && STATIC.resmi_kaynaklar[ag].cekildi
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); return m ? `, son: ${+m[3]} ${AY[+m[2] - 1]} ${m[1]}` : ""
}
const agSite = (s: HIst) => AG_SITE[s.brand] ? ` (${AG_SITE[s.brand]}${KOPYA_AG[s.brand] ? `; elle güncellenen kopya${kopyaTarih(KOPYA_AG[s.brand])}` : ""})` : ""
const kisaAd = (c: Kamp) => c.kisa || c.big || ""
function netCumle(n: { c: Kamp; r: number }) {
  const c = n.c
  if (c.arac && c.arac.length) return `${c.arac.join(" / ")} araç sahiplerine özel`
  let k = kisaAd(c)
  if (c.kisa && !/^\p{Lu}{2}/u.test(k)) k = k.charAt(0).toLocaleLowerCase("tr") + k.slice(1)
  return `${pretty(c.kurum)}: ${c.kisa ? k + " " : ""}%${Math.round(n.r * 100)} indirim`
}
// Adı konut sitesi / apartman gibi görünen istasyon: "halka açık olmayabilir" uyarısı
const OZEL_RE = /\bapartman|\bapt\b|\bsitesi\b|\bkonutlari\b|\bkonutlar\b|\bevleri\b|\brezidans|\bresidence\b|\blojman|\bvillalari\b|\bvillas?\b/
const ACIK_RE = /\bcarsi|\bpazar|\bmeydan|\bavm\b|\bis merkezi|\bplaza\b|\bbelediye|\bhotel\b|\botel\b|\bsanayi|\bsan\. sitesi|\bticaret merkezi|\bmall\b|\bstadyum|\bhastane/
const ozelOlabilir = (s: HIst) => { const n = fold(s.name || ""); return OZEL_RE.test(n) && !ACIK_RE.test(n) }

type UygX = { app: any; tip: string; akim: string | null; ok: boolean }
// Varsayılan: bu oturumda seçilen uygulama (burada geçerliyse) → profildeki uygulamalar / ağlardan burada geçerli ilki → ağın kendi uygulaması
function uygSecimi(list: UygX[]) {
  const ok = list.filter(x => x.ok)
  const prof = (x: UygX) => K.P.uyg.includes(x.app.id) || (!!x.app.ag && K.agler().some(n => K.agEsit(n, x.app.ag)))
  return ok.find(x => x.app.id === DUYG.v) || ok.find(prof) || list[0]
}
const yerKosul = (c: Kamp) => /istasyon/i.test([c.kisa, c.big].join(" "))
const stUygAd = (c: Kamp, a: any) => c.st.some(x => /uygulama/i.test(x) && new RegExp("\\b" + reEsc(fold(a.ad)) + "\\b").test(fold(x)))
// Başka bir uygulamayla ödenen şarjda geçerli kampanyalar (ödemeyi alan firma = uygulamanın şirketi)
function uygKampanyalari(s: HIst, x: UygX) {
  const a = x.app, ag: string | null = x.tip === "ortak" ? a.ag : null
  return K.C.filter(c => hazirK(c) && (c.tip === "uygulama" || gunOk(c)) && (
    c.tip === "ag" ? !!ag && K.agEsit(c.kurum, ag) && !K.conditional(c) && !seciliKamp(c) && !yerKosul(c) && !K.listeDisi(c, s)
      : c.tip === "banka" ? c.st.includes(ALL) || (!!ag && c.st.some(n => K.agEsit(n, ag))) || stUygAd(c, a)
        : c.kid === a.id && (c.st.includes(ALL) || c.st.some(n => K.agEsit(n, s.brand) || (!!ag && K.agEsit(n, ag))))))
}

const Resmi = ({ c }: { c: Kamp }) => <p><a href={safeUrl(c.link)} target="_blank" rel="noopener nofollow" onClick={() => an("kampanya", c.kurum)}>Resmi sayfa ↗</a></p>
const grupla = (l: Kamp[]) => { const m = new Map<string, Kamp[]>(); for (const c of l) { const k = c.kid || ""; (m.get(k) || m.set(k, []).get(k)!).push(c) } return m }
const oran = (l: Kamp[]) => Math.max(0, ...l.map(c => campRate(c) || 0))

// Detaydaki kampanya satırları; listedeki rozet sayıları da buradan sayılır (iki yer hep aynı sayıyı gösterir)
function gruplar(s: HIst, list: Kamp[]) {
  const P = K.P
  // Ağın kendi kampanyaları birbiriyle birleşmez: her biri liste fiyatına tek başına uygulanır
  const agl = list.filter(c => c.tip === "ag" && !(s.net && s.net.c === c)).filter(c => akimOk(c, s))
  const banks = [...grupla(list.filter(c => c.tip === "banka"))].sort((a, b) => +P.banka.includes(b[0]) - +P.banka.includes(a[0]) || oran(b[1]) - oran(a[1]))
  const appMy = (l: Kamp[]) => l.some(c => P.uyg.includes(c.kid || "") || (!!c.kart && P.banka.includes(c.kart)))
  const appList = [...grupla(list.filter(c => c.tip === "uygulama")).values()].sort((a, b) => +appMy(b) - +appMy(a) || oran(b) - oran(a))
  return { agl, banks, appList, appKartli: appList.filter(l => l.some(c => c.kart)), appKartsiz: appList.filter(l => !l.some(c => c.kart)) }
}
// Detayın gösterdiği istasyon ve kampanyalar: seçili uygulamaya göre (başka uygulamada ağın indirimi uygulanmaz)
function detayHazirla(s0: HIst) {
  const general = K.generalOffers()
  const uygs = K.uygulamalarOf(s0 as any) as UygX[], secim = uygs.length ? uygSecimi(uygs) : null, kendi = !secim || secim.tip === "kendi"
  const s: HIst = kendi ? { ...s0 } : { ...s0, net: null }
  if (secim && secim.akim && s0.hasAc && s0.hasDc) { s.hasAc = secim.akim === "ac"; s.hasDc = secim.akim === "dc"; s.mode = secim.akim as "ac" | "dc"; s.price = K.stationPrice(s0 as any, secim.akim as "ac" | "dc") as HIst["price"] }
  const hereAll = [...s.camp.filter(c => !(s.viaShell || []).includes(c)), ...general.filter(c => !s.camp.includes(c)), ...(s.gunDisi || []).filter(c => c.tip === "uygulama")].filter(c => !c.kontrol)
  const here = uygs.length < 2 ? hereAll : kendi ? hereAll.filter(c => c.tip !== "uygulama" || c.kid === secim!.app.id) : uygKampanyalari(s0, secim!)
  return { uygs, secim, kendi, s, here }
}
// Listedeki rozetler: detayda "Şarj uygulamasıyla" ve "Banka kartıyla" altındaki satır sayıları (saat: saat bazlı indirim var)
export function kampSayilari(s0: HIst) {
  const { s, here } = detayHazirla(s0), g = gruplar(s, here)
  return { uy: g.agl.length + g.appKartsiz.length, saat: g.agl.some(saatli), bk: g.appKartli.length + g.banks.length }
}

function Kampanyalar({ s, list, fiyatli }: { s: HIst; list: Kamp[]; fiyatli: boolean }) {
  const P = K.P
  const { agl, banks, appList, appKartli, appKartsiz } = gruplar(s, list)
  if (!agl.length && !appList.length && !banks.length) return null

  const AgSatir = ({ c }: { c: Kamp }) => {
    const r = campRate(c), base = !fiyatli ? null : modeOk(c, s as any) ? s.price : K.stationPrice(s as any, s.mode === "dc" ? "ac" : "dc")
    const sf = fiyatli && s.price ? sabitFiyat(c, s.price.kind || s.mode) : null
    const val = sf ? `${fmtNum(sf)} TL/kWh` : r && base ? `${fmtNum(base.v * (1 - r))} TL/kWh` : c.big
    return <TipDugme cls="nl" tip={c.det || ""} link={c.link} kk={c.kurum}><span className="nk">{saatli(c) && <span className="nsa" aria-label="Saat bazlı">{IC.saat}</span>}{kisaAd(c)}</span><span className="nv">{val}</span><span className="ni" aria-hidden="true">{IC.bilgi}</span></TipDugme>
  }
  const Teklif = ({ c }: { c: Kamp }) => {
    const r = campRate(c), k = fiyatli && r && s.price ? K.cardPrice(s as any, c, r) : null
    return <div className="of"><b>{kisaDeger(c)}</b> <span className="det">{c.det}</span>
      {k && <div className="eff" title={k.ek ? "Şarj ağının indirimli fiyatına kart indirimi uygulanarak" : "Liste fiyatına kart indirimi uygulanarak"}>≈ {fmtNum(k.v)} TL/kWh</div>}
      <Resmi c={c} /></div>
  }
  const UygTeklif = ({ c }: { c: Kamp }) => {
    const bugun = gunOk(c), r = campRate(c), k = bugun && fiyatli && r && s.price ? K.appPrice(s as any, c, r) : null
    const kosul = [c.kart ? `${K.bankName(c.kart)} kartıyla` : "", gunTxt(c) ? `${gunTxt(c)}${bugun ? " · bugün geçerli" : " · bugün geçerli değil"}` : ""].filter(Boolean).join(" · ")
    return <div className="of"><b>{kisaDeger(c)}</b> <span className="det">{c.det}</span>
      {kosul && <p className="gn">{kosul}</p>}
      {k && <div className="eff" title={k.ek ? "Şarj ağının indirimli fiyatına uygulama indirimi uygulanarak" : "Liste fiyatına uygulama indirimi uygulanarak"}>Uygulamayla ≈ {fmtNum(k.v)} TL/kWh</div>}
      {c.join && <p className="how">{c.join}</p>}
      <Resmi c={c} /></div>
  }
  const BankaSatir = ({ l, my }: { l: Kamp[]; my: boolean }) => {
    const best = [...l].sort((a, b) => (campRate(b) || 0) - (campRate(a) || 0))[0]
    return <details className={"cmp " + (my ? "mine" : "")}><summary><span className="cn">{l[0].kurum}{my && <> <i>kartın</i></>}</span><span className="cr">{kisaDeger(best)}{l.length > 1 && <> <small>+{l.length - 1}</small></>}</span><span className="ch" aria-hidden="true">›</span></summary>
      <div className="cb">{l.map((c, i) => <Teklif key={i} c={c} />)}</div></details>
  }
  const UygSatir = ({ l }: { l: Kamp[] }) => {
    const best = [...l].sort((a, b) => +gunOk(b) - +gunOk(a) || (campRate(b) || 0) - (campRate(a) || 0))[0]
    const myU = l.some(c => P.uyg.includes(c.kid || "")), myK = l.some(c => c.kart && P.banka.includes(c.kart))
    const val = (gunOk(best) ? "" : gunTxt(best) + " ") + kisaDeger(best)
    const kart = l.find(c => c.kart), ad = kart ? K.bankName(kart.kart!) : l[0].kurum
    return <details className={"cmp " + (myU || myK ? "mine" : "")}><summary><span className="cn">{ad} <i className="app">{IC.uygulama}{kart ? l[0].kurum + " ile" : "uygulamaya özel"}</i>{myU ? <> <i>uygulaman</i></> : myK ? <> <i>kartın</i></> : null}</span><span className="cr">{val}{l.length > 1 && <> <small>+{l.length - 1}</small></>}</span><span className="ch" aria-hidden="true">›</span></summary>
      <div className="cb">{l.map((c, i) => <UygTeklif key={i} c={c} />)}</div></details>
  }
  return <>
    {(agl.length > 0 || appKartsiz.length > 0) && <>
      <div className="lbl sec2 ag">{IC.uygulama}Şarj uygulamasıyla</div>
      {agl.length > 0 && <div className="nls">{agl.map((c, i) => <AgSatir key={i} c={c} />)}</div>}
      {appKartsiz.length > 0 && <div className={"cmps" + (agl.length ? " ek" : "")}>{appKartsiz.map((l, i) => <UygSatir key={i} l={l} />)}</div>}
    </>}
    {(appKartli.length > 0 || banks.length > 0) && <>
      <div className="lbl sec2 bk">{IC.banka}Banka kartıyla</div>
      <div className="cmps">{appKartli.map((l, i) => <UygSatir key={"u" + i} l={l} />)}{banks.map(([kid, l]) => <BankaSatir key={kid} l={l} my={P.banka.includes(kid)} />)}</div>
    </>}
  </>
}

// Anlık durum: ağın listesindeki "pasif / bakımda" bilgisi günde bir kez alınır; anlık durum çalıştığını gösteriyorsa uyarı yumuşatılır
const canliCalisiyor = (d: DurumSonuc | undefined) => !!d && Object.values(d.cihazlar || {}).some(x => x === "bos" || x === "sarj" || (!!x && typeof x === "object" && ((x.bos || 0) > 0 || (x.dolu || 0) > 0)))
// Soket durumu: her soket bir kutu (yeşil boş, turuncu dolu, kırmızı arızalı, gri bilinmiyor); yanında yalnızca sayılar
type Sayac = { bos: number; dolu: number; ar: number; bil: number }
function sayac(ag: string, d: NonNullable<DurumSonuc>): Sayac | null {
  if (ag === "epdk") {
    const v = Object.values(d.cihazlar || {})[0]
    return v === "bos" ? { bos: 1, dolu: 0, ar: 0, bil: 0 } : v === "sarj" ? { bos: 0, dolu: 1, ar: 0, bil: 0 } : null
  }
  const n: Sayac = { bos: 0, dolu: 0, ar: 0, bil: 0 }
  for (const x of Object.values(d.cihazlar || {}) as Ham[]) {
    if (x && typeof x === "object" && Number.isInteger(x.bos) && Number.isInteger(x.dolu)) { n.bos += x.bos!; n.dolu += x.dolu!; if (Number.isInteger(x.ariza)) n.ar += x.ariza! }
    else if (x === "bos") n.bos++; else if (x === "sarj") n.dolu++; else n.bil++
  }
  return n.bos || n.dolu || n.ar ? n : null
}
const SK_EN_COK = 12
function SoketKutulari({ n }: { n: Sayac }) {
  const l: string[] = [...Array(n.bos).fill("b"), ...Array(n.dolu).fill("d"), ...Array(n.ar).fill("a"), ...Array(n.bil).fill("u")]
  const fazla = l.length - SK_EN_COK
  return <span className="sk-k" aria-hidden="true">{l.slice(0, SK_EN_COK).map((k, i) => <i key={i} className={k} />)}{fazla > 0 && <small>+{fazla}</small>}</span>
}
function DurumSatir({ ag, d, adet }: { ag: string; d: DurumSonuc | undefined; adet: number }) {
  if (d === undefined) return <div className="sk bekle" id="durum" aria-live="polite" aria-busy="true"><span className="sk-k" aria-hidden="true">{Array.from({ length: Math.min(Math.max(adet, 1), SK_EN_COK) }, (_, i) => <i key={i} className="u" />)}</span><span className="sk-t sn">Durum alınıyor…</span></div>
  const n = d ? sayac(ag, d) : null
  if (!n) return <div className="sk" id="durum" aria-live="polite"><span className="sk-t sn">{d ? "Anlık durum bilinmiyor" : "Anlık durum alınamadı"}</span></div>
  const birim = DURUM_AG[ag].birim, dolu = ag === "epdk" ? "dolu" : DURUM_AG[ag].dolu || "şarj ediyor"
  const ad = [n.bos ? `${n.bos} boş` : "", n.dolu ? `${n.dolu} ${dolu}` : "", n.ar ? `${n.ar} arızalı` : "", n.bil ? `${n.bil} ${birim} durumu bilinmiyor` : ""].filter(Boolean).join(", ")
  return (
    <div className="sk" id="durum" aria-live="polite" role="status" aria-label={"Şimdi: " + ad} title={"Şimdi: " + ad}>
      <SoketKutulari n={n} />
      <span className="sk-t" aria-hidden="true">
        {n.bos > 0 && <span className="b"><b>{n.bos}</b> boş</span>}
        {n.dolu > 0 && <span className="d"><b>{n.dolu}</b> {dolu === "şarj ediyor" ? "dolu" : dolu}</span>}
        {n.ar > 0 && <span className="a"><b>{n.ar}</b> arızalı</span>}
      </span>
    </div>
  )
}

function ZincirListe({ z0 }: { z0: [string, number][] }) {
  const z = z0.filter(([k]) => ZINCIR[k] && !ZINCIR_UST.has(k))
  if (!z.length) return null
  return <details className="zl"><summary>Yakındaki restoran ve kafeler ({z.length})</summary><ul>{z.map(([k, m]) => { const x = ZINCIR[k]; return <li key={k}><span>{x[0]} {x[1]}</span><small>~{m < 1000 ? m + " m" : fmtKm(m)}</small></li> })}</ul></details>
}

function kaynakMetni(s: HIst) {
  if (/^bigstation/.test(s.id)) return "İstasyon bilgisi BIG Station sisteminden, üçüncü taraf bir hizmet aracılığıyla günde bir kez alınır."
  if (/^cv\d/.test(s.id)) return "İstasyon bilgisi CV Charging'in resmi istasyon listesinden (cv-charging.com), günde bir kez alınır."
  if (/^acropol\d/.test(s.id)) return "İstasyon bilgisi Acropol Şarj'ın kendi haritasından (acropolsarj.com), günde bir kez alınır. Konut sitelerindeki cihazlar gösterilmez."
  if (/^5sarj\d/.test(s.id)) return `İstasyon bilgisi 5 Şarj'ın kendi haritasından (5sarj.com) alınır; elle güncellenen kopya${kopyaTarih("5sarj")}. Soket gücü EPDK kaydından tamamlanır.`
  if (/^epsis/.test(s.id) && s.official) return "İstasyon bilgisi EPSIS'in kendi haritasından (epsis.net); istasyon listesi günde bir kez güncellenir. Konut sitelerindeki cihazlar gösterilmez."
  if (/^otopriz/.test(s.id) && s.official) return "İstasyon ve anlık durum bilgisi Otopriz'in kendi haritasından (electroop). Konut sitelerindeki cihazlar gösterilmez."
  if (s.official) return `İstasyon bilgisi ağın kendi resmi haritasından${agSite(s)}, günde bir kez güncellenir.`
  if (s.epdk) return `${s.rk ? `Soket bilgisi EPDK'nın resmi şarj istasyonu kaydından, günde bir kez güncellenir; konum ağın kendi haritasından${agSite(s)}.` : "Konum ve soket bilgisi EPDK'nın resmi şarj istasyonu kaydından, günde bir kez güncellenir."}${s.rl ? ` İstasyon ağın kendi listesinde${s.rk ? "" : agSite(s)} de yer alıyor.` : ""}`
  return `Konum ve teknik bilgiler EPDK kaydı, OpenStreetMap ve Open Charge Map'ten gelir; eksik ya da eski olabilir.${s.tesis ? ` Konum: ${s.tesis} (OpenStreetMap).` : ""}`
}

// Seçili istasyonun anlık durumu: detay açılınca BİR istek; kapanınca ya da başka istasyon seçilince iptal
function useDurum(s0: HIst) {
  const [d, setD] = useState<{ id: string; d: DurumSonuc | undefined }>({ id: s0.id, d: undefined })
  useEffect(() => {
    if (!durumAg(s0)) return
    const ac = new AbortController()
    setD({ id: s0.id, d: undefined })
    durumDetay(s0, ac.signal).then(x => { if (!ac.signal.aborted) setD({ id: s0.id, d: x }) })
    return () => ac.abort()
  }, [s0])
  return d.id === s0.id ? d.d : undefined
}

const hataLink = (s: HIst) => "/geri/#" + new URLSearchParams({ fbs: s.id, fbc: [pretty(s.brand) || "", s.name, s.addr].filter(Boolean).join(" · "), fbl: s.lat.toFixed(5) + "," + s.lon.toFixed(5) })
// Alt pencerenin üst satırı: geri, marka + istasyon adı, uzaklık, hata bildir
export function DetayBaslik({ s, geri }: { s: HIst; geri: () => void }) {
  const alt = s.brand && s.named && s.name !== s.brand ? s.name : ""
  return <>
    <button type="button" className="dhb" aria-label="Listeye dön" title="Listeye dön" onClick={geri}>{IC.geri}</button>
    <div className="dtx"><h2 className="dn">{pretty(s.brand) || s.name}</h2>{alt && <div className="alt">{alt}</div>}</div>
    <span className="dds">{fmtKm(s.d)}</span>
    <a className="dhb fbk" href={hataLink(s)} aria-label="Hata bildir" title="Hata bildir">{IC.mesaj}</a>
  </>
}
const Simsek = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" /></svg>

export function Detay({ s0, onYol }: { s0: HIst; onYol: () => void }) {
  const ag = durumAg(s0), dd = useDurum(s0)
  const t = s0.tags || {}
  // Hangi uygulamayla? Başka uygulamada ağın indirimi uygulanmaz; yalnızca DC'de geçerli uygulamada fiyat DC fiyatıdır
  const { uygs, secim, kendi, s, here } = detayHazirla(s0)
  const pr = s.price && K.tarOf(s.brand) as any
  const kampVar = here.some(c => c.tip !== "ag" || (akimOk(c, s) && !(s.net && s.net.c === c)))
  const uygDot = (x: UygX) => x.app.tur === "coklu" ? IC.uygulama
    : <span className="bdot" style={{ "--bg-b": (BRAND[x.app.ag] || (x.tip === "kendi" && brandStyle(s0)) || ["var(--ico)"])[0] } as React.CSSProperties} />
  const uygBilgi = "Bu istasyonda şarj başlatabileceğin uygulamalar. Kampanyalar ödemeyi alan uygulamaya göre listelenir; koşullarını uygulamada kontrol et." + (kendi ? "" : " " + secim!.app.ad + " uygulamasını mağazadan indirebilirsin.")
  const uygLink = kendi ? "" : (secim!.app.play || secim!.app.app_store || "")

  const srcTxt: ReactNode[] = []
  let fiyat: ReactNode = null
  if (s.price) {
    const p = s.price as any
    const gece = !p.own && p.tou ? p.tou.filter((z: any) => z.v !== p.v).map((z: any) => `${z.bas}–${z.etiket || z.bit} ${fmtNum(z.v)}`).join(" · ") : ""
    const tek = (v: number) => <><b>{fmtNum(v)}</b><small>TL/kWh</small></>
    fiyat = <div className={"dfy" + (s.net ? " ind" : "")} aria-label="Fiyat">
      {s.net ? <><s aria-label={`Liste fiyatı ${fmtNum(p.v)} TL/kWh`}>{fmtNum(p.v)}</s><span className="v deal">{tek(s.net.v)}
        <TipDugme cls="ibtn" tip={netCumle(s.net)} link={s.net.c.link} kk={s.net.c.kurum} label="İndirim bilgisi">{IC.bilgi}</TipDugme></span></>
        : <span className="v">{p.own && priceStr(p) !== fmtNum(p.v) + " TL/kWh" ? <b className="ozf">{priceStr(p)}</b> : tek(p.v)}</span>}
      <span className="k">{p.kind.toUpperCase()}{gece && <> · {gece}</>}</span>
    </div>
    const bsx = /^bigstation/.test(s.id)
    if (p.own) srcTxt.push(bsx ? "Bu istasyonun fiyatı BIG Station sisteminden." : `Bu istasyonun fiyatı, ağın resmi sayfasından${s.prn ? " (" + s.prn + ")" : ""}.`)
    else {
      srcTxt.push(p.range ? `Ağ konuma göre ${fmtNum(p.min)}–${fmtNum(p.max)} TL arası fiyat uyguluyor; bu istasyonun fiyatı bilinmediği için en yüksek fiyat gösteriliyor.` : "Ağın liste fiyatı.")
      if (p.tou) srcTxt.push("Bu istasyonda saate göre tarife var; şu an geçerli fiyat gösteriliyor.")
      if (pr && (pr.gecerlilik || pr.kontrol)) srcTxt.push([pr.gecerlilik ? `${dateTr(pr.gecerlilik)} tarihli` : "", pr.kontrol ? `${dateTr(pr.kontrol)} tarihinde kontrol edildi` : ""].filter(Boolean).join(", ") + ".")
      if (pr && pr.kaynak) srcTxt.push(<a href={safeUrl(pr.kaynak)} target="_blank" rel="noopener nofollow">Resmi fiyat sayfası ↗</a>)
    }
  }
  const tur = s.hasAc && s.hasDc ? "AC ve DC" : s.hasDc ? "DC" : s.hasAc ? "AC" : ""
  const guc = [tur, s.kw ? `${Math.round(s.kw)} kW` : ""].filter(Boolean).join(" · ")
  const webHam = t.website || (t as any)["contact:website"] || "", web = /^https?:\/\//i.test(webHam) ? webHam : ""
  const ekler: [string, ReactNode, ReactNode][] = []
  if (t.opening_hours) ekler.push(["Saatler", <U id="c-saat" />, t.opening_hours])
  if (M.yol && s.yk !== null) ekler.push(["Yolda", <U id="s-yol" />, <><span>{yolIleriTxt(s.yk)}</span> ileride · <span>{sapmaTxt(s)}</span></>])
  if (web) ekler.push(["Web", <U id="c-harita" />, <a href={safeUrl(web)} target="_blank" rel="noopener nofollow">İstasyonun sitesi ↗</a>])
  const dAg = ag ? DURUM_AG[ag] : null

  return (
    <>
      {ozelOlabilir(s) && <div className="ozel">Halka açık olmayabilir · konut / site otoparkı</div>}
      {ag && <DurumSatir ag={ag} d={dd} adet={s.count || 0} />}
      {s.pasif && (canliCalisiyor(dd) ? <p className="dnote" id="pasifnot">Ağın listesinde pasif / bakımda yazıyor, ama anlık durum çalıştığını gösteriyor.</p> : <p className="dnote bad" id="pasifnot">Şu an pasif ya da bakımda görünüyor.</p>)}
      {!s.pasif && !!s.ariza && !(ag && dd) && <p className="dnote" id="arizanot">Ağın listesinde {s.ariza} soket arızalı görünüyor (sabah listesi).</p>}
      {s.approx && <p className="dnote">Konum yaklaşık.</p>}
      {(fiyat || guc || s.types.length > 0) && <div className="dbil">
        {fiyat}
        {(guc || s.types.length > 0) && <div className="dtk">
          {guc && <span className={"dg " + (s.hasDc ? "dc" : "ac")} title="Akım türü ve en yüksek güç"><Simsek />{guc}</span>}
          {s.types.length > 0 && <span className="ds2" title="Soket türü ve aynı anda şarj edilebilen araç sayısı"><U id={s.hasDc ? "s-dc" : "s-ac"} /><span>{s.types.join(", ")}{s.count ? <small> · {s.count} araç</small> : null}</span></span>}
        </div>}
      </div>}
      {!!s.y && <div className="dyk" aria-label="Yakında"><span className="cvd">{CEVRE.filter(([bit]) => s.y & bit).map(([bit, em, ad]) => <span key={bit}>{em.length === 3 ? <span className={"zlg " + em} aria-hidden="true" /> : <span aria-hidden="true">{em}</span>} {ad}</span>)}</span>{s.z && <ZincirListe z0={s.z} />}</div>}
      {ekler.length > 0 && <ul className="dek">{ekler.map(([k, i, v]) => <li key={k} aria-label={k}><span className="gi" aria-hidden="true">{i}</span><span>{v}</span></li>)}</ul>}
      <div className="dacts"><button type="button" className="btn primary dir" aria-haspopup="dialog" onClick={onYol}>Yol tarifi al</button></div>
      {uygs.length >= 2 && <>
        <div className="lbl dsec uygbas"><span id="uygsec-l">Hangi uygulamayla?</span><TipDugme cls="ibtn" tip={uygBilgi} link={uygLink} linkAd="Uygulamayı indir" label="Uygulama seçimi hakkında bilgi">{IC.bilgi}</TipDugme></div>
        <div className="uygsec" role="group" aria-labelledby="uygsec-l">{uygs.map(x => <button type="button" key={x.app.id} className="chip" aria-pressed={x === secim} aria-disabled={x.ok ? undefined : true}
          title={x.ok ? undefined : `${x.app.ad} bu istasyonda yalnızca ${x.akim!.toUpperCase()} soketlerde kullanılabilir`} onClick={() => { if (x.ok) { duygSec(x.app.id); degisti() } }}>{uygDot(x)}{x.tip === "kendi" ? pretty(x.app.ad) : x.app.ad}{x.akim && <> <small>{x.akim.toUpperCase()}</small></>}</button>)}</div>
        {secim!.akim && s0.hasAc && s0.hasDc && <p className="dnote unot">{secim!.app.ad} uygulamasıyla bu istasyonda yalnızca {secim!.akim.toUpperCase()} soketlerde şarj edilir; fiyat {secim!.akim.toUpperCase()} fiyatıdır.</p>}
        {uygs.filter(x => !x.ok).map(x => <p key={x.app.id} className="dnote unot">{x.app.ad} uygulaması bu istasyonda kullanılamaz (yalnızca {x.akim!.toUpperCase()} soketlerde geçerli).</p>)}
        {!kampVar && <p className="dnote unot">{secim!.tip === "kendi" ? pretty(secim!.app.ad) : secim!.app.ad} uygulamasıyla bu istasyonda bilinen kampanya yok.</p>}
      </>}
      <Kampanyalar s={s} list={here} fiyatli={true} />
      <details className="bkay"><summary>Bilgi kaynağı ›</summary>{srcTxt.map((x, i) => <p key={i}>{x}</p>)}
        <p>{kaynakMetni(s)}</p>
        {uygs.length > 1 && <p>Şarj başlatılabilen uygulamalar ağların ve uygulamaların resmi duyurularından. Ortak kullanımda fiyatı istasyonun işletmecisi belirler; her uygulamada istasyonun kendi fiyatı gösterilir.</p>}
        {ag && dAg && <p>{ag === "epdk" ? "Anlık durum EPDK Şarj@TR verisinden alınır; birkaç dakika gecikebilir." : dAg.yol === "tarayici" ? "Anlık durum, tarayıcınızın doğrudan ağın altyapı sağlayıcısından (electroop) aldığı veridir; 1 dakikaya kadar gecikebilir." : dAg.kaynak ? `${dAg.kaynak}; 1 dakikaya kadar gecikebilir.` : "Anlık durum 1 dakikaya kadar gecikebilir."}</p>}
        {!!s.y && <p>Yakındaki yerler OpenStreetMap'ten (istasyona yaklaşık 250 m; AVM 400 m) ve akaryakıt istasyonundaysa şirketin resmi istasyon listesinden (Petrol Ofisi / BP, Aytemiz); Starbucks ve Köfteci Yusuf zincirin resmi şube listesinden; öteki restoran / kafe zincirleri OpenStreetMap'teki adından. Adı dinlenme tesisi olan istasyonda market ve restoran varsayılır. Eksik ya da eski olabilir, açık olduklarını garanti etmez.</p>}
        {s.net && <p>İndirimli fiyat yalnızca kampanyanın geçerli olduğu kesin bilinen istasyonlarda yazılır. Ağın kampanyaları birbiriyle birleşmez. Kart indirimi ağ indiriminin üzerine hesaplanır; kart kampanyası "başka indirimle birleşmez" diyorsa liste fiyatına.</p>}
        {here.some(c => c.tip === "uygulama") && <p>Uygulama indirimi yalnızca şarj o uygulamadan başlatılınca geçerlidir; ağın kendi indirimiyle birleştiği bilinmediği için liste fiyatına uygulanır. Belli günlerde geçerli kampanya haritada yalnızca o gün hesaplanır.</p>}
      </details>
    </>
  )
}
// kampKey kullanılmıyor ama ileride seçili istasyon listesi için gerekebilir
void kampKey
